import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import type { AuthenticatedUser, DataScope } from '../auth/auth.types';
import {
  decryptSensitive,
  encryptEmail,
  encryptSensitive,
  hashEmail,
  hashSensitive,
} from '../common/crypto.util';
import { hashPassword } from '../common/password.util';
import { parseSpreadsheetRows, rowsToExcelBuffer } from '../common/excel.util';
import { DatabaseService } from '../database/database.service';
import type { UpdateEmployeePlacementDto, UpsertEmployeeDto } from './dto/employee.dto';

const EMPLOYEE_TEMPLATE_HEADERS = [
  'employee_number',
  'nik',
  'full_name',
  'npwp',
  'gender',
  'place_of_birth',
  'date_of_birth',
  'marital_status',
  'nationality',
  'phone_number',
  'company_email',
  'personal_email',
  'join_date',
  'employment_type',
  'employment_status',
  'branch_code',
  'department_code',
  'division_code',
  'position_code',
  'job_level_code',
  'direct_manager_number',
  'contract_start_date',
  'contract_end_date',
  'probation_end_date',
  'street_address',
  'city',
  'province',
  'postal_code',
  'country',
  'emergency_contact_name',
  'emergency_relationship',
  'emergency_phone',
  'bpjs_kesehatan',
  'bpjs_ketenagakerjaan',
  'bank_name',
  'bank_account_number',
  'bank_account_holder',
] as const;

export interface EmployeeListQuery {
  search?: string;
  branch_id?: string;
  department_id?: string;
  employment_status?: string;
  employment_type?: string;
  is_active?: string;
  sort_by?: string;
  sort_dir?: string;
  page?: string;
  per_page?: string;
}

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

interface EmployeeRow {
  id: string;
  user_id: string | null;
  employee_number: string;
  full_name: string;
  preferred_name: string | null;
  gender: string | null;
  place_of_birth: string | null;
  date_of_birth: Date | string | null;
  marital_status: string | null;
  nationality: string | null;
  personal_email: string | null;
  company_email: string | null;
  phone_number: string | null;
  join_date: Date | string;
  employment_type: string;
  employment_status: string;
  branch_id: string;
  branch_name: string;
  department_id: string;
  department_name: string;
  division_id: string | null;
  division_name: string | null;
  position_id: string;
  position_name: string;
  job_level_id: string;
  job_level_name: string;
  direct_manager_id: string | null;
  direct_manager_name: string | null;
  contract_start_date: Date | string | null;
  contract_end_date: Date | string | null;
  probation_end_date: Date | string | null;
  nik: string | null;
  nik_hash: string | null;
  npwp: string | null;
  bpjs_kesehatan: string | null;
  bpjs_ketenagakerjaan: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  has_profile_photo: boolean;
  is_active: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

@Injectable()
export class EmployeesService implements OnModuleInit, OnModuleDestroy {
  private dailyTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService
  ) {}

  onModuleInit() {
    // Run scheduled effective-date changes on startup & every 24 hours (AC-03)
    void this.applyScheduledChangeRequests().catch(() => undefined);
    this.dailyTimer = setInterval(() => {
      void this.applyScheduledChangeRequests().catch(() => undefined);
    }, 24 * 60 * 60 * 1000);
    this.dailyTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.dailyTimer) {
      clearInterval(this.dailyTimer);
      this.dailyTimer = null;
    }
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private toDateStr(val: Date | string | null | undefined): string | null {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return String(val).slice(0, 10);
  }

  private toIso(val: Date | string | null | undefined): string {
    if (!val) return new Date().toISOString();
    if (val instanceof Date) return val.toISOString();
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? String(val) : parsed.toISOString();
  }

  private getScope(user: AuthenticatedUser | undefined, code: string): DataScope {
    const match = user?.permissions.find((p) => p.code.toLowerCase() === code.toLowerCase());
    return match?.data_scope ?? 'OWN';
  }

  private isHrActor(user: AuthenticatedUser | undefined): boolean {
    if (!user) return false;
    const roleMatch = user.roles?.some((r) =>
      ['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN'].includes(r.code)
    );
    if (roleMatch) return true;
    return this.getScope(user, 'employee.update') === 'ALL';
  }

  private assertEmployeeVisible(
    emp: { id: string; department_id: string },
    user: AuthenticatedUser | undefined,
    scope: DataScope
  ) {
    if (scope === 'ALL') return;
    if (scope === 'DEPARTMENT') {
      if (user?.department_id && emp.department_id === user.department_id) return;
      if (user?.employee_id && emp.id === user.employee_id) return;
    }
    if (scope === 'OWN' && user?.employee_id && emp.id === user.employee_id) return;
    throw new ForbiddenException({
      code: 'FORBIDDEN',
      message: 'Employee record is outside your authorized data scope',
    });
  }

  /** AC-01 & unique field check: Block duplicate NIK / NPWP / Phone / Employee Number */
  private async assertUniqueColumn(
    whereExpr: string,
    value: string,
    code: string,
    label: string,
    excludeEmployeeId?: string
  ) {
    const params: unknown[] = [value];
    let sql = `
      SELECT e.id, e.employee_number, e.full_name, d.department_name, p.position_name
      FROM employees e
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN positions p ON p.id = e.position_id
      WHERE ${whereExpr}
    `;
    if (excludeEmployeeId) {
      params.push(excludeEmployeeId);
      sql += ` AND e.id <> $2`;
    }
    const existing = await this.db.query<{
      id: string;
      employee_number: string;
      full_name: string;
      department_name: string | null;
      position_name: string | null;
    }>(sql, params);

    if (existing.rows[0]) {
      const rec = existing.rows[0];
      throw new ConflictException({
        code,
        message: `${label} sudah terdaftar atas nama ${rec.full_name} (${rec.employee_number})`,
        details: { existing_employee: rec },
      });
    }
  }

  private async assertUniqueNik(nik: string | null | undefined, excludeEmployeeId?: string) {
    const trimmed = nik?.trim();
    if (!trimmed) return;
    await this.assertUniqueColumn(
      'e.nik_hash = $1',
      hashSensitive(trimmed),
      'DUPLICATE_NIK',
      'NIK',
      excludeEmployeeId
    );
  }

  private async assertUniqueNpwp(npwp: string | null | undefined, excludeEmployeeId?: string) {
    const trimmed = npwp?.trim();
    if (!trimmed) return;
    await this.assertUniqueColumn(
      'e.npwp_hash = $1',
      hashSensitive(trimmed),
      'DUPLICATE_NPWP',
      'NPWP',
      excludeEmployeeId
    );
  }

  private async assertUniquePhone(phone: string | null | undefined, excludeEmployeeId?: string) {
    const trimmed = phone?.trim();
    if (!trimmed) return;
    await this.assertUniqueColumn(
      'e.phone_number_hash = $1',
      hashSensitive(trimmed),
      'DUPLICATE_PHONE_NUMBER',
      'Phone Number',
      excludeEmployeeId
    );
  }

  async checkUniqueness(dto: {
    employee_number?: string | null;
    nik?: string | null;
    npwp?: string | null;
    phone_number?: string | null;
    exclude_id?: string | null;
  }) {
    const conflicts: Array<{
      field: 'employee_number' | 'nik' | 'npwp' | 'phone_number';
      message: string;
      existing_employee: { id: string; employee_number: string; full_name: string };
    }> = [];

    const checkOne = async (
      field: 'employee_number' | 'nik' | 'npwp' | 'phone_number',
      whereExpr: string,
      val: string | null | undefined,
      label: string
    ) => {
      const trimmed = val?.trim();
      if (!trimmed) return;
      const params: unknown[] = [trimmed];
      let sql = `SELECT id, employee_number, full_name FROM employees WHERE ${whereExpr}`;
      if (dto.exclude_id) {
        params.push(dto.exclude_id);
        sql += ` AND id <> $2`;
      }
      const res = await this.db.query<{
        id: string;
        employee_number: string;
        full_name: string;
      }>(sql, params);
      if (res.rows[0]) {
        const rec = res.rows[0];
        conflicts.push({
          field,
          message: `${label} sudah terdaftar atas nama ${rec.full_name} (${rec.employee_number})`,
          existing_employee: rec,
        });
      }
    };

    await Promise.all([
      checkOne(
        'employee_number',
        'UPPER(employee_number) = UPPER($1)',
        dto.employee_number,
        'Employee Number'
      ),
      checkOne(
        'nik',
        'nik_hash = $1',
        dto.nik?.trim() ? hashSensitive(dto.nik) : null,
        'NIK'
      ),
      checkOne(
        'npwp',
        'npwp_hash = $1',
        dto.npwp?.trim() ? hashSensitive(dto.npwp) : null,
        'NPWP'
      ),
      checkOne(
        'phone_number',
        'phone_number_hash = $1',
        dto.phone_number?.trim() ? hashSensitive(dto.phone_number) : null,
        'Phone Number'
      ),
    ]);

    return {
      success: true,
      data: {
        valid: conflicts.length === 0,
        conflicts,
      },
    };
  }

  private mapListRow(row: EmployeeRow) {
    return {
      id: row.id,
      user_id: row.user_id,
      employee_number: row.employee_number,
      full_name: row.full_name,
      preferred_name: row.preferred_name,
      company_email: decryptSensitive(row.company_email),
      phone_number: decryptSensitive(row.phone_number),
      join_date: this.toDateStr(row.join_date) ?? '',
      employment_type: row.employment_type,
      employment_status: row.employment_status,
      branch_id: row.branch_id,
      branch_name: row.branch_name,
      department_id: row.department_id,
      department_name: row.department_name,
      division_id: row.division_id,
      division_name: row.division_name,
      position_id: row.position_id,
      position_name: row.position_name,
      job_level_id: row.job_level_id,
      job_level_name: row.job_level_name,
      direct_manager_id: row.direct_manager_id,
      direct_manager_name: row.direct_manager_name,
      is_active: row.is_active,
      created_at: this.toIso(row.created_at),
      updated_at: this.toIso(row.updated_at),
    };
  }

  private buildWhereClause(query: EmployeeListQuery, user: AuthenticatedUser | undefined, scope: DataScope) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (scope === 'DEPARTMENT') {
      if (user?.department_id) {
        values.push(user.department_id);
        conditions.push(`e.department_id = $${values.length}`);
      } else {
        conditions.push('1 = 0');
      }
    } else if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(`e.id = $${values.length}`);
      } else {
        conditions.push('1 = 0');
      }
    }

    if (query.search?.trim()) {
      values.push(`%${query.search.trim()}%`);
      conditions.push(
        `(e.employee_number ILIKE $${values.length} OR e.full_name ILIKE $${values.length} OR COALESCE(e.company_email, '') ILIKE $${values.length})`
      );
    }
    if (query.branch_id?.trim()) {
      values.push(query.branch_id.trim());
      conditions.push(`e.branch_id = $${values.length}`);
    }
    if (query.department_id?.trim()) {
      values.push(query.department_id.trim());
      conditions.push(`e.department_id = $${values.length}`);
    }
    if (query.employment_status?.trim()) {
      values.push(query.employment_status.trim());
      conditions.push(`e.employment_status = $${values.length}`);
    }
    if (query.employment_type?.trim()) {
      values.push(query.employment_type.trim());
      conditions.push(`e.employment_type = $${values.length}`);
    }
    if (query.is_active === 'true' || query.is_active === 'false') {
      values.push(query.is_active === 'true');
      conditions.push(`e.is_active = $${values.length}`);
    }

    return {
      whereClause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
      values,
    };
  }

  private resolveSort(sortBy?: string, sortDir?: string): string {
    const dir = sortDir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    switch (sortBy) {
      case 'employee_number':
        return `e.employee_number ${dir}`;
      case 'join_date':
        return `e.join_date ${dir}`;
      case 'department_name':
        return `d.department_name ${dir}`;
      case 'employment_status':
        return `e.employment_status ${dir}`;
      default:
        return `e.full_name ${dir}`;
    }
  }

  async listEmployees(query: EmployeeListQuery, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'employee.read');
    const { whereClause, values } = this.buildWhereClause(query, user, scope);
    const orderBy = this.resolveSort(query.sort_by, query.sort_dir);

    const page = Math.max(1, Number(query.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(query.per_page) || 10));
    const offset = (page - 1) * perPage;

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM employees e ${whereClause}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const dataRes = await this.db.query<EmployeeRow>(
      `SELECT
         e.*,
         b.branch_name,
         d.department_name,
         dv.division_name,
         p.position_name,
         jl.level_name AS job_level_name,
         mgr.full_name AS direct_manager_name,
         (e.photo_data IS NOT NULL) AS has_profile_photo
       FROM employees e
       JOIN branches b ON b.id = e.branch_id
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN divisions dv ON dv.id = e.division_id
       JOIN positions p ON p.id = e.position_id
       JOIN job_levels jl ON jl.id = e.job_level_id
       LEFT JOIN employees mgr ON mgr.id = e.direct_manager_id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return {
      success: true,
      data: dataRes.rows.map((r) => this.mapListRow(r)),
      meta: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async getExpiringContracts(user: AuthenticatedUser | undefined, days = 30) {
    const safeDays = Math.min(Math.max(1, Math.floor(days)), 90);
    const scope = this.getScope(user, 'employee.read');
    const { whereClause, values } = this.buildWhereClause({ is_active: 'true' }, user, scope);
    values.push(safeDays);
    const extraCondition = `e.contract_end_date IS NOT NULL AND e.contract_end_date >= CURRENT_DATE AND e.contract_end_date <= (CURRENT_DATE + ($${values.length}::int * INTERVAL '1 day'))`;
    const fullWhere = whereClause ? `${whereClause} AND ${extraCondition}` : `WHERE ${extraCondition}`;

    const res = await this.db.query<{
      id: string;
      employee_number: string;
      full_name: string;
      department_name: string;
      position_name: string;
      employment_type: string;
      contract_end_date: Date | string;
      days_remaining: number;
    }>(
      `SELECT
         e.id,
         e.employee_number,
         e.full_name,
         d.department_name,
         p.position_name,
         e.employment_type,
         e.contract_end_date,
         (e.contract_end_date - CURRENT_DATE)::int AS days_remaining
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       JOIN positions p ON p.id = e.position_id
       ${fullWhere}
       ORDER BY e.contract_end_date ASC, e.full_name ASC`,
      values
    );

    return {
      success: true,
      data: res.rows.map((r) => ({
        id: r.id,
        employee_number: r.employee_number,
        full_name: r.full_name,
        department_name: r.department_name,
        position_name: r.position_name,
        employment_type: r.employment_type,
        contract_end_date: this.toDateStr(r.contract_end_date) ?? '',
        days_remaining: Number(r.days_remaining),
      })),
    };
  }

  /** AC-05: Every employee export records exact applied filters in audit log */
  async exportEmployeesExcel(
    query: EmployeeListQuery,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ): Promise<Buffer> {
    const scope = this.getScope(user, 'employee.export');
    const { whereClause, values } = this.buildWhereClause(query, user, scope);
    const dataRes = await this.db.query<
      EmployeeRow & {
        branch_code: string;
        department_code: string;
        division_code: string | null;
        position_code: string;
        job_level_code: string;
        direct_manager_number: string | null;
        street_address: string | null;
        city: string | null;
        province: string | null;
        postal_code: string | null;
        country: string | null;
        emergency_contact_name: string | null;
        emergency_relationship: string | null;
        emergency_phone: string | null;
      }
    >(
      `SELECT
         e.*,
         b.branch_code,
         b.branch_name,
         d.department_code,
         d.department_name,
         dv.division_code,
         dv.division_name,
         p.position_code,
         p.position_name,
         jl.level_code AS job_level_code,
         jl.level_name AS job_level_name,
         mgr.employee_number AS direct_manager_number,
         mgr.full_name AS direct_manager_name,
         addr.street_address,
         addr.city,
         addr.province,
         addr.postal_code,
         addr.country,
         cnt.contact_name AS emergency_contact_name,
         cnt.relationship AS emergency_relationship,
         cnt.phone_number AS emergency_phone,
         FALSE AS has_profile_photo
       FROM employees e
       JOIN branches b ON b.id = e.branch_id
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN divisions dv ON dv.id = e.division_id
       JOIN positions p ON p.id = e.position_id
       JOIN job_levels jl ON jl.id = e.job_level_id
       LEFT JOIN employees mgr ON mgr.id = e.direct_manager_id
       LEFT JOIN LATERAL (
         SELECT street_address, city, province, postal_code, country
         FROM employee_addresses
         WHERE employee_id = e.id
         ORDER BY is_primary DESC, created_at ASC
         LIMIT 1
       ) addr ON TRUE
       LEFT JOIN LATERAL (
         SELECT contact_name, relationship, phone_number
         FROM employee_contacts
         WHERE employee_id = e.id
         ORDER BY is_primary DESC, created_at ASC
         LIMIT 1
       ) cnt ON TRUE
       ${whereClause}
       ORDER BY e.employee_number ASC`,
      values
    );

    const header = [...EMPLOYEE_TEMPLATE_HEADERS];
    const dataRows = dataRes.rows.map((r) => [
      r.employee_number,
      decryptSensitive(r.nik) ?? '',
      r.full_name,
      decryptSensitive(r.npwp) ?? '',
      r.gender ?? '',
      r.place_of_birth ?? '',
      this.toDateStr(r.date_of_birth) ?? '',
      r.marital_status ?? '',
      r.nationality ?? '',
      decryptSensitive(r.phone_number) ?? '',
      decryptSensitive(r.company_email) ?? '',
      decryptSensitive(r.personal_email) ?? '',
      this.toDateStr(r.join_date) ?? '',
      r.employment_type,
      r.employment_status,
      r.branch_code,
      r.department_code,
      r.division_code ?? '',
      r.position_code,
      r.job_level_code,
      r.direct_manager_number ?? '',
      this.toDateStr(r.contract_start_date) ?? '',
      this.toDateStr(r.contract_end_date) ?? '',
      this.toDateStr(r.probation_end_date) ?? '',
      r.street_address ?? '',
      r.city ?? '',
      r.province ?? '',
      r.postal_code ?? '',
      r.country ?? '',
      r.emergency_contact_name ?? '',
      r.emergency_relationship ?? '',
      decryptSensitive(r.emergency_phone) ?? '',
      decryptSensitive(r.bpjs_kesehatan) ?? '',
      decryptSensitive(r.bpjs_ketenagakerjaan) ?? '',
      decryptSensitive(r.bank_name) ?? '',
      decryptSensitive(r.bank_account_number) ?? '',
      decryptSensitive(r.bank_account_holder) ?? '',
    ]);

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'EXPORT_EMPLOYEES',
      entity_type: 'employee',
      entity_id: null,
      new_value: {
        exported_rows: dataRes.rows.length,
        scope,
        format: 'xlsx',
        filters: {
          search: query.search || null,
          branch_id: query.branch_id || null,
          department_id: query.department_id || null,
          employment_status: query.employment_status || null,
          employment_type: query.employment_type || null,
          is_active: query.is_active ?? null,
        },
      },
    });

    return rowsToExcelBuffer('Employees', header, dataRows);
  }

  async getEmployeeById(id: string, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'employee.read');
    const empRes = await this.db.query<EmployeeRow>(
      `SELECT
         e.*,
         b.branch_name,
         d.department_name,
         dv.division_name,
         p.position_name,
         jl.level_name AS job_level_name,
         mgr.full_name AS direct_manager_name,
         (e.photo_data IS NOT NULL) AS has_profile_photo
       FROM employees e
       JOIN branches b ON b.id = e.branch_id
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN divisions dv ON dv.id = e.division_id
       JOIN positions p ON p.id = e.position_id
       JOIN job_levels jl ON jl.id = e.job_level_id
       LEFT JOIN employees mgr ON mgr.id = e.direct_manager_id
       WHERE e.id = $1`,
      [id]
    );
    const row = empRes.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(row, user, scope);

    const [addrRes, contactRes, contractRes, familyRes] = await Promise.all([
      this.db.query(
        `SELECT id, address_type, street_address, city, province, postal_code, country, is_primary
         FROM employee_addresses WHERE employee_id = $1 ORDER BY is_primary DESC, created_at ASC`,
        [id]
      ),
      this.db.query(
        `SELECT id, contact_type, contact_name, relationship, phone_number, email, is_primary
         FROM employee_contacts WHERE employee_id = $1 ORDER BY is_primary DESC, created_at ASC`,
        [id]
      ),
      this.db.query(
        `SELECT id, contract_number, employment_type, start_date, end_date, probation_end_date, status, notes, created_at
         FROM employee_contracts WHERE employee_id = $1 ORDER BY start_date DESC`,
        [id]
      ),
      this.db.query(
        `SELECT id, full_name, relationship, date_of_birth, is_dependent, notes
         FROM employee_family_members WHERE employee_id = $1 ORDER BY created_at ASC`,
        [id]
      ),
    ]);

    return {
      success: true,
      data: {
        ...this.mapListRow(row),
        gender: row.gender,
        place_of_birth: row.place_of_birth,
        date_of_birth: this.toDateStr(row.date_of_birth),
        marital_status: row.marital_status,
        nationality: row.nationality,
        personal_email: decryptSensitive(row.personal_email),
        nik: decryptSensitive(row.nik),
        npwp: decryptSensitive(row.npwp),
        bpjs_kesehatan: decryptSensitive(row.bpjs_kesehatan),
        bpjs_ketenagakerjaan: decryptSensitive(row.bpjs_ketenagakerjaan),
        bank_name: decryptSensitive(row.bank_name),
        bank_account_number: decryptSensitive(row.bank_account_number),
        bank_account_holder: decryptSensitive(row.bank_account_holder),
        has_profile_photo: row.has_profile_photo,
        contract_start_date: this.toDateStr(row.contract_start_date),
        contract_end_date: this.toDateStr(row.contract_end_date),
        probation_end_date: this.toDateStr(row.probation_end_date),
        addresses: addrRes.rows,
        contacts: contactRes.rows.map((c) => ({
          ...c,
          phone_number: decryptSensitive(c.phone_number) ?? '',
          email: decryptSensitive(c.email),
        })),
        family_members: familyRes.rows.map((f) => ({
          ...f,
          date_of_birth: this.toDateStr(f.date_of_birth),
        })),
        contracts: contractRes.rows.map((c) => ({
          ...c,
          start_date: this.toDateStr(c.start_date),
          end_date: this.toDateStr(c.end_date),
          probation_end_date: this.toDateStr(c.probation_end_date),
          created_at: this.toIso(c.created_at),
        })),
      },
    };
  }

  private formatTimestampId(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(
      date.getHours()
    )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  }

  private async generateUniqueEmployeeNumber(reservedSet?: Set<string>): Promise<string> {
    let offsetSec = 0;
    while (true) {
      const candidate = this.formatTimestampId(new Date(Date.now() + offsetSec * 1000));
      if (reservedSet?.has(candidate)) {
        offsetSec += 1;
        continue;
      }
      if (!reservedSet) {
        const exists = await this.db.query(
          `SELECT 1 FROM employees WHERE UPPER(employee_number) = UPPER($1) LIMIT 1`,
          [candidate]
        );
        if (exists.rows.length > 0) {
          offsetSec += 1;
          continue;
        }
      }
      return candidate;
    }
  }

  async createEmployee(dto: UpsertEmployeeDto, actor: AuditActor) {
    const empNumber = dto.employee_number?.trim()
      ? dto.employee_number.trim().toUpperCase()
      : await this.generateUniqueEmployeeNumber();
    const dup = await this.db.query(`SELECT id FROM employees WHERE UPPER(employee_number) = $1`, [
      empNumber,
    ]);
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_EMPLOYEE_NUMBER',
        message: `Employee number ${empNumber} already exists`,
      });
    }

    // AC-01 & unique identity/contact checks
    await this.assertUniqueNik(dto.nik);
    await this.assertUniqueNpwp(dto.npwp);
    await this.assertUniquePhone(dto.phone_number);

    const newId = await this.db.withTransaction(async () => {
      const inserted = await this.db.query<{ id: string }>(
      `INSERT INTO employees (
         user_id, employee_number, full_name, preferred_name, gender, place_of_birth, date_of_birth,
         marital_status, nationality, personal_email, company_email, phone_number, phone_number_hash, join_date,
         employment_type, employment_status, branch_id, department_id, division_id, position_id,
         job_level_id, direct_manager_id, contract_start_date, contract_end_date, probation_end_date,
         nik, nik_hash, npwp, npwp_hash, bpjs_kesehatan, bpjs_ketenagakerjaan,
         bank_name, bank_account_number, bank_account_holder
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11, $12, $13, $14,
         $15, $16, $17, $18, $19, $20,
         $21, $22, $23, $24, $25,
         $26, $27, $28, $29, $30, $31,
         $32, $33, $34
       ) RETURNING id`,
      [
        dto.user_id || null,
        empNumber,
        dto.full_name.trim(),
        dto.preferred_name?.trim() || null,
        dto.gender || null,
        dto.place_of_birth?.trim() || null,
        dto.date_of_birth || null,
        dto.marital_status || null,
        dto.nationality?.trim() || null,
        dto.personal_email?.trim() ? encryptEmail(dto.personal_email) : null,
        dto.company_email?.trim() ? encryptEmail(dto.company_email) : null,
        dto.phone_number?.trim() ? encryptSensitive(dto.phone_number) : null,
        dto.phone_number?.trim() ? hashSensitive(dto.phone_number) : null,
        dto.join_date,
        dto.employment_type,
        dto.employment_status,
        dto.branch_id,
        dto.department_id,
        dto.division_id || null,
        dto.position_id,
        dto.job_level_id,
        dto.direct_manager_id || null,
        dto.contract_start_date || null,
        dto.contract_end_date || null,
        dto.probation_end_date || null,
        dto.nik?.trim() ? encryptSensitive(dto.nik) : null,
        dto.nik?.trim() ? hashSensitive(dto.nik) : null,
        dto.npwp?.trim() ? encryptSensitive(dto.npwp) : null,
        dto.npwp?.trim() ? hashSensitive(dto.npwp) : null,
        dto.bpjs_kesehatan?.trim() ? encryptSensitive(dto.bpjs_kesehatan) : null,
        dto.bpjs_ketenagakerjaan?.trim() ? encryptSensitive(dto.bpjs_ketenagakerjaan) : null,
        dto.bank_name?.trim() ? encryptSensitive(dto.bank_name) : null,
        dto.bank_account_number?.trim() ? encryptSensitive(dto.bank_account_number) : null,
        dto.bank_account_holder?.trim() ? encryptSensitive(dto.bank_account_holder) : null,
      ]
    );
    const newId = inserted.rows[0]!.id;

    await this.replaceRelatedLists(newId, dto);

    if (dto.contract_start_date) {
      await this.db.query(
        `INSERT INTO employee_contracts (employee_id, contract_number, employment_type, start_date, end_date, probation_end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')`,
        [
          newId,
          `CTR-${empNumber}`,
          dto.employment_type,
          dto.contract_start_date,
          dto.contract_end_date || null,
          dto.probation_end_date || null,
        ]
      );
    }

    if (dto.user_id) {
      await this.db.query(
        `UPDATE users SET employee_id = $1, department_id = $2, updated_at = NOW() WHERE id = $3`,
        [newId, dto.department_id, dto.user_id]
      );
    } else {
      const loginEmail = (dto.company_email || dto.personal_email)?.trim().toLowerCase();
      if (loginEmail) {
        const emailHash = hashEmail(loginEmail);
        const existingUser = await this.db.query<{ id: string }>(
          `SELECT id FROM users WHERE email_hash = $1`,
          [emailHash]
        );
        let linkedUserId = existingUser.rows[0]?.id;
        if (linkedUserId) {
          await this.db.query(
            `UPDATE users SET employee_id = $1, department_id = $2, updated_at = NOW() WHERE id = $3`,
            [newId, dto.department_id, linkedUserId]
          );
        } else {
          const createdUser = await this.db.query<{ id: string }>(
            `INSERT INTO users (id, email, email_hash, full_name, password_hash, is_active, employee_id, department_id)
             VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7)
             RETURNING id`,
            [
              randomUUID(),
              encryptEmail(loginEmail),
              emailHash,
              dto.full_name.trim(),
              hashPassword('Employee123!'),
              newId,
              dto.department_id,
            ]
          );
          linkedUserId = createdUser.rows[0]?.id;
          if (linkedUserId) {
            await this.db.query(
              `INSERT INTO user_roles (user_id, role_id)
               SELECT $1, id FROM roles WHERE code = 'EMPLOYEE'
               ON CONFLICT (user_id, role_id) DO NOTHING`,
              [linkedUserId]
            );
            await this.auditService.record({
              actor,
              module: 'user',
              action: 'AUTO_CREATE_USER',
              entity_type: 'user',
              entity_id: linkedUserId,
              new_value: {
                employee_id: newId,
                employee_number: empNumber,
                role: 'EMPLOYEE',
              },
            });
          }
        }
        if (linkedUserId) {
          await this.db.query(`UPDATE employees SET user_id = $1 WHERE id = $2`, [
            linkedUserId,
            newId,
          ]);
        }
      }
    }

    await this.db.query(
      `INSERT INTO employee_history (
         employee_id, change_type, effective_date, previous_values, new_values,
         branch_id, department_id, division_id, position_id, job_level_id, direct_manager_id,
         employment_type, employment_status, reason, changed_by
       ) VALUES ($1, 'HIRE', $2, '{}'::jsonb, $3::jsonb, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        newId,
        dto.join_date,
        JSON.stringify({
          employee_number: empNumber,
          employment_type: dto.employment_type,
          employment_status: dto.employment_status,
        }),
        dto.branch_id,
        dto.department_id,
        dto.division_id || null,
        dto.position_id,
        dto.job_level_id,
        dto.direct_manager_id || null,
        dto.employment_type,
        dto.employment_status,
        dto.change_reason?.trim() || 'Initial employee creation',
        actor.userId,
      ]
    );

      await this.auditService.record({
        actor,
        module: 'employee',
        action: 'CREATE_EMPLOYEE',
        entity_type: 'employee',
        entity_id: newId,
        new_value: {
          employee_number: empNumber,
          full_name: dto.full_name.trim(),
          department_id: dto.department_id,
          position_id: dto.position_id,
        },
      });

      return newId;
    });

    return this.getEmployeeById(newId, {
      id: actor.userId ?? '',
      email: '',
      full_name: '',
      is_active: true,
      employee_id: null,
      department_id: null,
      roles: [],
      permissions: [{ code: 'employee.read', data_scope: 'ALL' }],
    });
  }

  /** AC-02 & AC-03: Route sensitive EMP changes to HRM approval queue; schedule future effective dates */
  async updateEmployee(
    id: string,
    dto: UpsertEmployeeDto,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ) {
    const scope = this.getScope(user, 'employee.update');
    const existingRes = await this.db.query<EmployeeRow>(`SELECT * FROM employees WHERE id = $1`, [
      id,
    ]);
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(existing, user, scope);

    const empNumber = (dto.employee_number?.trim() || existing.employee_number).toUpperCase();
    const dup = await this.db.query(
      `SELECT id FROM employees WHERE UPPER(employee_number) = $1 AND id <> $2`,
      [empNumber, id]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_EMPLOYEE_NUMBER',
        message: `Employee number ${empNumber} already exists`,
      });
    }

    await this.assertUniqueNik(dto.nik, id);
    await this.assertUniqueNpwp(dto.npwp, id);
    await this.assertUniquePhone(dto.phone_number, id);

    const effectiveDate = dto.effective_date?.trim() || this.todayIso();
    const today = this.todayIso();
    const isHr = this.isHrActor(user);

    const sensitivePayload: Record<string, unknown> = {};
    if (dto.nik !== undefined && (dto.nik?.trim() || null) !== decryptSensitive(existing.nik)) {
      sensitivePayload.nik = dto.nik?.trim() || null;
    }
    if (dto.npwp !== undefined && (dto.npwp?.trim() || null) !== decryptSensitive(existing.npwp)) {
      sensitivePayload.npwp = dto.npwp?.trim() || null;
    }
    if (
      dto.bank_name !== undefined &&
      (dto.bank_name?.trim() || null) !== decryptSensitive(existing.bank_name)
    ) {
      sensitivePayload.bank_name = dto.bank_name?.trim() || null;
    }
    if (
      dto.bank_account_number !== undefined &&
      (dto.bank_account_number?.trim() || null) !== decryptSensitive(existing.bank_account_number)
    ) {
      sensitivePayload.bank_account_number = dto.bank_account_number?.trim() || null;
    }
    if (
      dto.bank_account_holder !== undefined &&
      (dto.bank_account_holder?.trim() || null) !== decryptSensitive(existing.bank_account_holder)
    ) {
      sensitivePayload.bank_account_holder = dto.bank_account_holder?.trim() || null;
    }
    if (dto.marital_status !== undefined && (dto.marital_status || null) !== existing.marital_status) {
      sensitivePayload.marital_status = dto.marital_status || null;
    }
    if (dto.family_members !== undefined) {
      const famRes = await this.db.query(
        `SELECT full_name, relationship, is_dependent FROM employee_family_members WHERE employee_id = $1 ORDER BY created_at ASC`,
        [id]
      );
      const prevFam = JSON.stringify(famRes.rows);
      const nextFam = JSON.stringify(
        dto.family_members.map((f) => ({
          full_name: f.full_name,
          relationship: f.relationship,
          is_dependent: f.is_dependent,
        }))
      );
      if (prevFam !== nextFam) {
        sensitivePayload.family_members = dto.family_members;
      }
    }
    if (dto.addresses !== undefined) {
      const addrRes = await this.db.query(
        `SELECT address_type, street_address, city, province, postal_code, is_primary FROM employee_addresses WHERE employee_id = $1 ORDER BY is_primary DESC, created_at ASC`,
        [id]
      );
      const prevAddr = JSON.stringify(addrRes.rows);
      const nextAddr = JSON.stringify(
        dto.addresses.map((a) => ({
          address_type: a.address_type,
          street_address: a.street_address,
          city: a.city ?? null,
          province: a.province ?? null,
          postal_code: a.postal_code ?? null,
          is_primary: a.is_primary,
        }))
      );
      if (prevAddr !== nextAddr) {
        sensitivePayload.addresses = dto.addresses;
      }
    }

    const hasSensitiveChanges = Object.keys(sensitivePayload).length > 0;

    // AC-02: Non-HR employee changing sensitive attributes -> enter HRM approval queue
    if (!isHr && hasSensitiveChanges) {
      const reqIns = await this.db.query<{ id: string }>(
        `INSERT INTO employee_change_requests (
           employee_id, requested_by, status, effective_date, sensitive_changes, non_sensitive_changes, reason
         ) VALUES ($1, $2, 'PENDING_APPROVAL', $3, $4::jsonb, $5::jsonb, $6)
         RETURNING id`,
        [
          id,
          actor.userId,
          effectiveDate,
          JSON.stringify(sensitivePayload),
          JSON.stringify({
            phone_number: dto.phone_number ?? existing.phone_number,
            personal_email: dto.personal_email ?? existing.personal_email,
          }),
          dto.change_reason?.trim() || 'Employee self-service sensitive data update',
        ]
      );

      await this.auditService.record({
        actor,
        module: 'employee',
        action: 'REQUEST_SENSITIVE_CHANGE',
        entity_type: 'employee_change_request',
        entity_id: reqIns.rows[0]!.id,
        new_value: {
          employee_id: id,
          effective_date: effectiveDate,
          fields: Object.keys(sensitivePayload),
        },
      });

      const current = await this.getEmployeeById(id, user);
      return {
        ...current,
        meta: {
          pending_approval: true,
          change_request_id: reqIns.rows[0]!.id,
          message: 'Perubahan atribut sensitif masuk antrean persetujuan HRM.',
        },
      };
    }

    // AC-03: Future effective date by HRM/HRS -> schedule for daily job
    if (isHr && effectiveDate > today) {
      const reqIns = await this.db.query<{ id: string }>(
        `INSERT INTO employee_change_requests (
           employee_id, requested_by, status, effective_date, sensitive_changes, non_sensitive_changes,
           reason, reviewed_by, reviewed_at
         ) VALUES ($1, $2, 'SCHEDULED', $3, $4::jsonb, $5::jsonb, $6, $2, NOW())
         RETURNING id`,
        [
          id,
          actor.userId,
          effectiveDate,
          JSON.stringify(sensitivePayload),
          JSON.stringify({
            full_name: dto.full_name.trim(),
            preferred_name: dto.preferred_name?.trim() || null,
            gender: dto.gender || null,
            place_of_birth: dto.place_of_birth?.trim() || null,
            date_of_birth: dto.date_of_birth || null,
            nationality: dto.nationality?.trim() || null,
            personal_email: dto.personal_email?.trim() || null,
            company_email: dto.company_email?.trim() || null,
            phone_number: dto.phone_number?.trim() || null,
            employment_type: dto.employment_type,
            employment_status: dto.employment_status,
            branch_id: dto.branch_id,
            department_id: dto.department_id,
            division_id: dto.division_id || null,
            position_id: dto.position_id,
            job_level_id: dto.job_level_id,
            direct_manager_id: dto.direct_manager_id || null,
            contacts: dto.contacts,
          }),
          dto.change_reason?.trim() || `Scheduled effective ${effectiveDate}`,
        ]
      );

      await this.auditService.record({
        actor,
        module: 'employee',
        action: 'SCHEDULE_EMPLOYEE_CHANGE',
        entity_type: 'employee_change_request',
        entity_id: reqIns.rows[0]!.id,
        new_value: { employee_id: id, effective_date: effectiveDate },
      });

      const current = await this.getEmployeeById(id, user);
      return {
        ...current,
        meta: {
          scheduled: true,
          effective_date: effectiveDate,
          change_request_id: reqIns.rows[0]!.id,
          message: `Perubahan dijadwalkan untuk tanggal efektif ${effectiveDate}.`,
        },
      };
    }

    await this.applyDirectEmployeeUpdate(id, existing, dto, effectiveDate, actor);
    return this.getEmployeeById(id, user);
  }

  private async applyDirectEmployeeUpdate(
    id: string,
    existing: EmployeeRow,
    dto: UpsertEmployeeDto,
    effectiveDate: string,
    actor: AuditActor
  ) {
    const empNumber = (dto.employee_number?.trim() || existing.employee_number).toUpperCase();
    await this.db.query(
      `UPDATE employees SET
         user_id = $1, employee_number = $2, full_name = $3, preferred_name = $4, gender = $5,
         place_of_birth = $6, date_of_birth = $7, marital_status = $8, nationality = $9,
         personal_email = $10, company_email = $11, phone_number = $12, phone_number_hash = $13, join_date = $14,
         employment_type = $15, employment_status = $16, branch_id = $17, department_id = $18,
         division_id = $19, position_id = $20, job_level_id = $21, direct_manager_id = $22,
         contract_start_date = $23, contract_end_date = $24, probation_end_date = $25,
         nik = COALESCE($26, nik),
         nik_hash = COALESCE($27, nik_hash),
         npwp = COALESCE($28, npwp),
         npwp_hash = COALESCE($29, npwp_hash),
         bpjs_kesehatan = COALESCE($30, bpjs_kesehatan),
         bpjs_ketenagakerjaan = COALESCE($31, bpjs_ketenagakerjaan),
         bank_name = COALESCE($32, bank_name),
         bank_account_number = COALESCE($33, bank_account_number),
         bank_account_holder = COALESCE($34, bank_account_holder),
         updated_at = NOW()
       WHERE id = $35`,
      [
        dto.user_id !== undefined ? dto.user_id || null : existing.user_id,
        empNumber,
        dto.full_name.trim(),
        dto.preferred_name?.trim() || null,
        dto.gender || null,
        dto.place_of_birth?.trim() || null,
        dto.date_of_birth || null,
        dto.marital_status || null,
        dto.nationality?.trim() || null,
        dto.personal_email?.trim() ? encryptEmail(dto.personal_email) : null,
        dto.company_email?.trim() ? encryptEmail(dto.company_email) : null,
        dto.phone_number?.trim() ? encryptSensitive(dto.phone_number) : null,
        dto.phone_number?.trim() ? hashSensitive(dto.phone_number) : null,
        dto.join_date,
        dto.employment_type,
        dto.employment_status,
        dto.branch_id,
        dto.department_id,
        dto.division_id || null,
        dto.position_id,
        dto.job_level_id,
        dto.direct_manager_id || null,
        dto.contract_start_date || null,
        dto.contract_end_date || null,
        dto.probation_end_date || null,
        dto.nik !== undefined ? (dto.nik?.trim() ? encryptSensitive(dto.nik) : null) : null,
        dto.nik !== undefined ? (dto.nik?.trim() ? hashSensitive(dto.nik) : null) : null,
        dto.npwp !== undefined ? (dto.npwp?.trim() ? encryptSensitive(dto.npwp) : null) : null,
        dto.npwp !== undefined ? (dto.npwp?.trim() ? hashSensitive(dto.npwp) : null) : null,
        dto.bpjs_kesehatan !== undefined
          ? dto.bpjs_kesehatan?.trim()
            ? encryptSensitive(dto.bpjs_kesehatan)
            : null
          : null,
        dto.bpjs_ketenagakerjaan !== undefined
          ? dto.bpjs_ketenagakerjaan?.trim()
            ? encryptSensitive(dto.bpjs_ketenagakerjaan)
            : null
          : null,
        dto.bank_name !== undefined
          ? dto.bank_name?.trim()
            ? encryptSensitive(dto.bank_name)
            : null
          : null,
        dto.bank_account_number !== undefined
          ? dto.bank_account_number?.trim()
            ? encryptSensitive(dto.bank_account_number)
            : null
          : null,
        dto.bank_account_holder !== undefined
          ? dto.bank_account_holder?.trim()
            ? encryptSensitive(dto.bank_account_holder)
            : null
          : null,
        id,
      ]
    );

    await this.replaceRelatedLists(id, dto);

    const orgChanged =
      existing.branch_id !== dto.branch_id ||
      existing.department_id !== dto.department_id ||
      existing.position_id !== dto.position_id ||
      existing.job_level_id !== dto.job_level_id ||
      existing.employment_type !== dto.employment_type ||
      existing.employment_status !== dto.employment_status;

    if (orgChanged || dto.change_reason?.trim()) {
      await this.db.query(
        `INSERT INTO employee_history (
           employee_id, change_type, effective_date, previous_values, new_values,
           branch_id, department_id, division_id, position_id, job_level_id, direct_manager_id,
           employment_type, employment_status, reason, changed_by
         ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          id,
          existing.department_id !== dto.department_id ? 'TRANSFER' : 'UPDATE',
          effectiveDate,
          JSON.stringify({
            branch_id: existing.branch_id,
            department_id: existing.department_id,
            position_id: existing.position_id,
            job_level_id: existing.job_level_id,
            employment_status: existing.employment_status,
          }),
          JSON.stringify({
            branch_id: dto.branch_id,
            department_id: dto.department_id,
            position_id: dto.position_id,
            job_level_id: dto.job_level_id,
            employment_status: dto.employment_status,
          }),
          dto.branch_id,
          dto.department_id,
          dto.division_id || null,
          dto.position_id,
          dto.job_level_id,
          dto.direct_manager_id || null,
          dto.employment_type,
          dto.employment_status,
          dto.change_reason?.trim() || 'Employee profile updated',
          actor.userId,
        ]
      );
    }

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'UPDATE_EMPLOYEE',
      entity_type: 'employee',
      entity_id: id,
      previous_value: {
        full_name: existing.full_name,
        department_id: existing.department_id,
        position_id: existing.position_id,
        employment_status: existing.employment_status,
      },
      new_value: {
        full_name: dto.full_name.trim(),
        department_id: dto.department_id,
        position_id: dto.position_id,
        employment_status: dto.employment_status,
      },
    });
  }

  async updatePlacement(
    id: string,
    dto: UpdateEmployeePlacementDto,
    actor: AuditActor
  ) {
    const existingRes = await this.db.query(
      `SELECT id, branch_id, department_id, division_id, position_id, job_level_id,
         direct_manager_id, employment_type, employment_status
       FROM employees WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Employee not found' });
    }
    if (dto.direct_manager_id && dto.direct_manager_id === id) {
      throw new BadRequestException({
        code: 'INVALID_MANAGER',
        message: 'Employee cannot report to themselves',
      });
    }

    const effectiveDate = dto.effective_date || this.todayIso();
    const reason = dto.reason?.trim() || 'Organization placement & reporting update';
    const divisionId = dto.division_id || null;
    const directManagerId = dto.direct_manager_id || null;

    await this.db.withTransaction(async () => {
      await this.db.query(
        `UPDATE employees
         SET branch_id = $1,
             department_id = $2,
             division_id = $3,
             position_id = $4,
             job_level_id = $5,
             direct_manager_id = $6,
             updated_at = NOW()
         WHERE id = $7`,
        [
          dto.branch_id,
          dto.department_id,
          divisionId,
          dto.position_id,
          dto.job_level_id,
          directManagerId,
          id,
        ]
      );

      await this.db.query(
        `INSERT INTO employee_history (
           employee_id, change_type, effective_date, previous_values, new_values,
           branch_id, department_id, division_id, position_id, job_level_id, direct_manager_id,
           employment_type, employment_status, reason, changed_by
         )
         VALUES ($1, 'PLACEMENT_UPDATE', $2::date, $3::jsonb, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          id,
          effectiveDate,
          JSON.stringify({
            branch_id: existing.branch_id,
            department_id: existing.department_id,
            division_id: existing.division_id,
            position_id: existing.position_id,
            job_level_id: existing.job_level_id,
            direct_manager_id: existing.direct_manager_id,
          }),
          JSON.stringify({
            branch_id: dto.branch_id,
            department_id: dto.department_id,
            division_id: divisionId,
            position_id: dto.position_id,
            job_level_id: dto.job_level_id,
            direct_manager_id: directManagerId,
          }),
          dto.branch_id,
          dto.department_id,
          divisionId,
          dto.position_id,
          dto.job_level_id,
          directManagerId,
          existing.employment_type,
          existing.employment_status,
          reason,
          actor.userId ?? null,
        ]
      );
    });

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'UPDATE_EMPLOYEE_PLACEMENT',
      entity_type: 'employee',
      entity_id: id,
      previous_value: {
        branch_id: existing.branch_id,
        department_id: existing.department_id,
        division_id: existing.division_id,
        position_id: existing.position_id,
        job_level_id: existing.job_level_id,
        direct_manager_id: existing.direct_manager_id,
      },
      new_value: {
        branch_id: dto.branch_id,
        department_id: dto.department_id,
        division_id: divisionId,
        position_id: dto.position_id,
        job_level_id: dto.job_level_id,
        direct_manager_id: directManagerId,
      },
    });

    return {
      success: true,
      data: {
        id,
        branch_id: dto.branch_id,
        department_id: dto.department_id,
        division_id: divisionId,
        position_id: dto.position_id,
        job_level_id: dto.job_level_id,
        direct_manager_id: directManagerId,
      },
    };
  }

  private async replaceRelatedLists(employeeId: string, dto: Partial<UpsertEmployeeDto>) {
    if (dto.addresses) {
      await this.db.query(`DELETE FROM employee_addresses WHERE employee_id = $1`, [employeeId]);
      for (const addr of dto.addresses) {
        await this.db.query(
          `INSERT INTO employee_addresses (employee_id, address_type, street_address, city, province, postal_code, country, is_primary)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            employeeId,
            addr.address_type,
            addr.street_address,
            addr.city || null,
            addr.province || null,
            addr.postal_code || null,
            addr.country || 'Indonesia',
            addr.is_primary,
          ]
        );
      }
    }
    if (dto.contacts) {
      await this.db.query(`DELETE FROM employee_contacts WHERE employee_id = $1`, [employeeId]);
      for (const c of dto.contacts) {
        await this.db.query(
          `INSERT INTO employee_contacts (employee_id, contact_type, contact_name, relationship, phone_number, email, is_primary)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            employeeId,
            c.contact_type,
            c.contact_name,
            c.relationship || null,
            encryptSensitive(c.phone_number),
            c.email?.trim() ? encryptEmail(c.email) : null,
            c.is_primary,
          ]
        );
      }
    }
    if (dto.family_members) {
      await this.db.query(`DELETE FROM employee_family_members WHERE employee_id = $1`, [
        employeeId,
      ]);
      for (const f of dto.family_members) {
        await this.db.query(
          `INSERT INTO employee_family_members (employee_id, full_name, relationship, date_of_birth, is_dependent, notes)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            employeeId,
            f.full_name,
            f.relationship,
            f.date_of_birth || null,
            Boolean(f.is_dependent),
            f.notes || null,
          ]
        );
      }
    }
  }

  // ---- AC-02 & AC-03: Change Requests Queue & Daily Scheduler ----

  async listChangeRequests(user: AuthenticatedUser | undefined) {
    const isHr = this.isHrActor(user);
    const params: unknown[] = [];
    let whereClause = '';
    if (!isHr) {
      if (!user?.employee_id) {
        return { success: true, data: [] };
      }
      params.push(user.employee_id);
      whereClause = `WHERE cr.employee_id = $1`;
    }

    const res = await this.db.query(
      `SELECT
         cr.*,
         e.employee_number,
         e.full_name AS employee_name,
         req_u.full_name AS requested_by_name,
         rev_u.full_name AS reviewed_by_name
       FROM employee_change_requests cr
       JOIN employees e ON e.id = cr.employee_id
       LEFT JOIN users req_u ON req_u.id = cr.requested_by
       LEFT JOIN users rev_u ON rev_u.id = cr.reviewed_by
       ${whereClause}
       ORDER BY cr.created_at DESC`,
      params
    );
    return {
      success: true,
      data: res.rows.map((r) => ({
        ...r,
        effective_date: this.toDateStr(r.effective_date),
        reviewed_at: r.reviewed_at ? this.toIso(r.reviewed_at) : null,
        applied_at: r.applied_at ? this.toIso(r.applied_at) : null,
        created_at: this.toIso(r.created_at),
      })),
    };
  }

  async approveChangeRequest(reqId: string, user: AuthenticatedUser | undefined, actor: AuditActor) {
    if (!this.isHrActor(user)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only HRM or Super Admin can approve sensitive change requests',
      });
    }
    const res = await this.db.query<{
      id: string;
      employee_id: string;
      status: string;
      effective_date: Date | string;
      sensitive_changes: Record<string, unknown>;
      non_sensitive_changes: Record<string, unknown>;
      reason: string | null;
    }>(`SELECT * FROM employee_change_requests WHERE id = $1`, [reqId]);
    const cr = res.rows[0];
    if (!cr) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Change request not found' });
    }
    if (cr.status !== 'PENDING_APPROVAL') {
      throw new BadRequestException({
        code: 'INVALID_STATE',
        message: `Change request is already ${cr.status}`,
      });
    }

    const effectiveDate = this.toDateStr(cr.effective_date) ?? this.todayIso();
    const today = this.todayIso();

    if (effectiveDate > today) {
      await this.db.query(
        `UPDATE employee_change_requests
         SET status = 'SCHEDULED', reviewed_by = $1, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $2`,
        [actor.userId, reqId]
      );
    } else {
      await this.applyChangeRequestPayload(cr, actor);
      await this.db.query(
        `UPDATE employee_change_requests
         SET status = 'APPLIED', reviewed_by = $1, reviewed_at = NOW(), applied_at = NOW(), updated_at = NOW()
         WHERE id = $2`,
        [actor.userId, reqId]
      );
    }

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'APPROVE_CHANGE_REQUEST',
      entity_type: 'employee_change_request',
      entity_id: reqId,
      new_value: {
        employee_id: cr.employee_id,
        effective_date: effectiveDate,
        scheduled: effectiveDate > today,
      },
    });

    return { success: true, data: { id: reqId, status: effectiveDate > today ? 'SCHEDULED' : 'APPLIED' } };
  }

  async rejectChangeRequest(
    reqId: string,
    rejectionReason: string | undefined,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ) {
    if (!this.isHrActor(user)) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Only HRM or Super Admin can reject change requests',
      });
    }
    const res = await this.db.query(
      `UPDATE employee_change_requests
       SET status = 'REJECTED', reviewed_by = $1, reviewed_at = NOW(), rejection_reason = $2, updated_at = NOW()
       WHERE id = $3 AND status = 'PENDING_APPROVAL'
       RETURNING id, employee_id`,
      [actor.userId, rejectionReason?.trim() || null, reqId]
    );
    if (!res.rows[0]) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Pending change request not found',
      });
    }

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'REJECT_CHANGE_REQUEST',
      entity_type: 'employee_change_request',
      entity_id: reqId,
      new_value: { employee_id: res.rows[0].employee_id, rejection_reason: rejectionReason ?? null },
    });

    return { success: true, data: { id: reqId, status: 'REJECTED' } };
  }

  /** Daily job (AC-03): applies all SCHEDULED change requests whose effective_date <= today */
  async applyScheduledChangeRequests(): Promise<{ applied_count: number }> {
    const due = await this.db.query<{
      id: string;
      employee_id: string;
      effective_date: Date | string;
      sensitive_changes: Record<string, unknown>;
      non_sensitive_changes: Record<string, unknown>;
      reason: string | null;
      reviewed_by: string | null;
      requested_by: string | null;
    }>(
      `SELECT * FROM employee_change_requests
       WHERE status = 'SCHEDULED' AND effective_date <= CURRENT_DATE
       ORDER BY effective_date ASC, created_at ASC`
    );

    let appliedCount = 0;
    for (const cr of due.rows) {
      await this.applyChangeRequestPayload(cr, {
        userId: cr.reviewed_by ?? cr.requested_by ?? null,
        ipAddress: '127.0.0.1',
        userAgent: 'HRIS-Daily-Scheduler',
      });
      await this.db.query(
        `UPDATE employee_change_requests SET status = 'APPLIED', applied_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [cr.id]
      );
      appliedCount += 1;
    }
    return { applied_count: appliedCount };
  }

  private async applyChangeRequestPayload(
    cr: {
      id: string;
      employee_id: string;
      effective_date: Date | string;
      sensitive_changes: Record<string, unknown>;
      non_sensitive_changes: Record<string, unknown>;
      reason: string | null;
    },
    actor: AuditActor
  ) {
    const sens = cr.sensitive_changes ?? {};
    const nonSens = cr.non_sensitive_changes ?? {};
    const empId = cr.employee_id;

    if (typeof sens.nik === 'string' && sens.nik.trim()) {
      await this.assertUniqueNik(sens.nik, empId);
    }

    const updates: string[] = [];
    const vals: unknown[] = [];
    const pushCol = (col: string, val: unknown) => {
      vals.push(val);
      updates.push(`${col} = $${vals.length}`);
    };

    if ('nik' in sens) {
      const nikVal = typeof sens.nik === 'string' ? sens.nik.trim() : '';
      pushCol('nik', nikVal ? encryptSensitive(nikVal) : null);
      pushCol('nik_hash', nikVal ? hashSensitive(nikVal) : null);
    }
    if ('npwp' in sens) {
      const v = typeof sens.npwp === 'string' ? sens.npwp.trim() : '';
      pushCol('npwp', v ? encryptSensitive(v) : null);
      pushCol('npwp_hash', v ? hashSensitive(v) : null);
    }
    if ('bank_name' in sens) {
      const v = typeof sens.bank_name === 'string' ? sens.bank_name.trim() : '';
      pushCol('bank_name', v ? encryptSensitive(v) : null);
    }
    if ('bank_account_number' in sens) {
      const v = typeof sens.bank_account_number === 'string' ? sens.bank_account_number.trim() : '';
      pushCol('bank_account_number', v ? encryptSensitive(v) : null);
    }
    if ('bank_account_holder' in sens) {
      const v = typeof sens.bank_account_holder === 'string' ? sens.bank_account_holder.trim() : '';
      pushCol('bank_account_holder', v ? encryptSensitive(v) : null);
    }
    if ('marital_status' in sens) {
      pushCol('marital_status', sens.marital_status || null);
    }

    const directFields = [
      'full_name',
      'preferred_name',
      'gender',
      'place_of_birth',
      'date_of_birth',
      'nationality',
      'personal_email',
      'company_email',
      'phone_number',
      'employment_type',
      'employment_status',
      'branch_id',
      'department_id',
      'division_id',
      'position_id',
      'job_level_id',
      'direct_manager_id',
    ];
    for (const f of directFields) {
      if (f in nonSens) {
        const raw = nonSens[f];
        if (f === 'personal_email' || f === 'company_email') {
          const str = typeof raw === 'string' ? raw.trim() : '';
          pushCol(f, str ? encryptEmail(str) : null);
        } else if (f === 'phone_number') {
          const str = typeof raw === 'string' ? raw.trim() : '';
          pushCol('phone_number', str ? encryptSensitive(str) : null);
          pushCol('phone_number_hash', str ? hashSensitive(str) : null);
        } else {
          pushCol(f, raw ?? null);
        }
      }
    }

    if (updates.length > 0) {
      vals.push(empId);
      await this.db.query(
        `UPDATE employees SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${vals.length}`,
        vals
      );
    }

    await this.replaceRelatedLists(empId, {
      addresses: Array.isArray(sens.addresses) ? (sens.addresses as UpsertEmployeeDto['addresses']) : undefined,
      family_members: Array.isArray(sens.family_members)
        ? (sens.family_members as UpsertEmployeeDto['family_members'])
        : undefined,
      contacts: Array.isArray(nonSens.contacts) ? (nonSens.contacts as UpsertEmployeeDto['contacts']) : undefined,
    });

    await this.db.query(
      `INSERT INTO employee_history (employee_id, change_type, effective_date, previous_values, new_values, reason, changed_by)
       VALUES ($1, 'CHANGE_REQUEST_APPLIED', $2, '{}'::jsonb, $3::jsonb, $4, $5)`,
      [
        empId,
        this.toDateStr(cr.effective_date) ?? this.todayIso(),
        JSON.stringify({ ...sens, ...nonSens }),
        cr.reason || 'Approved/Scheduled change applied',
        actor.userId,
      ]
    );

    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'APPLY_CHANGE_REQUEST',
      entity_type: 'employee_change_request',
      entity_id: cr.id,
      new_value: { employee_id: empId, effective_date: this.toDateStr(cr.effective_date) },
    });
  }

  // ---- AC-04: Bulk CSV Import ----

  async getImportTemplateExcel(): Promise<Buffer> {
    const headers = [...EMPLOYEE_TEMPLATE_HEADERS];
    const sampleRow = [
      '',
      '3273010101950001',
      'Dewi Sartika',
      '123456789012000',
      'FEMALE',
      'Bandung',
      '1995-01-01',
      'SINGLE',
      'Indonesia',
      '081234567890',
      'dewi.sartika@company.local',
      'dewi.sartika@mail.com',
      '2026-12-20',
      'PERMANENT',
      'ACTIVE',
      'JKT-HQ',
      'ENG',
      'PROD',
      'SWE',
      'L2',
      'EMP-0001',
      '2026-12-20',
      '2027-12-20',
      '2027-03-20',
      'Jl. Sudirman No. 12',
      'Jakarta Selatan',
      'DKI Jakarta',
      '12190',
      'Indonesia',
      'Siti Aminah',
      'Mother',
      '081298765432',
      '0001234567890',
      '12345678901',
      'BCA',
      '1234567890',
      'Dewi Sartika',
    ];

    return rowsToExcelBuffer('Employees Template', headers, [sampleRow]);
  }

  async importEmployeesSpreadsheet(
    input: { file_base64?: string; csv_content?: string },
    applyValidOnly: boolean,
    actor: AuditActor
  ) {
    const parsedRows = await parseSpreadsheetRows(input);

    if (parsedRows.length < 2) {
      throw new BadRequestException({
        code: 'EMPTY_SPREADSHEET',
        message: 'Excel/CSV file must include a header row and at least one data row',
      });
    }

    const headers = parsedRows[0]!.map((h) => h.trim().toLowerCase());
    const expectedHeaders: string[] = [...EMPLOYEE_TEMPLATE_HEADERS];
    const isValidTemplate =
      headers.length === expectedHeaders.length &&
      expectedHeaders.every((col, idx) => headers[idx] === col);

    if (!isValidTemplate) {
      const missing = expectedHeaders.filter((h) => !headers.includes(h));
      const extra = headers.filter((h) => !expectedHeaders.includes(h));
      throw new BadRequestException({
        code: 'INVALID_IMPORT_TEMPLATE',
        message:
          missing.length > 0 || extra.length > 0
            ? `File tidak sesuai template import. ${missing.length > 0 ? `Kolom kurang: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '...' : ''}. ` : ''}${extra.length > 0 ? `Kolom tidak dikenal: ${extra.slice(0, 5).join(', ')}.` : ''}`.trim()
            : 'Urutan kolom file tidak sesuai dengan template import. Silakan download template terbaru.',
      });
    }
    const [branchesRes, deptsRes, divisionsRes, posRes, levelsRes, existingEmpsRes] = await Promise.all([
      this.db.query<{ id: string; branch_code: string }>(`SELECT id, branch_code FROM branches`),
      this.db.query<{ id: string; department_code: string }>(`SELECT id, department_code FROM departments`),
      this.db.query<{ id: string; division_code: string }>(`SELECT id, division_code FROM divisions`),
      this.db.query<{ id: string; position_code: string }>(`SELECT id, position_code FROM positions`),
      this.db.query<{ id: string; level_code: string }>(`SELECT id, level_code FROM job_levels`),
      this.db.query<{
        id: string;
        employee_number: string;
        nik_hash: string | null;
        npwp_hash: string | null;
        phone_number_hash: string | null;
      }>(`SELECT id, employee_number, nik_hash, npwp_hash, phone_number_hash FROM employees`),
    ]);

    const branchByCode = new Map(branchesRes.rows.map((b) => [b.branch_code.toUpperCase(), b.id]));
    const deptByCode = new Map(deptsRes.rows.map((d) => [d.department_code.toUpperCase(), d.id]));
    const divisionByCode = new Map(divisionsRes.rows.map((d) => [d.division_code.toUpperCase(), d.id]));
    const posByCode = new Map(posRes.rows.map((p) => [p.position_code.toUpperCase(), p.id]));
    const levelByCode = new Map(levelsRes.rows.map((l) => [l.level_code.toUpperCase(), l.id]));
    const empIdByNumber = new Map(existingEmpsRes.rows.map((e) => [e.employee_number.toUpperCase(), e.id]));
    const usedEmpNumbers = new Set(existingEmpsRes.rows.map((e) => e.employee_number.toUpperCase()));
    const usedNikHashes = new Set(
      existingEmpsRes.rows.map((e) => e.nik_hash).filter((h): h is string => Boolean(h))
    );
    const usedNpwpHashes = new Set(
      existingEmpsRes.rows.map((e) => e.npwp_hash).filter((h): h is string => Boolean(h))
    );
    const usedPhoneHashes = new Set(
      existingEmpsRes.rows.map((e) => e.phone_number_hash).filter((h): h is string => Boolean(h))
    );

    const errors: Array<{ row: number; employee_number: string; field: string; message: string }> = [];
    const validRows: UpsertEmployeeDto[] = [];

    for (let i = 1; i < parsedRows.length; i++) {
      const cols = parsedRows[i]!;
      const rec: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rec[h] = cols[idx] ?? '';
      });

      const rowNum = i + 1;
      const providedEmpNo = (rec.employee_number ?? '').trim().toUpperCase();
      const empNo = providedEmpNo || (await this.generateUniqueEmployeeNumber(usedEmpNumbers));
      const fullName = rec.full_name ?? '';
      const nik = rec.nik ?? '';
      const npwp = rec.npwp ?? '';
      const phone = rec.phone_number ?? '';
      const joinDate = rec.join_date ?? '';
      const branchId = branchByCode.get((rec.branch_code ?? '').toUpperCase());
      const deptId = deptByCode.get((rec.department_code ?? '').toUpperCase());
      const divisionId = rec.division_code
        ? divisionByCode.get(rec.division_code.toUpperCase())
        : undefined;
      const posId = posByCode.get((rec.position_code ?? '').toUpperCase());
      const levelId = levelByCode.get((rec.job_level_code ?? '').toUpperCase());
      const directManagerId = rec.direct_manager_number
        ? empIdByNumber.get(rec.direct_manager_number.toUpperCase()) ?? null
        : null;

      let rowHasError = false;
      const addErr = (field: string, message: string) => {
        rowHasError = true;
        errors.push({ row: rowNum, employee_number: empNo || '-', field, message });
      };

      if (providedEmpNo && usedEmpNumbers.has(providedEmpNo)) {
        addErr('employee_number', `Duplicate employee number ${providedEmpNo}`);
      }

      if (!fullName) addErr('full_name', 'Full name is required');
      if (!joinDate || !/^\d{4}-\d{2}-\d{2}$/.test(joinDate)) addErr('join_date', 'Join date must be YYYY-MM-DD');
      if (!branchId) addErr('branch_code', `Unknown branch code "${rec.branch_code ?? ''}"`);
      if (!deptId) addErr('department_code', `Unknown department code "${rec.department_code ?? ''}"`);
      if (rec.division_code && !divisionId) {
        addErr('division_code', `Unknown division code "${rec.division_code}"`);
      }
      if (!posId) addErr('position_code', `Unknown position code "${rec.position_code ?? ''}"`);
      if (!levelId) addErr('job_level_code', `Unknown job level code "${rec.job_level_code ?? ''}"`);

      if (nik) {
        if (!/^\d{16}$/.test(nik)) {
          addErr('nik', 'NIK must be exactly 16 digits');
        } else {
          const nikHash = hashSensitive(nik);
          if (usedNikHashes.has(nikHash)) {
            addErr('nik', 'Duplicate NIK already exists in tenant or earlier row');
          }
        }
      }
      if (npwp) {
        const npwpHash = hashSensitive(npwp);
        if (usedNpwpHashes.has(npwpHash)) {
          addErr('npwp', 'Duplicate NPWP already exists in tenant or earlier row');
        }
      }
      if (phone) {
        const phoneHash = hashSensitive(phone);
        if (usedPhoneHashes.has(phoneHash)) {
          addErr('phone_number', 'Duplicate phone number already exists in tenant or earlier row');
        }
      }

      if (!rowHasError && branchId && deptId && posId && levelId) {
        usedEmpNumbers.add(empNo);
        if (nik) usedNikHashes.add(hashSensitive(nik));
        if (npwp) usedNpwpHashes.add(hashSensitive(npwp));
        if (phone) usedPhoneHashes.add(hashSensitive(phone));
        validRows.push({
          employee_number: empNo,
          full_name: fullName,
          gender: rec.gender ? rec.gender.toUpperCase() : null,
          place_of_birth: rec.place_of_birth || null,
          date_of_birth: rec.date_of_birth || null,
          marital_status: rec.marital_status ? rec.marital_status.toUpperCase() : null,
          nationality: rec.nationality || null,
          nik: nik || null,
          npwp: npwp || null,
          company_email: rec.company_email || null,
          personal_email: rec.personal_email || null,
          phone_number: phone || null,
          join_date: joinDate,
          employment_type: (rec.employment_type || 'PERMANENT').toUpperCase(),
          employment_status: (rec.employment_status || 'ACTIVE').toUpperCase(),
          branch_id: branchId,
          department_id: deptId,
          division_id: divisionId ?? null,
          position_id: posId,
          job_level_id: levelId,
          direct_manager_id: directManagerId,
          contract_start_date: rec.contract_start_date || null,
          contract_end_date: rec.contract_end_date || null,
          probation_end_date: rec.probation_end_date || null,
          bpjs_kesehatan: rec.bpjs_kesehatan || null,
          bpjs_ketenagakerjaan: rec.bpjs_ketenagakerjaan || null,
          bank_name: rec.bank_name || null,
          bank_account_number: rec.bank_account_number || null,
          bank_account_holder: rec.bank_account_holder || null,
          addresses: rec.street_address
            ? [
                {
                  address_type: 'RESIDENTIAL',
                  street_address: rec.street_address,
                  city: rec.city || null,
                  province: rec.province || null,
                  postal_code: rec.postal_code || null,
                  country: rec.country || 'Indonesia',
                  is_primary: true,
                },
              ]
            : undefined,
          contacts:
            rec.emergency_contact_name && rec.emergency_phone
              ? [
                  {
                    contact_type: 'EMERGENCY',
                    contact_name: rec.emergency_contact_name,
                    relationship: rec.emergency_relationship || null,
                    phone_number: rec.emergency_phone,
                    email: null,
                    is_primary: true,
                  },
                ]
              : undefined,
          change_reason: 'Bulk CSV import',
        });
      }
    }

    // AC-04: Apply only if 0 errors, UNLESS apply_valid_only is explicitly true
    let appliedCount = 0;
    const shouldApply = errors.length === 0 || applyValidOnly;
    if (shouldApply && validRows.length > 0) {
      await this.db.withTransaction(async () => {
        for (const dto of validRows) {
          await this.createEmployee(dto, actor);
          appliedCount += 1;
        }

        await this.auditService.record({
          actor,
          module: 'employee',
          action: 'IMPORT_EMPLOYEES',
          entity_type: 'employee',
          entity_id: null,
          new_value: {
            total_rows: parsedRows.length - 1,
            applied_count: appliedCount,
            error_count: errors.length,
            apply_valid_only: applyValidOnly,
          },
        });
      });
    }

    return {
      success: true,
      data: {
        total_rows: parsedRows.length - 1,
        valid_count: validRows.length,
        error_count: errors.length,
        applied_count: appliedCount,
        blocked_by_errors: errors.length > 0 && !applyValidOnly,
        errors,
      },
    };
  }

  async updateStatus(id: string, isActive: boolean, actor: AuditActor) {
    const res = await this.db.query<{ id: string; is_active: boolean; full_name: string }>(
      `UPDATE employees SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, is_active, full_name`,
      [isActive, id]
    );
    if (!res.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'UPDATE_EMPLOYEE_STATUS',
      entity_type: 'employee',
      entity_id: id,
      new_value: { is_active: isActive },
    });
    return { success: true, data: res.rows[0] };
  }

  async getHistory(id: string, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'employee.read');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    const histRes = await this.db.query(
      `SELECT
         eh.*,
         b.branch_name,
         d.department_name,
         dv.division_name,
         p.position_name,
         jl.level_name AS job_level_name,
         mgr.full_name AS direct_manager_name,
         u.full_name AS changed_by_name
       FROM employee_history eh
       LEFT JOIN branches b ON b.id = eh.branch_id
       LEFT JOIN departments d ON d.id = eh.department_id
       LEFT JOIN divisions dv ON dv.id = eh.division_id
       LEFT JOIN positions p ON p.id = eh.position_id
       LEFT JOIN job_levels jl ON jl.id = eh.job_level_id
       LEFT JOIN employees mgr ON mgr.id = eh.direct_manager_id
       LEFT JOIN users u ON u.id = eh.changed_by
       WHERE eh.employee_id = $1
       ORDER BY eh.effective_date DESC, eh.created_at DESC`,
      [id]
    );

    return {
      success: true,
      data: histRes.rows.map((h) => ({
        ...h,
        effective_date: this.toDateStr(h.effective_date),
        created_at: this.toIso(h.created_at),
      })),
    };
  }

  async listDocuments(id: string, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'employee_document.read');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    const docsRes = await this.db.query(
      `SELECT id, employee_id, document_type, title, file_name, mime_type, file_size_bytes, notes, uploaded_by, created_at
       FROM employee_documents WHERE employee_id = $1 ORDER BY created_at DESC`,
      [id]
    );
    return {
      success: true,
      data: docsRes.rows.map((d) => ({
        ...d,
        file_size_bytes: Number(d.file_size_bytes),
        created_at: this.toIso(d.created_at),
      })),
    };
  }

  async uploadDocument(
    id: string,
    file: UploadedFilePayload,
    body: { document_type?: string; title?: string; notes?: string },
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ) {
    const scope = this.getScope(user, 'employee_document.create');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    const ins = await this.db.query(
      `INSERT INTO employee_documents (employee_id, document_type, title, file_name, mime_type, file_size_bytes, file_data, notes, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, employee_id, document_type, title, file_name, mime_type, file_size_bytes, notes, uploaded_by, created_at`,
      [
        id,
        body.document_type || 'OTHER',
        body.title?.trim() || file.originalname,
        file.originalname,
        file.mimetype || 'application/octet-stream',
        file.size,
        file.buffer,
        body.notes?.trim() || null,
        actor.userId,
      ]
    );
    const doc = ins.rows[0]!;
    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'UPLOAD_EMPLOYEE_DOCUMENT',
      entity_type: 'employee_document',
      entity_id: doc.id,
      new_value: { employee_id: id, title: doc.title, file_name: doc.file_name },
    });

    return {
      success: true,
      data: {
        ...doc,
        file_size_bytes: Number(doc.file_size_bytes),
        created_at: this.toIso(doc.created_at),
      },
    };
  }

  async downloadDocument(id: string, docId: string, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'employee_document.read');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    const docRes = await this.db.query<{
      file_name: string;
      mime_type: string;
      file_data: Buffer | null;
    }>(
      `SELECT file_name, mime_type, file_data FROM employee_documents WHERE id = $1 AND employee_id = $2`,
      [docId, id]
    );
    const doc = docRes.rows[0];
    if (!doc) {
      throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    }
    return doc;
  }

  async deleteDocument(
    id: string,
    docId: string,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ) {
    const scope = this.getScope(user, 'employee_document.delete');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    const del = await this.db.query(
      `DELETE FROM employee_documents WHERE id = $1 AND employee_id = $2 RETURNING id, title`,
      [docId, id]
    );
    if (!del.rows[0]) {
      throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND', message: 'Document not found' });
    }
    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'DELETE_EMPLOYEE_DOCUMENT',
      entity_type: 'employee_document',
      entity_id: docId,
      previous_value: { employee_id: id, title: del.rows[0].title },
    });
    return { success: true, data: { deleted: true } };
  }

  async uploadPhoto(
    id: string,
    file: UploadedFilePayload,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ) {
    const scope = this.getScope(user, 'employee.update');
    const empRes = await this.db.query<{ id: string; department_id: string }>(
      `SELECT id, department_id FROM employees WHERE id = $1`,
      [id]
    );
    if (!empRes.rows[0]) {
      throw new NotFoundException({ code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found' });
    }
    this.assertEmployeeVisible(empRes.rows[0], user, scope);

    await this.db.query(
      `UPDATE employees SET photo_data = $1, photo_mime = $2, updated_at = NOW() WHERE id = $3`,
      [file.buffer, file.mimetype || 'image/jpeg', id]
    );
    await this.auditService.record({
      actor,
      module: 'employee',
      action: 'UPLOAD_EMPLOYEE_PHOTO',
      entity_type: 'employee',
      entity_id: id,
      new_value: { file_name: file.originalname, mime_type: file.mimetype },
    });
    return { success: true, data: { has_profile_photo: true } };
  }

  async getPhoto(id: string) {
    const res = await this.db.query<{ photo_data: Buffer | null; photo_mime: string | null }>(
      `SELECT photo_data, photo_mime FROM employees WHERE id = $1`,
      [id]
    );
    const row = res.rows[0];
    if (!row || !row.photo_data) {
      throw new NotFoundException({ code: 'PHOTO_NOT_FOUND', message: 'Profile photo not found' });
    }
    return row;
  }
}
