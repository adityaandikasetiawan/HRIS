import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDateDMY, toDateStr, toIso } from '../common/date.util';
import { DatabaseService } from '../database/database.service';
import type {
  CreateContractDto,
  CreateContractPolicyDto,
  CreateEmploymentTransactionDto,
  IssueDecisionLetterDto,
  ProcessTransactionDecisionDto,
  RemindContractDto,
  RenewContractDto,
  UpdateDecisionLetterFormatDto,
  UpdateReminderConfigDto,
} from './dto/employment.dto';

export interface ContractListQuery {
  search?: string;
  contract_type?: string;
  status?: string;
  page?: string;
  per_page?: string;
}

export interface ExpiringContractQuery {
  max_days?: string;
}

export interface TransactionListQuery {
  search?: string;
  transaction_type?: string;
  status?: string;
  page?: string;
  per_page?: string;
}

export interface DecisionLetterListQuery {
  search?: string;
  letter_type?: string;
  status?: string;
  page?: string;
  per_page?: string;
}

interface PolicyRule {
  contract_type: string;
  max_duration_months: number | null;
  max_extensions: number | null;
  probation_max_months: number | null;
  enforcement_mode: 'BLOCK' | 'WARN';
  notes: string;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function diffMonths(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  const years = e.getUTCFullYear() - s.getUTCFullYear();
  const months = e.getUTCMonth() - s.getUTCMonth();
  const days = e.getUTCDate() - s.getUTCDate();
  return Math.max(0, years * 12 + months + (days > 0 ? 1 : 0));
}

function diffDaysFromToday(targetIso: string | null): number | null {
  if (!targetIso) return null;
  const todayIso = new Date().toISOString().slice(0, 10);
  const tMs = new Date(`${targetIso}T00:00:00Z`).getTime();
  const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
  return Math.round((tMs - todayMs) / (1000 * 60 * 60 * 24));
}

function formatSkPreview(
  pattern: string,
  letterType: string,
  effectiveDate: string,
  seq: number
): string {
  const [yyyy = '2026', mm = '12'] = effectiveDate.split('-');
  const typeCodeMap: Record<string, string> = {
    CONTRACT: 'PKWT',
    RENEWAL: 'PERP',
    MUTATION: 'MUT',
    PROMOTION: 'PROM',
    DEMOTION: 'DEM',
    STATUS_CHANGE: 'STAT',
  };
  return pattern
    .replace(/\{TYPE\}/g, typeCodeMap[letterType] ?? letterType)
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{MM\}/g, mm)
    .replace(/\{SEQ\}/g, String(seq).padStart(4, '0'));
}

function paginateRows<T>(rows: T[], pageStr?: string, perPageStr?: string) {
  const page = Math.max(1, Number(pageStr || '1'));
  const perPage = Math.max(1, Math.min(100, Number(perPageStr || '20')));
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * perPage;
  return {
    data: rows.slice(start, start + perPage),
    meta: { page: safePage, per_page: perPage, total, total_pages: totalPages },
  };
}

@Injectable()
export class EmploymentService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService
  ) {}

  assertAnyPermission(user: AuthenticatedUser | undefined, codes: string[], message: string) {
    const userPerms = new Set((user?.permissions ?? []).map((p) => p.code.toLowerCase()));
    const allowed = codes.some((c) => userPerms.has(c.toLowerCase()));
    if (!allowed) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message });
    }
  }

  private evaluatePolicy(
    rules: PolicyRule[],
    input: {
      contract_type: string;
      start_date: string;
      end_date: string | null;
      probation_end_date: string | null;
      extension_sequence: number;
    }
  ): { warnings: string[]; blocked: string[] } {
    const rule = rules.find((r) => r.contract_type === input.contract_type);
    const issues: string[] = [];
    if (rule) {
      if (input.end_date && rule.max_duration_months !== null) {
        const duration = diffMonths(input.start_date, input.end_date);
        if (duration > rule.max_duration_months) {
          issues.push(
            `Durasi kontrak (${duration} bulan) melebihi batas kebijakan ${rule.contract_type} (${rule.max_duration_months} bulan).`
          );
        }
      }
      if (rule.max_extensions !== null && input.extension_sequence > rule.max_extensions) {
        issues.push(
          `Perpanjangan ke-${input.extension_sequence} melebihi batas maksimal ${rule.max_extensions}x untuk ${rule.contract_type}.`
        );
      }
      if (input.probation_end_date && rule.probation_max_months !== null) {
        const probMonths = diffMonths(input.start_date, input.probation_end_date);
        if (rule.probation_max_months === 0) {
          issues.push(`Kontrak jenis ${rule.contract_type} tidak diperbolehkan memiliki masa percobaan.`);
        } else if (probMonths > rule.probation_max_months) {
          issues.push(
            `Masa percobaan (${probMonths} bulan) melebihi batas maksimal ${rule.probation_max_months} bulan.`
          );
        }
      }
      if (issues.length > 0 && rule.enforcement_mode === 'BLOCK') {
        return { warnings: [], blocked: issues };
      }
    }
    return { warnings: issues, blocked: [] };
  }

  private mapContractRow(row: Record<string, unknown>) {
    const endDate = toDateStr(row.end_date as Date | string | null);
    const daysLeft = diffDaysFromToday(endDate);
    let status = String(row.status);
    if (status !== 'CLOSED' && status !== 'DRAFT' && daysLeft !== null) {
      status = daysLeft < 0 ? 'EXPIRED' : daysLeft <= 90 ? 'EXPIRING' : 'ACTIVE';
    }
    return {
      id: String(row.id),
      contract_number: String(row.contract_number),
      employee_id: String(row.employee_id),
      employee_number: String(row.employee_number ?? '-'),
      employee_name: String(row.employee_name ?? '-'),
      department_name: String(row.department_name ?? '-'),
      position_name: String(row.position_name ?? '-'),
      branch_name: String(row.branch_name ?? '-'),
      contract_type: String(row.contract_type),
      employment_type: String(row.employment_type),
      start_date: toDateStr(row.start_date as Date | string) ?? '',
      end_date: endDate,
      probation_end_date: toDateStr(row.probation_end_date as Date | string | null),
      duration_months:
        row.duration_months !== null && row.duration_months !== undefined
          ? Number(row.duration_months)
          : null,
      extension_sequence: Number(row.extension_sequence ?? 0),
      parent_contract_id: row.parent_contract_id ? String(row.parent_contract_id) : null,
      status,
      policy_version: String(row.policy_version),
      policy_warnings: Array.isArray(row.policy_warnings) ? row.policy_warnings : [],
      days_until_expiry: daysLeft,
      reminder_tier_sent:
        row.reminder_tier_sent !== null && row.reminder_tier_sent !== undefined
          ? Number(row.reminder_tier_sent)
          : null,
      notes: row.notes ? String(row.notes) : null,
      created_at: toIso(row.created_at as Date | string) ?? new Date().toISOString(),
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
  }

  private async fetchContractRow(id: string) {
    const res = await this.db.query(
      `SELECT ec.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name,
         COALESCE(b.branch_name, '-') AS branch_name
       FROM employment_contracts ec
       JOIN employees e ON e.id = ec.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN branches b ON b.id = e.branch_id
       WHERE ec.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  // ==================== POLICIES ====================

  async listPolicies() {
    const res = await this.db.query(
      'SELECT * FROM contract_policies ORDER BY is_active DESC, updated_at DESC'
    );
    return {
      success: true,
      data: res.rows.map((r) => ({
        id: String(r.id),
        version: String(r.version),
        effective_date: toDateStr(r.effective_date as Date | string) ?? '',
        is_active: Boolean(r.is_active),
        updated_by: String(r.updated_by ?? ''),
        updated_at: toIso(r.updated_at as Date | string) ?? new Date().toISOString(),
        rules: Array.isArray(r.rules) ? r.rules : [],
        regulatory_parameters: Array.isArray(r.regulatory_parameters)
          ? r.regulatory_parameters
          : [],
      })),
    };
  }

  async createPolicy(
    dto: CreateContractPolicyDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['organization.update', 'role.update'],
      'Hanya Company Admin yang dapat mengubah parameter aturan kontrak'
    );
    const countRes = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM contract_policies'
    );
    const nextVersion =
      dto.version?.trim() || `v2026.${Number(countRes.rows[0]?.total ?? 0) + 1}`;
    const effectiveDate = dto.effective_date || new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    const regParams = (dto.regulatory_parameters ?? []).map((p) => ({
      ...p,
      updated_at: nowIso,
    }));
    const id = randomUUID();
    const updatedBy = user?.full_name ?? 'System';

    await this.db.withTransaction(async () => {
      await this.db.query('UPDATE contract_policies SET is_active = FALSE');
      await this.db.query(
        `INSERT INTO contract_policies (
           id, version, effective_date, is_active, rules, regulatory_parameters, updated_by
         )
         VALUES ($1, $2, $3::date, TRUE, $4::jsonb, $5::jsonb, $6)`,
        [
          id,
          nextVersion,
          effectiveDate,
          JSON.stringify(dto.rules ?? []),
          JSON.stringify(regParams),
          updatedBy,
        ]
      );
    });

    const created = {
      id,
      version: nextVersion,
      effective_date: effectiveDate,
      is_active: true,
      updated_by: updatedBy,
      updated_at: nowIso,
      rules: dto.rules ?? [],
      regulatory_parameters: regParams,
    };
    await this.auditService.record({
      actor,
      action: 'UPDATE_CONTRACT_POLICY',
      module: 'employment',
      entity_type: 'contract_policy',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  // ==================== CONTRACTS ====================

  async listExpiringContracts(q: ExpiringContractQuery) {
    const maxDays = Number(q.max_days || '90');
    const res = await this.db.query(
      `SELECT ec.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name,
         COALESCE(b.branch_name, '-') AS branch_name
       FROM employment_contracts ec
       JOIN employees e ON e.id = ec.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN branches b ON b.id = e.branch_id
       WHERE ec.status IN ('ACTIVE', 'EXPIRING') AND ec.end_date IS NOT NULL
       ORDER BY ec.end_date ASC`
    );

    const mapped = res.rows.map((r) => this.mapContractRow(r));
    const items = mapped
      .filter(
        (c) =>
          (c.status === 'ACTIVE' || c.status === 'EXPIRING') &&
          c.days_until_expiry !== null &&
          c.days_until_expiry >= 0 &&
          c.days_until_expiry <= maxDays
      )
      .sort((a, b) => (a.days_until_expiry ?? 999) - (b.days_until_expiry ?? 999));

    return {
      success: true,
      data: {
        total_expiring: items.length,
        critical_14d: items.filter((c) => (c.days_until_expiry ?? 999) <= 14).length,
        soon_30d: items.filter(
          (c) => (c.days_until_expiry ?? 999) > 14 && (c.days_until_expiry ?? 999) <= 30
        ).length,
        upcoming_60d: items.filter(
          (c) => (c.days_until_expiry ?? 999) > 30 && (c.days_until_expiry ?? 999) <= 60
        ).length,
        upcoming_90d: items.filter(
          (c) => (c.days_until_expiry ?? 999) > 60 && (c.days_until_expiry ?? 999) <= 90
        ).length,
        items,
      },
    };
  }

  async listContracts(q: ContractListQuery) {
    const res = await this.db.query(
      `SELECT ec.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name,
         COALESCE(b.branch_name, '-') AS branch_name
       FROM employment_contracts ec
       JOIN employees e ON e.id = ec.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN branches b ON b.id = e.branch_id
       ORDER BY ec.created_at DESC`
    );

    let rows = res.rows.map((r) => this.mapContractRow(r));
    const search = (q.search ?? '').toLowerCase().trim();
    if (search) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(search) ||
          r.employee_number.toLowerCase().includes(search) ||
          r.contract_number.toLowerCase().includes(search) ||
          r.department_name.toLowerCase().includes(search)
      );
    }
    if (q.contract_type) rows = rows.filter((r) => r.contract_type === q.contract_type);
    if (q.status) rows = rows.filter((r) => r.status === q.status);

    const paged = paginateRows(rows, q.page, q.per_page);
    return { success: true, data: paged.data, meta: paged.meta };
  }

  async getContract(id: string) {
    const row = await this.fetchContractRow(id);
    if (!row) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employment contract not found' });
    }
    return { success: true, data: this.mapContractRow(row) };
  }

  async remindContract(
    id: string,
    dto: RemindContractDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.update', 'employee.create'],
      'Tidak memiliki izin mengirim pengingat kontrak'
    );
    const existing = await this.fetchContractRow(id);
    if (!existing) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employment contract not found' });
    }
    const mapped = this.mapContractRow(existing);
    const tier = dto.days_tier ?? mapped.days_until_expiry ?? 30;
    await this.db.query(
      'UPDATE employment_contracts SET reminder_tier_sent = $1, updated_at = NOW() WHERE id = $2',
      [tier, id]
    );
    const updated = this.mapContractRow(await this.fetchContractRow(id));
    await this.auditService.record({
      actor,
      action: 'SEND_CONTRACT_REMINDER',
      module: 'employment',
      entity_type: 'contract',
      entity_id: id,
      previous_value: null,
      new_value: { contract_number: updated.contract_number, days_tier: tier },
    });
    return { success: true, data: updated };
  }

  private async findOverlappingContract(
    employeeId: string,
    startDate: string,
    endDate: string | null,
    excludeContractId?: string
  ) {
    const res = await this.db.query(
      `SELECT ec.*,
         e.employee_number, e.full_name AS employee_name,
         '-' AS department_name, '-' AS position_name, '-' AS branch_name
       FROM employment_contracts ec
       JOIN employees e ON e.id = ec.employee_id
       WHERE ec.employee_id = $1 AND ec.status IN ('ACTIVE', 'EXPIRING')`,
      [employeeId]
    );
    const newEnd = endDate ?? '9999-12-31';
    for (const row of res.rows) {
      if (excludeContractId && String(row.id) === excludeContractId) continue;
      const existingStart = toDateStr(row.start_date as Date | string) ?? '';
      const existingEnd = toDateStr(row.end_date as Date | string | null) ?? '9999-12-31';
      if (startDate <= existingEnd && existingStart <= newEnd) {
        return this.mapContractRow(row);
      }
    }
    return null;
  }

  async createContract(
    dto: CreateContractDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.create', 'employee.update'],
      'Tidak memiliki izin membuat kontrak kerja'
    );
    const empRes = await this.db.query('SELECT id FROM employees WHERE id = $1 LIMIT 1', [
      dto.employee_id,
    ]);
    if (empRes.rows.length === 0) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employee not found' });
    }

    const overlap = await this.findOverlappingContract(
      dto.employee_id,
      dto.start_date,
      dto.end_date ?? null
    );
    if (overlap) {
      throw new ConflictException({
        code: 'OVERLAPPING_CONTRACT',
        message: `Kontrak aktif tumpang tindih dengan ${overlap.contract_number} (${overlap.start_date} s/d ${overlap.end_date ?? 'Tidak terbatas'}).`,
        existing_contract: overlap,
      });
    }

    const polRes = await this.db.query(
      'SELECT version, rules FROM contract_policies ORDER BY is_active DESC, updated_at DESC LIMIT 1'
    );
    const activePolicy = polRes.rows[0];
    const rules = Array.isArray(activePolicy?.rules) ? (activePolicy.rules as PolicyRule[]) : [];
    const evaluation = this.evaluatePolicy(rules, {
      contract_type: dto.contract_type,
      start_date: dto.start_date,
      end_date: dto.end_date ?? null,
      probation_end_date: dto.probation_end_date ?? null,
      extension_sequence: 0,
    });
    if (evaluation.blocked.length > 0) {
      throw new UnprocessableEntityException({
        code: 'CONTRACT_POLICY_BLOCKED',
        message: evaluation.blocked.join(' '),
        violations: evaluation.blocked,
      });
    }
    if (evaluation.warnings.length > 0 && !dto.acknowledge_warnings) {
      throw new UnprocessableEntityException({
        code: 'CONTRACT_POLICY_WARNING',
        message: evaluation.warnings.join(' '),
        warnings: evaluation.warnings,
      });
    }

    const created = await this.insertContractRecord({
      employeeId: dto.employee_id,
      contractType: dto.contract_type,
      startDate: dto.start_date,
      endDate: dto.end_date ?? null,
      probationEndDate: dto.probation_end_date ?? null,
      extensionSequence: 0,
      parentContractId: null,
      policyVersion: String(activePolicy?.version ?? 'v2026.2'),
      policyWarnings: evaluation.warnings,
      notes: dto.notes ?? null,
    });

    await this.auditService.record({
      actor,
      action: 'CREATE_EMPLOYMENT_CONTRACT',
      module: 'employment',
      entity_type: 'contract',
      entity_id: created.id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async renewContract(
    id: string,
    dto: RenewContractDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.create', 'employee.update'],
      'Tidak memiliki izin memperpanjang kontrak'
    );
    const prevRow = await this.fetchContractRow(id);
    if (!prevRow) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Source contract not found' });
    }
    const prevContract = this.mapContractRow(prevRow);

    const overlap = await this.findOverlappingContract(
      prevContract.employee_id,
      dto.start_date,
      dto.end_date ?? null,
      prevContract.id
    );
    if (overlap) {
      throw new ConflictException({
        code: 'OVERLAPPING_CONTRACT',
        message: `Tanggal perpanjangan tumpang tindih dengan kontrak aktif ${overlap.contract_number}.`,
        existing_contract: overlap,
      });
    }

    const nextSeq = prevContract.extension_sequence + 1;
    const polRes = await this.db.query(
      'SELECT version, rules FROM contract_policies ORDER BY is_active DESC, updated_at DESC LIMIT 1'
    );
    const activePolicy = polRes.rows[0];
    const rules = Array.isArray(activePolicy?.rules) ? (activePolicy.rules as PolicyRule[]) : [];
    const evaluation = this.evaluatePolicy(rules, {
      contract_type: dto.contract_type,
      start_date: dto.start_date,
      end_date: dto.end_date ?? null,
      probation_end_date: dto.probation_end_date ?? null,
      extension_sequence: nextSeq,
    });
    if (evaluation.blocked.length > 0) {
      throw new UnprocessableEntityException({
        code: 'CONTRACT_POLICY_BLOCKED',
        message: evaluation.blocked.join(' '),
        violations: evaluation.blocked,
      });
    }
    if (evaluation.warnings.length > 0 && !dto.acknowledge_warnings) {
      throw new UnprocessableEntityException({
        code: 'CONTRACT_POLICY_WARNING',
        message: evaluation.warnings.join(' '),
        warnings: evaluation.warnings,
      });
    }

    const prevClosedEnd = shiftIsoDate(dto.start_date, -1);
    const renewed = await this.db.withTransaction(async () => {
      await this.db.query(
        `UPDATE employment_contracts
         SET end_date = $1::date, status = 'CLOSED', updated_at = NOW()
         WHERE id = $2`,
        [prevClosedEnd, prevContract.id]
      );
      return this.insertContractRecord({
        employeeId: prevContract.employee_id,
        contractType: dto.contract_type,
        startDate: dto.start_date,
        endDate: dto.end_date ?? null,
        probationEndDate: dto.probation_end_date ?? null,
        extensionSequence: nextSeq,
        parentContractId: prevContract.id,
        policyVersion: String(activePolicy?.version ?? 'v2026.2'),
        policyWarnings: evaluation.warnings,
        notes: dto.notes ?? null,
      });
    });

    await this.auditService.record({
      actor,
      action: 'RENEW_EMPLOYMENT_CONTRACT',
      module: 'employment',
      entity_type: 'contract',
      entity_id: renewed.id,
      previous_value: prevContract,
      new_value: renewed,
    });
    return { success: true, data: renewed };
  }

  private async insertContractRecord(input: {
    employeeId: string;
    contractType: string;
    startDate: string;
    endDate: string | null;
    probationEndDate: string | null;
    extensionSequence: number;
    parentContractId: string | null;
    policyVersion: string;
    policyWarnings: string[];
    notes: string | null;
  }) {
    const empTypeMap: Record<string, string> = {
      PKWT: 'CONTRACT',
      PKWTT: 'PERMANENT',
      PROBATION: 'PERMANENT',
      INTERNSHIP: 'INTERNSHIP',
      OUTSOURCE: 'CONTRACT',
    };
    const daysLeft = diffDaysFromToday(input.endDate);
    const status =
      daysLeft === null ? 'ACTIVE' : daysLeft < 0 ? 'EXPIRED' : daysLeft <= 90 ? 'EXPIRING' : 'ACTIVE';
    const countRes = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM employment_contracts'
    );
    const seq = String(Number(countRes.rows[0]?.total ?? 0) + 1).padStart(3, '0');
    const contractNumber = `${input.contractType}-${input.startDate.slice(0, 4)}-${seq}`;
    const durationMonths = input.endDate ? diffMonths(input.startDate, input.endDate) : null;
    const id = randomUUID();

    await this.db.query(
      `INSERT INTO employment_contracts (
         id, contract_number, employee_id, contract_type, employment_type,
         start_date, end_date, probation_end_date, duration_months,
         extension_sequence, parent_contract_id, status, policy_version,
         policy_warnings, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6::date, $7::date, $8::date, $9, $10, $11, $12, $13, $14::jsonb, $15)`,
      [
        id,
        contractNumber,
        input.employeeId,
        input.contractType,
        empTypeMap[input.contractType] ?? 'CONTRACT',
        input.startDate,
        input.endDate,
        input.probationEndDate,
        durationMonths,
        input.extensionSequence,
        input.parentContractId,
        status,
        input.policyVersion,
        JSON.stringify(input.policyWarnings),
        input.notes,
      ]
    );

    const row = await this.fetchContractRow(id);
    return this.mapContractRow(row);
  }

  // ==================== REMINDER CONFIG ====================

  async getReminderConfig() {
    const res = await this.db.query(
      "SELECT * FROM contract_reminder_configs WHERE id = 'default' LIMIT 1"
    );
    const row = res.rows[0];
    return {
      success: true,
      data: {
        tiers: Array.isArray(row?.tiers) ? row.tiers : [],
        updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
        updated_by: String(row?.updated_by ?? 'System Super Admin'),
      },
    };
  }

  async updateReminderConfig(
    dto: UpdateReminderConfigDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['organization.update', 'role.update'],
      'Hanya Company Admin yang dapat mengubah jadwal pengingat T-N'
    );
    const sortedTiers = [...(dto.tiers ?? [])].sort((a, b) => b.days_before - a.days_before);
    const updatedBy = user?.full_name ?? 'System';
    const res = await this.db.query(
      `UPDATE contract_reminder_configs
       SET tiers = $1::jsonb, updated_by = $2, updated_at = NOW()
       WHERE id = 'default'
       RETURNING *`,
      [JSON.stringify(sortedTiers), updatedBy]
    );
    const row = res.rows[0];
    const data = {
      tiers: Array.isArray(row?.tiers) ? row.tiers : sortedTiers,
      updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
      updated_by: updatedBy,
    };
    await this.auditService.record({
      actor,
      action: 'UPDATE_REMINDER_CONFIG',
      module: 'employment',
      entity_type: 'reminder_config',
      entity_id: 'default',
      previous_value: null,
      new_value: data,
    });
    return { success: true, data };
  }

  // ==================== EMPLOYMENT TRANSACTIONS ====================

  private async fetchTransactionRow(id: string) {
    const res = await this.db.query(
      `SELECT t.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(nb.branch_name, '-') AS new_branch_name,
         COALESCE(nd.department_name, '-') AS new_department_name,
         COALESCE(np.position_name, '-') AS new_position_name,
         COALESCE(nl.level_name, '-') AS new_job_level_name
       FROM employment_transactions t
       JOIN employees e ON e.id = t.employee_id
       LEFT JOIN branches nb ON nb.id = t.new_branch_id
       LEFT JOIN departments nd ON nd.id = t.new_department_id
       LEFT JOIN positions np ON np.id = t.new_position_id
       LEFT JOIN job_levels nl ON nl.id = t.new_job_level_id
       WHERE t.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  private mapTransactionRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      transaction_code: String(row.transaction_code),
      employee_id: String(row.employee_id),
      employee_number: String(row.employee_number ?? '-'),
      employee_name: String(row.employee_name ?? '-'),
      transaction_type: String(row.transaction_type),
      effective_date: toDateStr(row.effective_date as Date | string) ?? '',
      previous_employment_end_date:
        toDateStr(row.previous_employment_end_date as Date | string) ?? '',
      previous_branch_name: String(row.previous_branch_name ?? '-'),
      previous_department_name: String(row.previous_department_name ?? '-'),
      previous_position_name: String(row.previous_position_name ?? '-'),
      previous_job_level_name: String(row.previous_job_level_name ?? '-'),
      previous_employment_status: String(row.previous_employment_status),
      new_branch_id: String(row.new_branch_id),
      new_branch_name: String(row.new_branch_name ?? '-'),
      new_department_id: String(row.new_department_id),
      new_department_name: String(row.new_department_name ?? '-'),
      new_position_id: String(row.new_position_id),
      new_position_name: String(row.new_position_name ?? '-'),
      new_job_level_id: String(row.new_job_level_id),
      new_job_level_name: String(row.new_job_level_name ?? '-'),
      new_employment_status: String(row.new_employment_status),
      reason: String(row.reason),
      status: String(row.status),
      submitted_by: String(row.submitted_by ?? ''),
      submitted_at: toIso(row.submitted_at as Date | string) ?? new Date().toISOString(),
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : null,
      reviewed_at: toIso(row.reviewed_at as Date | string | null),
      decision_notes: row.decision_notes ? String(row.decision_notes) : null,
      generated_sk_number: row.generated_sk_number ? String(row.generated_sk_number) : null,
    };
  }

  async listTransactions(q: TransactionListQuery) {
    const res = await this.db.query(
      `SELECT t.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(nb.branch_name, '-') AS new_branch_name,
         COALESCE(nd.department_name, '-') AS new_department_name,
         COALESCE(np.position_name, '-') AS new_position_name,
         COALESCE(nl.level_name, '-') AS new_job_level_name
       FROM employment_transactions t
       JOIN employees e ON e.id = t.employee_id
       LEFT JOIN branches nb ON nb.id = t.new_branch_id
       LEFT JOIN departments nd ON nd.id = t.new_department_id
       LEFT JOIN positions np ON np.id = t.new_position_id
       LEFT JOIN job_levels nl ON nl.id = t.new_job_level_id
       ORDER BY t.submitted_at DESC`
    );

    let rows = res.rows.map((r) => this.mapTransactionRow(r));
    const search = (q.search ?? '').toLowerCase().trim();
    if (search) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(search) ||
          r.employee_number.toLowerCase().includes(search) ||
          r.transaction_code.toLowerCase().includes(search)
      );
    }
    if (q.transaction_type) {
      rows = rows.filter((r) => r.transaction_type === q.transaction_type);
    }
    if (q.status) rows = rows.filter((r) => r.status === q.status);

    const paged = paginateRows(rows, q.page, q.per_page);
    return { success: true, data: paged.data, meta: paged.meta };
  }

  async createTransaction(
    dto: CreateEmploymentTransactionDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.update', 'employee.status'],
      'Tidak memiliki izin mengajukan transaksi kepegawaian'
    );

    const empRes = await this.db.query(
      `SELECT e.id, e.employment_status,
         COALESCE(b.branch_name, '-') AS branch_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name,
         COALESCE(l.level_name, '-') AS level_name
       FROM employees e
       LEFT JOIN branches b ON b.id = e.branch_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       LEFT JOIN job_levels l ON l.id = e.job_level_id
       WHERE e.id = $1
       LIMIT 1`,
      [dto.employee_id]
    );
    const emp = empRes.rows[0];
    if (!emp) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employee not found' });
    }

    const countRes = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM employment_transactions'
    );
    const seq = String(Number(countRes.rows[0]?.total ?? 0) + 1).padStart(4, '0');
    const txCode = `TRX-EMP-${seq}`;
    const prevEndDate = shiftIsoDate(dto.effective_date, -1);
    const id = randomUUID();
    const submittedBy = user?.full_name ?? 'System';

    await this.db.query(
      `INSERT INTO employment_transactions (
         id, transaction_code, employee_id, transaction_type, effective_date,
         previous_employment_end_date, previous_branch_name, previous_department_name,
         previous_position_name, previous_job_level_name, previous_employment_status,
         new_branch_id, new_department_id, new_position_id, new_job_level_id,
         new_employment_status, reason, status, submitted_by
       )
       VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'PENDING', $18)`,
      [
        id,
        txCode,
        dto.employee_id,
        dto.transaction_type,
        dto.effective_date,
        prevEndDate,
        String(emp.branch_name),
        String(emp.department_name),
        String(emp.position_name),
        String(emp.level_name),
        String(emp.employment_status),
        dto.new_branch_id,
        dto.new_department_id,
        dto.new_position_id,
        dto.new_job_level_id,
        dto.new_employment_status,
        dto.reason.trim(),
        submittedBy,
      ]
    );

    const created = this.mapTransactionRow(await this.fetchTransactionRow(id));
    await this.auditService.record({
      actor,
      action: 'CREATE_EMPLOYMENT_TRANSACTION',
      module: 'employment',
      entity_type: 'transaction',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async processTransactionDecision(
    id: string,
    dto: ProcessTransactionDecisionDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.update', 'employee.status'],
      'Tidak memiliki izin memproses persetujuan transaksi'
    );
    const prevRow = await this.fetchTransactionRow(id);
    if (!prevRow) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Employment transaction not found',
      });
    }
    const prevTx = this.mapTransactionRow(prevRow);
    const reviewer = user?.full_name ?? 'System';
    const decisionNotes = dto.decision_notes?.trim() || null;

    await this.db.withTransaction(async () => {
      let generatedSkNumber: string | null = null;

      if (dto.decision === 'APPROVED') {
        const activeContractRes = await this.db.query(
          `SELECT id, extension_sequence
           FROM employment_contracts
           WHERE employee_id = $1 AND status IN ('ACTIVE', 'EXPIRING')
           ORDER BY created_at DESC LIMIT 1`,
          [prevTx.employee_id]
        );
        const activeContract = activeContractRes.rows[0];
        if (activeContract) {
          await this.db.query(
            `UPDATE employment_contracts
             SET end_date = $1::date, status = 'CLOSED', updated_at = NOW()
             WHERE id = $2`,
            [shiftIsoDate(prevTx.effective_date, -1), activeContract.id]
          );
        }

        await this.db.query(
          `UPDATE employees
           SET branch_id = $1, department_id = $2, position_id = $3,
               job_level_id = $4, employment_status = $5, updated_at = NOW()
           WHERE id = $6`,
          [
            prevTx.new_branch_id,
            prevTx.new_department_id,
            prevTx.new_position_id,
            prevTx.new_job_level_id,
            prevTx.new_employment_status,
            prevTx.employee_id,
          ]
        );

        const empTypeRes = await this.db.query<{ employment_type: string }>(
          'SELECT employment_type FROM employees WHERE id = $1 LIMIT 1',
          [prevTx.employee_id]
        );
        const empType = empTypeRes.rows[0]?.employment_type ?? 'CONTRACT';
        const contractType = empType === 'PERMANENT' ? 'PKWTT' : 'PKWT';
        const endDate =
          empType === 'PERMANENT' ? null : shiftIsoDate(prevTx.effective_date, 365);

        await this.insertContractRecord({
          employeeId: prevTx.employee_id,
          contractType,
          startDate: prevTx.effective_date,
          endDate,
          probationEndDate: null,
          extensionSequence: activeContract ? Number(activeContract.extension_sequence) : 0,
          parentContractId: activeContract ? String(activeContract.id) : null,
          policyVersion: 'v2026.2',
          policyWarnings: [],
          notes: `Dibuat otomatis dari transaksi ${prevTx.transaction_code} (${prevTx.transaction_type})`,
        });

        generatedSkNumber = await this.allocateNextSkNumber(
          prevTx.transaction_type,
          prevTx.effective_date
        );
        const issuedDate = new Date().toISOString().slice(0, 10);
        const summary = `${prevTx.transaction_type}: ${prevTx.previous_position_name} (${prevTx.previous_department_name}) → ${prevTx.new_position_name} (${prevTx.new_department_name}). Efektif ${formatDateDMY(prevTx.effective_date)}.`;

        await this.db.query(
          `INSERT INTO decision_letters (
             id, sk_number, letter_type, title, employee_id, source_reference,
             effective_date, issued_date, signatory_name, signatory_title,
             status, summary, created_by
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::date, 'Rina Kusuma', 'VP Human Resources', 'ISSUED', $9, $10)`,
          [
            randomUUID(),
            generatedSkNumber,
            prevTx.transaction_type,
            `Surat Keputusan ${prevTx.transaction_type.replace(/_/g, ' ')} — ${prevTx.employee_name}`,
            prevTx.employee_id,
            prevTx.transaction_code,
            prevTx.effective_date,
            issuedDate,
            summary,
            reviewer,
          ]
        );
      }

      await this.db.query(
        `UPDATE employment_transactions
         SET status = $1, reviewed_by = $2, reviewed_at = NOW(),
             decision_notes = $3, generated_sk_number = COALESCE($4, generated_sk_number)
         WHERE id = $5`,
        [dto.decision, reviewer, decisionNotes, generatedSkNumber, id]
      );
    });

    const updated = this.mapTransactionRow(await this.fetchTransactionRow(id));
    await this.auditService.record({
      actor,
      action: `EMPLOYMENT_TX_${dto.decision}`,
      module: 'employment',
      entity_type: 'transaction',
      entity_id: id,
      previous_value: prevTx,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  // ==================== DECISION LETTERS (SK) ====================

  private async allocateNextSkNumber(letterType: string, effectiveDate: string): Promise<string> {
    const res = await this.db.query(
      "SELECT pattern, next_sequence FROM decision_letter_formats WHERE id = 'default' LIMIT 1"
    );
    const pattern = String(res.rows[0]?.pattern ?? 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}');
    const seq = Number(res.rows[0]?.next_sequence ?? 1);
    const nextSeq = seq + 1;
    const today = new Date().toISOString().slice(0, 10);
    const samplePreview = formatSkPreview(pattern, 'PROMOTION', today, nextSeq);

    await this.db.query(
      `UPDATE decision_letter_formats
       SET next_sequence = $1, sample_preview = $2
       WHERE id = 'default'`,
      [nextSeq, samplePreview]
    );
    return formatSkPreview(pattern, letterType, effectiveDate, seq);
  }

  async getDecisionLetterFormat() {
    const res = await this.db.query(
      "SELECT * FROM decision_letter_formats WHERE id = 'default' LIMIT 1"
    );
    const row = res.rows[0];
    return {
      success: true,
      data: {
        pattern: String(row?.pattern ?? 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}'),
        next_sequence: Number(row?.next_sequence ?? 1),
        sample_preview: String(row?.sample_preview ?? 'SK/PROM/2026/12/0001'),
        updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
        updated_by: String(row?.updated_by ?? 'System Super Admin'),
      },
    };
  }

  async updateDecisionLetterFormat(
    dto: UpdateDecisionLetterFormatDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['organization.update', 'role.update'],
      'Hanya Company Admin yang dapat mengubah format nomor SK'
    );
    const pattern = dto.pattern.trim() || 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}';
    const curRes = await this.db.query(
      "SELECT next_sequence FROM decision_letter_formats WHERE id = 'default' LIMIT 1"
    );
    const nextSeq = Number(curRes.rows[0]?.next_sequence ?? 1);
    const today = new Date().toISOString().slice(0, 10);
    const samplePreview = formatSkPreview(pattern, 'PROMOTION', today, nextSeq);
    const updatedBy = user?.full_name ?? 'System';

    const res = await this.db.query(
      `UPDATE decision_letter_formats
       SET pattern = $1, sample_preview = $2, updated_by = $3, updated_at = NOW()
       WHERE id = 'default'
       RETURNING *`,
      [pattern, samplePreview, updatedBy]
    );
    const row = res.rows[0];
    const data = {
      pattern,
      next_sequence: nextSeq,
      sample_preview: samplePreview,
      updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
      updated_by: updatedBy,
    };
    await this.auditService.record({
      actor,
      action: 'UPDATE_SK_FORMAT',
      module: 'employment',
      entity_type: 'decision_letter_format',
      entity_id: 'default',
      previous_value: null,
      new_value: data,
    });
    return { success: true, data };
  }

  private mapDecisionLetterRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      sk_number: String(row.sk_number),
      letter_type: String(row.letter_type),
      title: String(row.title),
      employee_id: String(row.employee_id),
      employee_number: String(row.employee_number ?? '-'),
      employee_name: String(row.employee_name ?? '-'),
      department_name: String(row.department_name ?? '-'),
      position_name: String(row.position_name ?? '-'),
      source_reference: row.source_reference ? String(row.source_reference) : null,
      effective_date: toDateStr(row.effective_date as Date | string) ?? '',
      issued_date: toDateStr(row.issued_date as Date | string) ?? '',
      signatory_name: String(row.signatory_name),
      signatory_title: String(row.signatory_title),
      status: String(row.status),
      summary: String(row.summary),
      created_by: String(row.created_by ?? ''),
      created_at: toIso(row.created_at as Date | string) ?? new Date().toISOString(),
    };
  }

  async listDecisionLetters(q: DecisionLetterListQuery) {
    const res = await this.db.query(
      `SELECT dl.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name
       FROM decision_letters dl
       JOIN employees e ON e.id = dl.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       ORDER BY dl.created_at DESC`
    );

    let rows = res.rows.map((r) => this.mapDecisionLetterRow(r));
    const search = (q.search ?? '').toLowerCase().trim();
    if (search) {
      rows = rows.filter(
        (r) =>
          r.sk_number.toLowerCase().includes(search) ||
          r.employee_name.toLowerCase().includes(search) ||
          r.title.toLowerCase().includes(search)
      );
    }
    if (q.letter_type) rows = rows.filter((r) => r.letter_type === q.letter_type);
    if (q.status) rows = rows.filter((r) => r.status === q.status);

    const paged = paginateRows(rows, q.page, q.per_page);
    return { success: true, data: paged.data, meta: paged.meta };
  }

  async issueDecisionLetter(
    dto: IssueDecisionLetterDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    this.assertAnyPermission(
      user,
      ['employee.update', 'employee.status'],
      'Tidak memiliki izin menerbitkan Surat Keputusan'
    );
    const empRes = await this.db.query(
      `SELECT e.id, e.employee_number, e.full_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       WHERE e.id = $1
       LIMIT 1`,
      [dto.employee_id]
    );
    const emp = empRes.rows[0];
    if (!emp) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employee not found' });
    }

    const id = randomUUID();
    const issuedDate = new Date().toISOString().slice(0, 10);
    const createdBy = user?.full_name ?? 'System';

    const inserted = await this.db.withTransaction(async () => {
      const skNumber = await this.allocateNextSkNumber(dto.letter_type, dto.effective_date);
      const res = await this.db.query(
        `INSERT INTO decision_letters (
           id, sk_number, letter_type, title, employee_id, source_reference,
           effective_date, issued_date, signatory_name, signatory_title,
           status, summary, created_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::date, $9, $10, 'ISSUED', $11, $12)
         RETURNING *`,
        [
          id,
          skNumber,
          dto.letter_type,
          dto.title.trim(),
          dto.employee_id,
          dto.source_reference?.trim() || null,
          dto.effective_date,
          issuedDate,
          dto.signatory_name.trim(),
          dto.signatory_title.trim(),
          dto.summary.trim(),
          createdBy,
        ]
      );
      return res.rows[0];
    });

    const created = this.mapDecisionLetterRow({
      ...inserted,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_name: emp.department_name,
      position_name: emp.position_name,
    });

    await this.auditService.record({
      actor,
      action: 'ISSUE_DECISION_LETTER',
      module: 'employment',
      entity_type: 'decision_letter',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }
}
