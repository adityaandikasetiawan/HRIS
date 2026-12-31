import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import type { AuthenticatedUser, DataScope } from '../auth/auth.types';
import { toDateStr, toIso } from '../common/date.util';
import { DatabaseService } from '../database/database.service';
import type {
  AssignRosterDto,
  CreateHolidayDto,
  CreateShiftSwapDto,
  ProcessShiftSwapDecisionDto,
  UpdateShiftPolicyDto,
  UpdateWorkdayRulesDto,
  UpsertShiftDefinitionDto,
} from './dto/shift.dto';

export interface ShiftDefinitionQuery {
  search?: string;
  is_active?: string;
}

export interface RosterQuery {
  search?: string;
  department_id?: string;
  branch_id?: string;
  month?: string;
  shift_id?: string;
}

export interface ShiftSwapQuery {
  status?: string;
}

export interface HolidayQuery {
  year?: string;
  type?: string;
}

function computeShiftWorkHours(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  isOvernight: boolean
): number {
  const [sh = 0, sm = 0] = startTime.split(':').map(Number);
  const [eh = 0, em = 0] = endTime.split(':').map(Number);
  const startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (isOvernight || endTotal <= startTotal) {
    endTotal += 24 * 60;
  }
  const netMinutes = Math.max(0, endTotal - startTotal - breakMinutes);
  return Math.round((netMinutes / 60) * 10) / 10;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class ShiftsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService
  ) {}

  private getScope(user: AuthenticatedUser | undefined, code: string): DataScope {
    const perm = user?.permissions.find((p) => p.code.toLowerCase() === code.toLowerCase());
    return perm?.data_scope ?? 'ALL';
  }

  // ==================== SHIFT DEFINITIONS ====================

  private mapDefinition(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      start_time: String(row.start_time),
      end_time: String(row.end_time),
      break_minutes: Number(row.break_minutes ?? 60),
      work_hours: Number(row.work_hours ?? 8),
      is_overnight: Boolean(row.is_overnight),
      grace_period_minutes: Number(row.grace_period_minutes ?? 10),
      color: String(row.color ?? '#2563EB'),
      is_active: Boolean(row.is_active),
      description: row.description ? String(row.description) : null,
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
  }

  async listDefinitions(q: ShiftDefinitionQuery) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (q.search?.trim()) {
      values.push(`%${q.search.trim()}%`);
      conditions.push(
        `(code ILIKE $${values.length} OR name ILIKE $${values.length} OR COALESCE(description, '') ILIKE $${values.length})`
      );
    }
    if (q.is_active === 'true' || q.is_active === 'false') {
      values.push(q.is_active === 'true');
      conditions.push(`is_active = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT * FROM shift_definitions ${where} ORDER BY code ASC`,
      values
    );
    return { success: true, data: res.rows.map((r) => this.mapDefinition(r)) };
  }

  async createDefinition(
    dto: UpsertShiftDefinitionDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat menambah data shift.',
      });
    }
    const code = (dto.code ?? '').trim().toUpperCase();
    const name = (dto.name ?? '').trim();
    const startTime = (dto.start_time ?? '').trim();
    const endTime = (dto.end_time ?? '').trim();
    if (!code || !name || !startTime || !endTime) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Kode, nama, jam mulai, dan jam selesai wajib diisi.',
      });
    }
    const dup = await this.db.query(
      'SELECT id FROM shift_definitions WHERE UPPER(code) = $1 LIMIT 1',
      [code]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_SHIFT_CODE',
        message: `Kode shift "${code}" sudah terdaftar.`,
      });
    }

    const breakMinutes = Number(dto.break_minutes ?? 60);
    const isOvernight = Boolean(dto.is_overnight);
    const workHours = computeShiftWorkHours(startTime, endTime, breakMinutes, isOvernight);
    const id = randomUUID();

    const res = await this.db.query(
      `INSERT INTO shift_definitions (
         id, code, name, start_time, end_time, break_minutes, work_hours,
         is_overnight, grace_period_minutes, color, is_active, description
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        id,
        code,
        name,
        startTime,
        endTime,
        breakMinutes,
        workHours,
        isOvernight,
        Number(dto.grace_period_minutes ?? 10),
        dto.color || '#2563EB',
        dto.is_active ?? true,
        dto.description?.trim() || null,
      ]
    );
    const created = this.mapDefinition(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'CREATE_SHIFT_DEFINITION',
      module: 'shifts',
      entity_type: 'shift_definition',
      entity_id: id,
      previous_value: null,
      new_value: { code: created.code, name: created.name, work_hours: created.work_hours },
    });
    return { success: true, data: created };
  }

  async updateDefinition(
    id: string,
    dto: UpsertShiftDefinitionDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat mengubah data shift.',
      });
    }
    const prevRes = await this.db.query('SELECT * FROM shift_definitions WHERE id = $1 LIMIT 1', [
      id,
    ]);
    const prev = prevRes.rows[0];
    if (!prev) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Data shift tidak ditemukan.',
      });
    }

    const nextCode = dto.code ? dto.code.trim().toUpperCase() : String(prev.code);
    if (nextCode !== String(prev.code)) {
      const dup = await this.db.query(
        'SELECT id FROM shift_definitions WHERE id <> $1 AND UPPER(code) = $2 LIMIT 1',
        [id, nextCode]
      );
      if (dup.rows.length > 0) {
        throw new ConflictException({
          code: 'DUPLICATE_SHIFT_CODE',
          message: `Kode shift "${nextCode}" sudah digunakan.`,
        });
      }
    }

    const startTime = dto.start_time !== undefined ? dto.start_time.trim() : String(prev.start_time);
    const endTime = dto.end_time !== undefined ? dto.end_time.trim() : String(prev.end_time);
    const breakMinutes =
      dto.break_minutes !== undefined ? Number(dto.break_minutes) : Number(prev.break_minutes);
    const isOvernight =
      dto.is_overnight !== undefined ? Boolean(dto.is_overnight) : Boolean(prev.is_overnight);
    const workHours = computeShiftWorkHours(startTime, endTime, breakMinutes, isOvernight);

    const res = await this.db.query(
      `UPDATE shift_definitions
       SET code = $1, name = $2, start_time = $3, end_time = $4, break_minutes = $5,
           work_hours = $6, is_overnight = $7, grace_period_minutes = $8, color = $9,
           is_active = $10, description = $11, updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        nextCode,
        dto.name !== undefined ? dto.name.trim() : prev.name,
        startTime,
        endTime,
        breakMinutes,
        workHours,
        isOvernight,
        dto.grace_period_minutes !== undefined
          ? Number(dto.grace_period_minutes)
          : prev.grace_period_minutes,
        dto.color ?? prev.color,
        dto.is_active !== undefined ? Boolean(dto.is_active) : prev.is_active,
        dto.description !== undefined ? dto.description?.trim() || null : prev.description,
        id,
      ]
    );
    const updated = this.mapDefinition(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'UPDATE_SHIFT_DEFINITION',
      module: 'shifts',
      entity_type: 'shift_definition',
      entity_id: id,
      previous_value: null,
      new_value: { code: updated.code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  async deactivateDefinition(
    id: string,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat menonaktifkan data shift.',
      });
    }
    const res = await this.db.query(
      'UPDATE shift_definitions SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING *',
      [id]
    );
    const target = res.rows[0];
    if (!target) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Data shift tidak ditemukan.',
      });
    }
    const mapped = this.mapDefinition(target);
    await this.auditService.record({
      actor,
      action: 'DEACTIVATE_SHIFT_DEFINITION',
      module: 'shifts',
      entity_type: 'shift_definition',
      entity_id: id,
      previous_value: null,
      new_value: { code: mapped.code },
    });
    return { success: true, data: mapped };
  }

  // ==================== SHIFT POLICY ====================

  async getPolicy() {
    const res = await this.db.query("SELECT * FROM shift_policies WHERE id = 'default' LIMIT 1");
    const row = res.rows[0];
    return {
      success: true,
      data: {
        max_consecutive_hours: Number(row?.max_consecutive_hours ?? 12),
        max_consecutive_days: Number(row?.max_consecutive_days ?? 6),
        min_rest_hours_between_shifts: Number(row?.min_rest_hours_between_shifts ?? 11),
        updated_by: String(row?.updated_by ?? 'System Super Admin'),
        updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
      },
    };
  }

  async updatePolicy(
    dto: UpdateShiftPolicyDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat mengubah kebijakan batas jam kerja.',
      });
    }
    const current = (await this.getPolicy()).data;
    const maxHours =
      dto.max_consecutive_hours !== undefined
        ? Number(dto.max_consecutive_hours)
        : current.max_consecutive_hours;
    const maxDays =
      dto.max_consecutive_days !== undefined
        ? Math.max(1, Math.min(14, Number(dto.max_consecutive_days)))
        : current.max_consecutive_days;
    const minRest =
      dto.min_rest_hours_between_shifts !== undefined
        ? Math.max(4, Math.min(24, Number(dto.min_rest_hours_between_shifts)))
        : current.min_rest_hours_between_shifts;
    const updatedBy = user?.full_name ?? 'System';

    const res = await this.db.query(
      `INSERT INTO shift_policies (
         id, max_consecutive_hours, max_consecutive_days, min_rest_hours_between_shifts, updated_by, updated_at
       )
       VALUES ('default', $1, $2, $3, $4, NOW())
       ON CONFLICT (id) DO UPDATE
       SET max_consecutive_hours = EXCLUDED.max_consecutive_hours,
           max_consecutive_days = EXCLUDED.max_consecutive_days,
           min_rest_hours_between_shifts = EXCLUDED.min_rest_hours_between_shifts,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
       RETURNING *`,
      [maxHours, maxDays, minRest, updatedBy]
    );
    const row = res.rows[0];
    const data = {
      max_consecutive_hours: Number(row.max_consecutive_hours),
      max_consecutive_days: Number(row.max_consecutive_days),
      min_rest_hours_between_shifts: Number(row.min_rest_hours_between_shifts),
      updated_by: updatedBy,
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
    await this.auditService.record({
      actor,
      action: 'UPDATE_SHIFT_POLICY',
      module: 'shifts',
      entity_type: 'shift_policy',
      entity_id: null,
      previous_value: null,
      new_value: data,
    });
    return { success: true, data };
  }

  // ==================== ROSTER ====================

  private async fetchRosterRow(id: string) {
    const res = await this.db.query(
      `SELECT r.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(e.department_id::text, '') AS department_id,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(e.branch_id::text, '') AS branch_id,
         COALESCE(b.branch_name, '-') AS branch_name,
         sd.code AS shift_code,
         sd.name AS shift_name,
         sd.start_time,
         sd.end_time,
         sd.work_hours,
         sd.color AS shift_color,
         h.name AS holiday_name,
         (lp.period IS NOT NULL) AS period_locked
       FROM roster_assignments r
       JOIN employees e ON e.id = r.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN branches b ON b.id = e.branch_id
       JOIN shift_definitions sd ON sd.id = r.shift_id
       LEFT JOIN holidays h ON h.holiday_date = r.work_date
       LEFT JOIN locked_periods lp ON lp.period = TO_CHAR(r.work_date, 'YYYY-MM')
       WHERE r.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  private mapRosterRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      employee_id: String(row.employee_id),
      employee_number: String(row.employee_number ?? '-'),
      employee_name: String(row.employee_name ?? '-'),
      department_id: String(row.department_id ?? ''),
      department_name: String(row.department_name ?? '-'),
      branch_id: String(row.branch_id ?? ''),
      branch_name: String(row.branch_name ?? '-'),
      work_date: toDateStr(row.work_date as Date | string) ?? '',
      shift_id: String(row.shift_id),
      shift_code: String(row.shift_code ?? '-'),
      shift_name: String(row.shift_name ?? '-'),
      start_time: String(row.start_time ?? '08:00'),
      end_time: String(row.end_time ?? '17:00'),
      work_hours: Number(row.work_hours ?? 8),
      shift_color: String(row.shift_color ?? '#2563EB'),
      consecutive_hours_warning: Boolean(row.consecutive_hours_warning),
      warning_message: row.warning_message ? String(row.warning_message) : null,
      is_holiday: Boolean(row.holiday_name),
      holiday_name: row.holiday_name ? String(row.holiday_name) : null,
      period_locked: Boolean(row.period_locked),
      notes: row.notes ? String(row.notes) : null,
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
  }

  async listRoster(q: RosterQuery, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'attendance.read');
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(`r.employee_id = $${values.length}`);
      } else {
        conditions.push('1 = 0');
      }
    } else if (scope === 'DEPARTMENT') {
      if (user?.department_id) {
        values.push(user.department_id);
        conditions.push(`e.department_id = $${values.length}`);
      } else {
        conditions.push('1 = 0');
      }
    }

    if (q.month?.trim()) {
      values.push(`${q.month.trim()}%`);
      conditions.push(`TO_CHAR(r.work_date, 'YYYY-MM-DD') LIKE $${values.length}`);
    }
    if (q.department_id?.trim()) {
      values.push(q.department_id.trim());
      conditions.push(`e.department_id = $${values.length}`);
    }
    if (q.branch_id?.trim()) {
      values.push(q.branch_id.trim());
      conditions.push(`e.branch_id = $${values.length}`);
    }
    if (q.shift_id?.trim()) {
      values.push(q.shift_id.trim());
      conditions.push(`r.shift_id = $${values.length}`);
    }
    if (q.search?.trim()) {
      values.push(`%${q.search.trim()}%`);
      conditions.push(
        `(e.full_name ILIKE $${values.length} OR e.employee_number ILIKE $${values.length} OR sd.code ILIKE $${values.length} OR sd.name ILIKE $${values.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT r.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(e.department_id::text, '') AS department_id,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(e.branch_id::text, '') AS branch_id,
         COALESCE(b.branch_name, '-') AS branch_name,
         sd.code AS shift_code,
         sd.name AS shift_name,
         sd.start_time,
         sd.end_time,
         sd.work_hours,
         sd.color AS shift_color,
         h.name AS holiday_name,
         (lp.period IS NOT NULL) AS period_locked
       FROM roster_assignments r
       JOIN employees e ON e.id = r.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN branches b ON b.id = e.branch_id
       JOIN shift_definitions sd ON sd.id = r.shift_id
       LEFT JOIN holidays h ON h.holiday_date = r.work_date
       LEFT JOIN locked_periods lp ON lp.period = TO_CHAR(r.work_date, 'YYYY-MM')
       ${where}
       ORDER BY r.work_date ASC, e.full_name ASC`,
      values
    );
    return { success: true, data: res.rows.map((r) => this.mapRosterRow(r)) };
  }

  private async isPeriodLocked(periodCode: string): Promise<boolean> {
    const res = await this.db.query('SELECT period FROM locked_periods WHERE period = $1 LIMIT 1', [
      periodCode,
    ]);
    return res.rows.length > 0;
  }

  async assignRoster(
    dto: AssignRosterDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    const scope = this.getScope(user, 'attendance.update');
    if (scope === 'OWN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Anda tidak memiliki izin untuk menugaskan roster.',
      });
    }

    const empRes = await this.db.query(
      'SELECT id, department_id FROM employees WHERE id = $1 LIMIT 1',
      [dto.employee_id]
    );
    const emp = empRes.rows[0];
    if (!emp) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Karyawan tidak ditemukan.' });
    }
    if (scope === 'DEPARTMENT' && emp.department_id !== user?.department_id) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Karyawan berada di luar cakupan departemen Anda.',
      });
    }

    const shiftRes = await this.db.query(
      'SELECT * FROM shift_definitions WHERE id = $1 AND is_active = TRUE LIMIT 1',
      [dto.shift_id]
    );
    const shiftRow = shiftRes.rows[0];
    if (!shiftRow) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Data shift aktif tidak ditemukan.',
      });
    }
    const shift = this.mapDefinition(shiftRow);

    const workDate = dto.work_date.trim();
    const periodCode = workDate.slice(0, 7);
    if (await this.isPeriodLocked(periodCode)) {
      throw new ConflictException({
        code: 'PERIOD_LOCKED',
 message: `Periode ${periodCode} sudah terkunci. Perubahan roster tidak diizinkan untuk periode terkunci.`,
      });
    }

    const policy = (await this.getPolicy()).data;
    let warningMsg: string | null = null;
    if (shift.work_hours > policy.max_consecutive_hours) {
 warningMsg = `Durasi shift ${shift.work_hours} jam melebihi batas maksimal ${policy.max_consecutive_hours} jam kerja berturut-turut.`;
    } else if (!shift.is_overnight) {
      const prevDate = shiftIsoDate(workDate, -1);
      const prevRosterRes = await this.db.query(
        `SELECT sd.code, sd.work_hours, sd.is_overnight
         FROM roster_assignments r
         JOIN shift_definitions sd ON sd.id = r.shift_id
         WHERE r.employee_id = $1 AND r.work_date = $2::date
         LIMIT 1`,
        [dto.employee_id, prevDate]
      );
      const prevShift = prevRosterRes.rows[0];
      if (prevShift && prevShift.is_overnight) {
        const combined = Math.round((Number(prevShift.work_hours) + shift.work_hours) * 10) / 10;
        if (combined > policy.max_consecutive_hours) {
 warningMsg = `Kombinasi shift malam sebelumnya (${String(prevShift.code)}) dan shift ini (${shift.code}) mencapai ${combined} jam berturut-turut, melebihi batas ${policy.max_consecutive_hours} jam.`;
        }
      }
    }

    if (warningMsg && !dto.acknowledge_warning) {
      throw new UnprocessableEntityException({
        code: 'CONSECUTIVE_HOURS_WARNING',
        message: warningMsg,
        warning_message: warningMsg,
        max_consecutive_hours: policy.max_consecutive_hours,
        max_consecutive_days: policy.max_consecutive_days,
      });
    }

    const existingRes = await this.db.query<{ id: string }>(
      'SELECT id FROM roster_assignments WHERE employee_id = $1 AND work_date = $2::date LIMIT 1',
      [dto.employee_id, workDate]
    );
    const existingId = existingRes.rows[0]?.id;
    const id = existingId ?? randomUUID();

    if (existingId) {
      await this.db.query(
        `UPDATE roster_assignments
         SET shift_id = $1, notes = $2, consecutive_hours_warning = $3,
             warning_message = $4, updated_at = NOW()
         WHERE id = $5`,
        [shift.id, dto.notes?.trim() || null, Boolean(warningMsg), warningMsg, id]
      );
    } else {
      await this.db.query(
        `INSERT INTO roster_assignments (
           id, employee_id, work_date, shift_id, consecutive_hours_warning, warning_message, notes
         )
         VALUES ($1, $2, $3::date, $4, $5, $6, $7)`,
        [
          id,
          dto.employee_id,
          workDate,
          shift.id,
          Boolean(warningMsg),
          warningMsg,
          dto.notes?.trim() || null,
        ]
      );
    }

    const saved = this.mapRosterRow(await this.fetchRosterRow(id));
    await this.auditService.record({
      actor,
      action: existingId ? 'UPDATE_ROSTER_ASSIGNMENT' : 'ASSIGN_ROSTER',
      module: 'shifts',
      entity_type: 'roster',
      entity_id: id,
      previous_value: null,
      new_value: {
        employee_id: dto.employee_id,
        work_date: workDate,
        shift_code: shift.code,
        consecutive_hours_warning: saved.consecutive_hours_warning,
      },
    });
    return { success: true, data: saved };
  }

  async deleteRoster(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    if (this.getScope(user, 'attendance.update') === 'OWN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Tidak memiliki izin menghapus roster.',
      });
    }
    const existing = await this.fetchRosterRow(id);
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Penugasan roster tidak ditemukan.',
      });
    }
    const workDate = toDateStr(existing.work_date as Date | string) ?? '';
    if (await this.isPeriodLocked(workDate.slice(0, 7))) {
      throw new ConflictException({
        code: 'PERIOD_LOCKED',
        message: 'Penugasan pada periode terkunci tidak dapat dihapus.',
      });
    }
    await this.db.query('DELETE FROM roster_assignments WHERE id = $1', [id]);
    await this.auditService.record({
      actor,
      action: 'DELETE_ROSTER',
      module: 'shifts',
      entity_type: 'roster',
      entity_id: id,
      previous_value: null,
      new_value: { work_date: workDate },
    });
    return { success: true, data: { id } };
  }

  // ==================== SHIFT SWAPS ====================

  private async fetchSwapRow(id: string) {
    const res = await this.db.query(
      `SELECT sw.*,
         reqEmp.full_name AS requester_name,
         reqEmp.employee_number AS requester_number,
         COALESCE(reqDept.department_name, '-') AS requester_department_name,
         reqRoster.work_date AS requester_date,
         reqShift.code AS requester_shift_code,
         reqShift.name AS requester_shift_name,
         tgtEmp.full_name AS target_name,
         tgtEmp.employee_number AS target_number,
         tgtRoster.work_date AS target_date,
         tgtShift.code AS target_shift_code,
         tgtShift.name AS target_shift_name
       FROM shift_swap_requests sw
       JOIN employees reqEmp ON reqEmp.id = sw.requester_employee_id
       LEFT JOIN departments reqDept ON reqDept.id = reqEmp.department_id
       JOIN roster_assignments reqRoster ON reqRoster.id = sw.requester_roster_id
       JOIN shift_definitions reqShift ON reqShift.id = reqRoster.shift_id
       JOIN employees tgtEmp ON tgtEmp.id = sw.target_employee_id
       JOIN roster_assignments tgtRoster ON tgtRoster.id = sw.target_roster_id
       JOIN shift_definitions tgtShift ON tgtShift.id = tgtRoster.shift_id
       WHERE sw.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  private mapSwapRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      requester_employee_id: String(row.requester_employee_id),
      requester_name: String(row.requester_name ?? '-'),
      requester_number: String(row.requester_number ?? '-'),
      requester_department_name: String(row.requester_department_name ?? '-'),
      requester_roster_id: String(row.requester_roster_id),
      requester_date: toDateStr(row.requester_date as Date | string) ?? '-',
      requester_shift_code: String(row.requester_shift_code ?? '-'),
      requester_shift_name: String(row.requester_shift_name ?? '-'),
      target_employee_id: String(row.target_employee_id),
      target_name: String(row.target_name ?? '-'),
      target_number: String(row.target_number ?? '-'),
      target_roster_id: String(row.target_roster_id),
      target_date: toDateStr(row.target_date as Date | string) ?? '-',
      target_shift_code: String(row.target_shift_code ?? '-'),
      target_shift_name: String(row.target_shift_name ?? '-'),
      reason: String(row.reason),
      status: String(row.status),
      reviewed_by_name: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
      reviewed_at: toIso(row.reviewed_at as Date | string | null),
      review_notes: row.review_notes ? String(row.review_notes) : null,
      created_at: toIso(row.created_at as Date | string) ?? new Date().toISOString(),
    };
  }

  async listSwaps(q: ShiftSwapQuery, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user, 'attendance.read');
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(
          `(sw.requester_employee_id = $${values.length} OR sw.target_employee_id = $${values.length})`
        );
      } else {
        conditions.push('1 = 0');
      }
    } else if (scope === 'DEPARTMENT') {
      if (user?.department_id) {
        values.push(user.department_id);
        conditions.push(
          `(reqEmp.department_id = $${values.length} OR tgtEmp.department_id = $${values.length})`
        );
      } else {
        conditions.push('1 = 0');
      }
    }

    if (q.status?.trim()) {
      values.push(q.status.trim().toUpperCase());
      conditions.push(`sw.status = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT sw.*,
         reqEmp.full_name AS requester_name,
         reqEmp.employee_number AS requester_number,
         COALESCE(reqDept.department_name, '-') AS requester_department_name,
         reqRoster.work_date AS requester_date,
         reqShift.code AS requester_shift_code,
         reqShift.name AS requester_shift_name,
         tgtEmp.full_name AS target_name,
         tgtEmp.employee_number AS target_number,
         tgtRoster.work_date AS target_date,
         tgtShift.code AS target_shift_code,
         tgtShift.name AS target_shift_name
       FROM shift_swap_requests sw
       JOIN employees reqEmp ON reqEmp.id = sw.requester_employee_id
       LEFT JOIN departments reqDept ON reqDept.id = reqEmp.department_id
       JOIN roster_assignments reqRoster ON reqRoster.id = sw.requester_roster_id
       JOIN shift_definitions reqShift ON reqShift.id = reqRoster.shift_id
       JOIN employees tgtEmp ON tgtEmp.id = sw.target_employee_id
       JOIN roster_assignments tgtRoster ON tgtRoster.id = sw.target_roster_id
       JOIN shift_definitions tgtShift ON tgtShift.id = tgtRoster.shift_id
       ${where}
       ORDER BY sw.created_at DESC`,
      values
    );
    return { success: true, data: res.rows.map((r) => this.mapSwapRow(r)) };
  }

  async createSwap(dto: CreateShiftSwapDto, actor?: AuditActor) {
    const reqRoster = await this.fetchRosterRow(dto.requester_roster_id);
    const tgtRoster = await this.fetchRosterRow(dto.target_roster_id);
    if (!reqRoster || !tgtRoster) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Jadwal roster asal atau tujuan tidak ditemukan.',
      });
    }
    if (String(reqRoster.employee_id) === String(tgtRoster.employee_id)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Tukar shift harus dilakukan dengan rekan kerja yang berbeda.',
      });
    }

    const reqDate = toDateStr(reqRoster.work_date as Date | string) ?? '';
    const tgtDate = toDateStr(tgtRoster.work_date as Date | string) ?? '';
    if (
      (await this.isPeriodLocked(reqDate.slice(0, 7))) ||
      (await this.isPeriodLocked(tgtDate.slice(0, 7)))
    ) {
      throw new ConflictException({
        code: 'PERIOD_LOCKED',
        message: 'Tidak dapat mengajukan tukar shift pada periode yang sudah terkunci.',
      });
    }

    const id = randomUUID();
    await this.db.query(
      `INSERT INTO shift_swap_requests (
         id, requester_employee_id, requester_roster_id, target_employee_id, target_roster_id, reason, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')`,
      [
        id,
        reqRoster.employee_id,
        reqRoster.id,
        tgtRoster.employee_id,
        tgtRoster.id,
        dto.reason.trim(),
      ]
    );

    const created = this.mapSwapRow(await this.fetchSwapRow(id));
    await this.auditService.record({
      actor,
      action: 'CREATE_SHIFT_SWAP',
      module: 'shifts',
      entity_type: 'shift_swap',
      entity_id: id,
      previous_value: null,
      new_value: { requester_roster_id: reqRoster.id, target_roster_id: tgtRoster.id },
    });
    return { success: true, data: created };
  }

  async processSwapDecision(
    id: string,
    dto: ProcessShiftSwapDecisionDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') === 'OWN') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
 message: 'Persetujuan tukar shift memerlukan peran Manager/HR.',
      });
    }
    const existing = await this.fetchSwapRow(id);
    if (!existing) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Permintaan tukar shift tidak ditemukan.',
      });
    }
    if (String(existing.status) !== 'PENDING') {
      throw new ConflictException({
        code: 'ALREADY_PROCESSED',
        message: 'Permintaan tukar shift sudah diproses sebelumnya.',
      });
    }

    const reviewer = user?.full_name ?? 'System';
    const reviewNotes = dto.review_notes?.trim() || null;

    await this.db.withTransaction(async () => {
      await this.db.query(
        `UPDATE shift_swap_requests
         SET status = $1, reviewed_by_name = $2, reviewed_at = NOW(), review_notes = $3
         WHERE id = $4`,
        [dto.decision, reviewer, reviewNotes, id]
      );

      if (dto.decision === 'APPROVED') {
        const reqRosterRes = await this.db.query<{ shift_id: string }>(
          'SELECT shift_id FROM roster_assignments WHERE id = $1 LIMIT 1',
          [existing.requester_roster_id]
        );
        const tgtRosterRes = await this.db.query<{ shift_id: string }>(
          'SELECT shift_id FROM roster_assignments WHERE id = $1 LIMIT 1',
          [existing.target_roster_id]
        );
        const reqShiftId = reqRosterRes.rows[0]?.shift_id;
        const tgtShiftId = tgtRosterRes.rows[0]?.shift_id;
        if (reqShiftId && tgtShiftId) {
          const swapNote = `Tukar shift disetujui (${reviewer})`;
          await this.db.query(
            'UPDATE roster_assignments SET shift_id = $1, notes = $2, updated_at = NOW() WHERE id = $3',
            [tgtShiftId, swapNote, existing.requester_roster_id]
          );
          await this.db.query(
            'UPDATE roster_assignments SET shift_id = $1, notes = $2, updated_at = NOW() WHERE id = $3',
            [reqShiftId, swapNote, existing.target_roster_id]
          );
        }
      }
    });

    const updated = this.mapSwapRow(await this.fetchSwapRow(id));
    await this.auditService.record({
      actor,
      action: `SHIFT_SWAP_${dto.decision}`,
      module: 'shifts',
      entity_type: 'shift_swap',
      entity_id: id,
      previous_value: null,
      new_value: { decision: dto.decision, review_notes: reviewNotes },
    });
    return { success: true, data: updated };
  }

  // ==================== HOLIDAYS & WORKDAY RULES ====================

  private mapHoliday(row: Record<string, unknown>) {
    const dateStr = toDateStr(row.holiday_date as Date | string) ?? '';
    return {
      id: String(row.id),
      date: dateStr,
      name: String(row.name),
      type: String(row.type),
      applies_to_leave: Boolean(row.applies_to_leave),
      applies_to_overtime: Boolean(row.applies_to_overtime),
      applies_to_workday: Boolean(row.applies_to_workday),
      description: row.description ? String(row.description) : null,
      is_in_locked_period: Boolean(row.locked_period_code),
      locked_period_code: row.locked_period_code ? String(row.locked_period_code) : null,
      created_at: toIso(row.created_at as Date | string) ?? new Date().toISOString(),
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
  }

  async listHolidays(q: HolidayQuery) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (q.year?.trim()) {
      values.push(`${q.year.trim()}%`);
      conditions.push(`TO_CHAR(h.holiday_date, 'YYYY-MM-DD') LIKE $${values.length}`);
    }
    if (q.type?.trim()) {
      values.push(q.type.trim().toUpperCase());
      conditions.push(`h.type = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT h.*, lp.period AS locked_period_code
       FROM holidays h
       LEFT JOIN locked_periods lp ON lp.period = TO_CHAR(h.holiday_date, 'YYYY-MM')
       ${where}
       ORDER BY h.holiday_date ASC`,
      values
    );
    return { success: true, data: res.rows.map((r) => this.mapHoliday(r)) };
  }

  async createHoliday(
    dto: CreateHolidayDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat menambah hari libur.',
      });
    }
    const date = dto.date.trim();
    const name = dto.name.trim();
    const periodCode = date.slice(0, 7);
    if (await this.isPeriodLocked(periodCode)) {
      throw new ConflictException({
        code: 'LOCKED_PERIOD_PROTECTED',
 message: `Periode ${periodCode} sudah terkunci. Perubahan kalender tidak dapat mengubah hasil periode terkunci.`,
      });
    }

    const dup = await this.db.query(
      'SELECT id FROM holidays WHERE holiday_date = $1::date LIMIT 1',
      [date]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_HOLIDAY_DATE',
        message: `Tanggal ${date} sudah terdaftar sebagai hari libur.`,
      });
    }

    const id = randomUUID();
    const res = await this.db.query(
      `INSERT INTO holidays (
         id, holiday_date, name, type, applies_to_leave,
         applies_to_overtime, applies_to_workday, description
       )
       VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8)
       RETURNING *, NULL::text AS locked_period_code`,
      [
        id,
        date,
        name,
        dto.type ?? 'COMPANY',
        dto.applies_to_leave ?? true,
        dto.applies_to_overtime ?? true,
        dto.applies_to_workday ?? true,
        dto.description?.trim() || null,
      ]
    );
    const created = this.mapHoliday(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'CREATE_HOLIDAY',
      module: 'shifts',
      entity_type: 'holiday',
      entity_id: id,
      previous_value: null,
      new_value: { date: created.date, name: created.name, type: created.type },
    });
    return { success: true, data: created };
  }

  async updateHoliday(
    id: string,
    dto: CreateHolidayDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat mengubah hari libur.',
      });
    }
    const prevRes = await this.db.query('SELECT * FROM holidays WHERE id = $1 LIMIT 1', [id]);
    const target = prevRes.rows[0];
    if (!target) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Hari libur tidak ditemukan.' });
    }

    const oldDate = toDateStr(target.holiday_date as Date | string) ?? '';
    const oldPeriod = oldDate.slice(0, 7);
    const date = dto.date.trim();
    const name = dto.name.trim();
    const newPeriod = date.slice(0, 7);

    if ((oldPeriod && (await this.isPeriodLocked(oldPeriod))) || (await this.isPeriodLocked(newPeriod))) {
      throw new ConflictException({
        code: 'LOCKED_PERIOD_PROTECTED',
        message: `Periode ${newPeriod} sudah terkunci. Perubahan kalender tidak dapat mengubah hasil periode terkunci.`,
      });
    }

    const dup = await this.db.query(
      'SELECT id FROM holidays WHERE holiday_date = $1::date AND id <> $2 LIMIT 1',
      [date, id]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_HOLIDAY_DATE',
        message: `Tanggal ${date} sudah terdaftar sebagai hari libur.`,
      });
    }

    const res = await this.db.query(
      `UPDATE holidays
       SET holiday_date = $2::date,
           name = $3,
           type = $4,
           applies_to_leave = $5,
           applies_to_overtime = $6,
           applies_to_workday = $7,
           description = $8,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *, NULL::text AS locked_period_code`,
      [
        id,
        date,
        name,
        dto.type ?? 'COMPANY',
        dto.applies_to_leave ?? true,
        dto.applies_to_overtime ?? true,
        dto.applies_to_workday ?? true,
        dto.description?.trim() || null,
      ]
    );
    const updated = this.mapHoliday(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'UPDATE_HOLIDAY',
      module: 'shifts',
      entity_type: 'holiday',
      entity_id: id,
      previous_value: { date: oldDate, name: target.name, type: target.type },
      new_value: { date: updated.date, name: updated.name, type: updated.type },
    });
    return { success: true, data: updated };
  }

  async deleteHoliday(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat menghapus hari libur.',
      });
    }
    const prevRes = await this.db.query('SELECT * FROM holidays WHERE id = $1 LIMIT 1', [id]);
    const target = prevRes.rows[0];
    if (!target) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Hari libur tidak ditemukan.' });
    }
    const dateStr = toDateStr(target.holiday_date as Date | string) ?? '';
    const periodCode = dateStr.slice(0, 7);
    if (await this.isPeriodLocked(periodCode)) {
      throw new ConflictException({
        code: 'LOCKED_PERIOD_PROTECTED',
 message: `Periode ${periodCode} sudah terkunci. Hari libur pada periode terkunci tidak dapat dihapus agar hasil periode terkunci tetap utuh.`,
      });
    }

    await this.db.query('DELETE FROM holidays WHERE id = $1', [id]);
    await this.auditService.record({
      actor,
      action: 'DELETE_HOLIDAY',
      module: 'shifts',
      entity_type: 'holiday',
      entity_id: id,
      previous_value: null,
      new_value: { date: dateStr, name: target.name },
    });
    return { success: true, data: { id } };
  }

  async getWorkdayRules() {
    const res = await this.db.query("SELECT * FROM workday_rules WHERE id = 'default' LIMIT 1");
    const row = res.rows[0];
    return {
      success: true,
      data: {
        pattern: String(row?.pattern ?? 'MON_FRI'),
        working_days: Array.isArray(row?.working_days)
          ? row.working_days
          : ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        standard_hours_per_day: Number(row?.standard_hours_per_day ?? 8),
        holiday_overtime_multiplier: Number(row?.holiday_overtime_multiplier ?? 2),
        exclude_holidays_from_leave: Boolean(row?.exclude_holidays_from_leave ?? true),
        updated_by: String(row?.updated_by ?? 'System Super Admin'),
        updated_at: toIso(row?.updated_at as Date | string | null) ?? new Date().toISOString(),
      },
    };
  }

  async updateWorkdayRules(
    dto: UpdateWorkdayRulesDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    if (this.getScope(user, 'attendance.update') !== 'ALL') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Hanya HR/Admin yang dapat mengubah aturan hari kerja.',
      });
    }
    const current = (await this.getWorkdayRules()).data;
    const pattern = dto.pattern ?? current.pattern;
    const workingDays =
      Array.isArray(dto.working_days) && dto.working_days.length > 0
        ? dto.working_days
        : current.working_days;
    const standardHours =
      dto.standard_hours_per_day !== undefined
        ? Number(dto.standard_hours_per_day)
        : current.standard_hours_per_day;
    const otMult =
      dto.holiday_overtime_multiplier !== undefined
        ? Number(dto.holiday_overtime_multiplier)
        : current.holiday_overtime_multiplier;
    const excludeHol =
      dto.exclude_holidays_from_leave !== undefined
        ? Boolean(dto.exclude_holidays_from_leave)
        : current.exclude_holidays_from_leave;
    const updatedBy = user?.full_name ?? 'System';

    const res = await this.db.query(
      `INSERT INTO workday_rules (
         id, pattern, working_days, standard_hours_per_day,
         holiday_overtime_multiplier, exclude_holidays_from_leave, updated_by, updated_at
       )
       VALUES ('default', $1, $2::jsonb, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE
       SET pattern = EXCLUDED.pattern,
           working_days = EXCLUDED.working_days,
           standard_hours_per_day = EXCLUDED.standard_hours_per_day,
           holiday_overtime_multiplier = EXCLUDED.holiday_overtime_multiplier,
           exclude_holidays_from_leave = EXCLUDED.exclude_holidays_from_leave,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
       RETURNING *`,
      [pattern, JSON.stringify(workingDays), standardHours, otMult, excludeHol, updatedBy]
    );
    const row = res.rows[0];
    const data = {
      pattern: String(row.pattern),
      working_days: Array.isArray(row.working_days) ? row.working_days : workingDays,
      standard_hours_per_day: Number(row.standard_hours_per_day),
      holiday_overtime_multiplier: Number(row.holiday_overtime_multiplier),
      exclude_holidays_from_leave: Boolean(row.exclude_holidays_from_leave),
      updated_by: updatedBy,
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
    await this.auditService.record({
      actor,
      action: 'UPDATE_WORKDAY_RULES',
      module: 'shifts',
      entity_type: 'workday_rules',
      entity_id: null,
      previous_value: null,
      new_value: data,
    });
    return { success: true, data };
  }

  async listLockedPeriods() {
    const res = await this.db.query('SELECT * FROM locked_periods ORDER BY period DESC');
    return {
      success: true,
      data: res.rows.map((r) => ({
        period: String(r.period),
        label: String(r.label),
        locked_by: String(r.locked_by ?? ''),
        locked_at: toIso(r.locked_at as Date | string) ?? new Date().toISOString(),
      })),
    };
  }
}
