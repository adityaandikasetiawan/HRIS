import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import { DatabaseService } from '../database/database.service';
import type {
  UpsertBranchDto,
  UpsertDepartmentDto,
  UpsertDivisionDto,
  UpsertJobLevelDto,
  UpsertPositionDto,
} from './dto/organization.dto';

export interface OrgListQuery {
  page?: number;
  per_page?: number;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
  is_active?: string;
  department_id?: string;
  division_id?: string;
  job_level_id?: string;
}

@Injectable()
export class OrganizationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService
  ) {}

  private normalizePagination(q: OrgListQuery) {
    const page = Math.max(1, Number(q.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(q.per_page) || 10));
    const search = (q.search ?? '').trim();
    const isActive =
      q.is_active === 'true' ? true : q.is_active === 'false' ? false : null;
    const sortDir = q.sort_dir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    return { page, perPage, search, isActive, sortDir };
  }

  private buildMeta(page: number, perPage: number, total: number) {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    return {
      page: Math.min(page, totalPages),
      per_page: perPage,
      total,
      total_pages: totalPages,
    };
  }

  private async ensureUniqueCode(
    table: string,
    codeCol: string,
    codeVal: string,
    excludeId?: string
  ) {
    const normalized = codeVal.trim().toUpperCase();
    const res = excludeId
      ? await this.db.query<{ id: string }>(
          `SELECT id FROM ${table} WHERE UPPER(${codeCol}) = $1 AND id <> $2 LIMIT 1`,
          [normalized, excludeId]
        )
      : await this.db.query<{ id: string }>(
          `SELECT id FROM ${table} WHERE UPPER(${codeCol}) = $1 LIMIT 1`,
          [normalized]
        );
    if (res.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_CODE',
        message: `Code "${normalized}" already exists`,
      });
    }
    return normalized;
  }

  // ==================== BRANCHES ====================
  async listBranches(q: OrgListQuery) {
    const { page, perPage, search, isActive, sortDir } = this.normalizePagination(q);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(b.branch_code ILIKE $${values.length} OR b.branch_name ILIKE $${values.length} OR COALESCE(b.city, '') ILIKE $${values.length})`
      );
    }
    if (isActive !== null) {
      values.push(isActive);
      conditions.push(`b.is_active = $${values.length}`);
    }
    if (q.division_id) {
      values.push(q.division_id);
      conditions.push(`b.division_id = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortMap: Record<string, string> = {
      branch_code: 'b.branch_code',
      branch_name: 'b.branch_name',
      division_name: 'dv.division_name',
      city: 'b.city',
      is_active: 'b.is_active',
      created_at: 'b.created_at',
    };
    const orderCol = sortMap[q.sort_by ?? 'branch_code'] ?? 'b.branch_code';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM branches b ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const meta = this.buildMeta(page, perPage, total);
    const offset = (meta.page - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT
         b.id,
         b.branch_code,
         b.branch_name,
         b.address,
         b.city,
         b.province,
         b.division_id,
         dv.division_code,
         dv.division_name,
         b.head_of_branch_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = b.head_of_branch_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = b.head_of_branch_id OR u.id = b.head_of_branch_id LIMIT 1)
         ) AS head_of_branch_name,
         b.is_active,
         b.created_at,
         b.updated_at
       FROM branches b
       LEFT JOIN divisions dv ON dv.id = b.division_id
       ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return { success: true, data: rowsRes.rows, meta };
  }

  private async getBranchRow(id: string) {
    const res = await this.db.query(
      `SELECT
         b.id,
         b.branch_code,
         b.branch_name,
         b.address,
         b.city,
         b.province,
         b.division_id,
         dv.division_code,
         dv.division_name,
         b.head_of_branch_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = b.head_of_branch_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = b.head_of_branch_id OR u.id = b.head_of_branch_id LIMIT 1)
         ) AS head_of_branch_name,
         b.is_active,
         b.created_at,
         b.updated_at
       FROM branches b
       LEFT JOIN divisions dv ON dv.id = b.division_id
       WHERE b.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0];
  }

  async createBranch(dto: UpsertBranchDto, actor?: AuditActor) {
    const code = await this.ensureUniqueCode('branches', 'branch_code', dto.branch_code);
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO branches (id, branch_code, branch_name, address, city, province, division_id, head_of_branch_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
      [
        id,
        code,
        dto.branch_name.trim(),
        dto.address?.trim() || null,
        dto.city?.trim() || null,
        dto.province?.trim() || null,
        dto.division_id || null,
        dto.head_of_branch_id || null,
      ]
    );
    const created = await this.getBranchRow(id);
    await this.audit.record({
      actor,
      action: 'CREATE_BRANCH',
      module: 'organization',
      entity_type: 'branch',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateBranch(id: string, dto: UpsertBranchDto, actor?: AuditActor) {
    const previous = await this.getBranchRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Branch not found' });
    }

    const code = await this.ensureUniqueCode('branches', 'branch_code', dto.branch_code, id);
    await this.db.query(
      `UPDATE branches
       SET branch_code = $1, branch_name = $2, address = $3, city = $4, province = $5, division_id = $6, head_of_branch_id = $7, updated_at = NOW()
       WHERE id = $8`,
      [
        code,
        dto.branch_name.trim(),
        dto.address?.trim() || null,
        dto.city?.trim() || null,
        dto.province?.trim() || null,
        dto.division_id || null,
        dto.head_of_branch_id || null,
        id,
      ]
    );
    const updated = await this.getBranchRow(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_BRANCH',
      module: 'organization',
      entity_type: 'branch',
      entity_id: id,
      previous_value: previous,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  async updateBranchStatus(id: string, isActive: boolean, actor?: AuditActor) {
    const prevRes = await this.db.query(
      'SELECT id, branch_code, branch_name, is_active FROM branches WHERE id = $1 LIMIT 1',
      [id]
    );
    const previous = prevRes.rows[0];
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Branch not found' });
    }
    const res = await this.db.query(
      `UPDATE branches SET is_active = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, branch_code, branch_name, address, city, province, is_active, created_at, updated_at`,
      [isActive, id]
    );
    const updated = res.rows[0];
    await this.audit.record({
      actor,
      action: 'STATUS_BRANCH',
      module: 'organization',
      entity_type: 'branch',
      entity_id: id,
      previous_value: previous,
      new_value: { id: updated.id, branch_code: updated.branch_code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  private async ensureNoEmployeesLinked(
    column: 'branch_id' | 'department_id' | 'division_id' | 'position_id' | 'job_level_id',
    id: string,
    entityName: string
  ) {
    const empRef = await this.db.query<{ id: string }>(
      `SELECT id FROM employees WHERE ${column} = $1 LIMIT 1`,
      [id]
    );
    if (empRef.rows.length > 0) {
      throw new ConflictException({
        code: 'REFERENTIAL_INTEGRITY',
        message: `Cannot delete ${entityName} because it is still assigned to employees`,
      });
    }
  }

  async deleteBranch(id: string, actor?: AuditActor) {
    const prevRes = await this.db.query(
      'SELECT id, branch_code, branch_name, city FROM branches WHERE id = $1 LIMIT 1',
      [id]
    );
    const previous = prevRes.rows[0];
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Branch not found' });
    }
    await this.ensureNoEmployeesLinked('branch_id', id, 'branch');
    await this.db.query('DELETE FROM branches WHERE id = $1', [id]);
    await this.audit.record({
      actor,
      action: 'DELETE_BRANCH',
      module: 'organization',
      entity_type: 'branch',
      entity_id: id,
      previous_value: previous,
      new_value: null,
    });
    return { success: true, data: { message: 'Branch deleted' } };
  }

  // ==================== DEPARTMENTS ====================
  async listDepartments(q: OrgListQuery) {
    const { page, perPage, search, isActive, sortDir } = this.normalizePagination(q);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(d.department_code ILIKE $${values.length} OR d.department_name ILIKE $${values.length})`
      );
    }
    if (isActive !== null) {
      values.push(isActive);
      conditions.push(`d.is_active = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortMap: Record<string, string> = {
      department_code: 'd.department_code',
      department_name: 'd.department_name',
      is_active: 'd.is_active',
      created_at: 'd.created_at',
    };
    const orderCol = sortMap[q.sort_by ?? 'department_code'] ?? 'd.department_code';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM departments d ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const meta = this.buildMeta(page, perPage, total);
    const offset = (meta.page - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT
         d.id,
         d.department_code,
         d.department_name,
         d.description,
         d.head_of_department_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = d.head_of_department_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = d.head_of_department_id OR u.id = d.head_of_department_id LIMIT 1)
         ) AS head_of_department_name,
         d.is_active,
         d.created_at,
         d.updated_at
       FROM departments d
       ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return { success: true, data: rowsRes.rows, meta };
  }

  private async getDepartmentRow(id: string) {
    const res = await this.db.query(
      `SELECT d.id, d.department_code, d.department_name, d.description, d.head_of_department_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = d.head_of_department_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = d.head_of_department_id OR u.id = d.head_of_department_id LIMIT 1)
         ) AS head_of_department_name,
         d.is_active, d.created_at, d.updated_at
       FROM departments d WHERE d.id = $1`,
      [id]
    );
    return res.rows[0];
  }

  async createDepartment(dto: UpsertDepartmentDto, actor?: AuditActor) {
    const code = await this.ensureUniqueCode('departments', 'department_code', dto.department_code);
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO departments (id, department_code, department_name, description, head_of_department_id, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)`,
      [
        id,
        code,
        dto.department_name.trim(),
        dto.description?.trim() || null,
        dto.head_of_department_id || null,
      ]
    );
    const created = await this.getDepartmentRow(id);
    await this.audit.record({
      actor,
      action: 'CREATE_DEPARTMENT',
      module: 'organization',
      entity_type: 'department',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateDepartment(id: string, dto: UpsertDepartmentDto, actor?: AuditActor) {
    const previous = await this.getDepartmentRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Department not found' });
    }
    const code = await this.ensureUniqueCode(
      'departments',
      'department_code',
      dto.department_code,
      id
    );
    await this.db.query(
      `UPDATE departments
       SET department_code = $1, department_name = $2, description = $3, head_of_department_id = $4, updated_at = NOW()
       WHERE id = $5`,
      [
        code,
        dto.department_name.trim(),
        dto.description?.trim() || null,
        dto.head_of_department_id || null,
        id,
      ]
    );
    const updated = await this.getDepartmentRow(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_DEPARTMENT',
      module: 'organization',
      entity_type: 'department',
      entity_id: id,
      previous_value: previous,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  async updateDepartmentStatus(id: string, isActive: boolean, actor?: AuditActor) {
    const previous = await this.getDepartmentRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Department not found' });
    }
    await this.db.query(
      `UPDATE departments SET is_active = $1, updated_at = NOW() WHERE id = $2`,
      [isActive, id]
    );
    const updated = await this.getDepartmentRow(id);
    await this.audit.record({
      actor,
      action: 'STATUS_DEPARTMENT',
      module: 'organization',
      entity_type: 'department',
      entity_id: id,
      previous_value: { id: previous.id, department_code: previous.department_code, is_active: previous.is_active },
      new_value: { id: updated.id, department_code: updated.department_code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  async deleteDepartment(id: string, actor?: AuditActor) {
    const previous = await this.getDepartmentRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Department not found' });
    }
    const divRef = await this.db.query<{ id: string }>(
      'SELECT id FROM divisions WHERE department_id = $1 LIMIT 1',
      [id]
    );
    if (divRef.rows.length > 0) {
      throw new ConflictException({
        code: 'REFERENTIAL_INTEGRITY',
        message: 'Cannot delete department because it has linked divisions',
      });
    }
    await this.ensureNoEmployeesLinked('department_id', id, 'department');
    await this.db.query('DELETE FROM departments WHERE id = $1', [id]);
    await this.audit.record({
      actor,
      action: 'DELETE_DEPARTMENT',
      module: 'organization',
      entity_type: 'department',
      entity_id: id,
      previous_value: previous,
      new_value: null,
    });
    return { success: true, data: { message: 'Department deleted' } };
  }

  // ==================== DIVISIONS ====================
  async listDivisions(q: OrgListQuery) {
    const { page, perPage, search, isActive, sortDir } = this.normalizePagination(q);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(dv.division_code ILIKE $${values.length} OR dv.division_name ILIKE $${values.length} OR d.department_name ILIKE $${values.length})`
      );
    }
    if (isActive !== null) {
      values.push(isActive);
      conditions.push(`dv.is_active = $${values.length}`);
    }
    if (q.department_id) {
      values.push(q.department_id);
      conditions.push(`dv.department_id = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortMap: Record<string, string> = {
      division_code: 'dv.division_code',
      division_name: 'dv.division_name',
      department_name: 'd.department_name',
      is_active: 'dv.is_active',
      created_at: 'dv.created_at',
    };
    const orderCol = sortMap[q.sort_by ?? 'division_code'] ?? 'dv.division_code';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM divisions dv JOIN departments d ON d.id = dv.department_id ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const meta = this.buildMeta(page, perPage, total);
    const offset = (meta.page - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT
         dv.id,
         dv.department_id,
         d.department_code,
         d.department_name,
         dv.division_code,
         dv.division_name,
         dv.description,
         dv.head_of_division_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = dv.head_of_division_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = dv.head_of_division_id OR u.id = dv.head_of_division_id LIMIT 1)
         ) AS head_of_division_name,
         dv.is_active,
         dv.created_at,
         dv.updated_at
       FROM divisions dv
       JOIN departments d ON d.id = dv.department_id
       ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return { success: true, data: rowsRes.rows, meta };
  }

  private async getDivisionRow(id: string) {
    const res = await this.db.query(
      `SELECT dv.id, dv.department_id, d.department_code, d.department_name,
         dv.division_code, dv.division_name, dv.description,
         dv.head_of_division_id,
         COALESCE(
           (SELECT e.full_name FROM employees e WHERE e.id = dv.head_of_division_id LIMIT 1),
           (SELECT u.full_name FROM users u WHERE u.employee_id = dv.head_of_division_id OR u.id = dv.head_of_division_id LIMIT 1)
         ) AS head_of_division_name,
         dv.is_active, dv.created_at, dv.updated_at
       FROM divisions dv JOIN departments d ON d.id = dv.department_id WHERE dv.id = $1`,
      [id]
    );
    return res.rows[0];
  }

  async createDivision(dto: UpsertDivisionDto, actor?: AuditActor) {
    const dept = await this.db.query('SELECT id FROM departments WHERE id = $1 LIMIT 1', [
      dto.department_id,
    ]);
    if (dept.rows.length === 0) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Department not found' });
    }
    const code = await this.ensureUniqueCode('divisions', 'division_code', dto.division_code);
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO divisions (id, department_id, division_code, division_name, description, head_of_division_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
      [
        id,
        dto.department_id,
        code,
        dto.division_name.trim(),
        dto.description?.trim() || null,
        dto.head_of_division_id || null,
      ]
    );
    const created = await this.getDivisionRow(id);
    await this.audit.record({
      actor,
      action: 'CREATE_DIVISION',
      module: 'organization',
      entity_type: 'division',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateDivision(id: string, dto: UpsertDivisionDto, actor?: AuditActor) {
    const previous = await this.getDivisionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Division not found' });
    }
    const code = await this.ensureUniqueCode('divisions', 'division_code', dto.division_code, id);
    await this.db.query(
      `UPDATE divisions
       SET department_id = $1, division_code = $2, division_name = $3, description = $4, head_of_division_id = $5, updated_at = NOW()
       WHERE id = $6`,
      [
        dto.department_id,
        code,
        dto.division_name.trim(),
        dto.description?.trim() || null,
        dto.head_of_division_id || null,
        id,
      ]
    );
    const updated = await this.getDivisionRow(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_DIVISION',
      module: 'organization',
      entity_type: 'division',
      entity_id: id,
      previous_value: previous,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  async updateDivisionStatus(id: string, isActive: boolean, actor?: AuditActor) {
    const previous = await this.getDivisionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Division not found' });
    }
    await this.db.query(
      `UPDATE divisions SET is_active = $1, updated_at = NOW() WHERE id = $2`,
      [isActive, id]
    );
    const updated = await this.getDivisionRow(id);
    await this.audit.record({
      actor,
      action: 'STATUS_DIVISION',
      module: 'organization',
      entity_type: 'division',
      entity_id: id,
      previous_value: { id: previous.id, division_code: previous.division_code, is_active: previous.is_active },
      new_value: { id: updated.id, division_code: updated.division_code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  async deleteDivision(id: string, actor?: AuditActor) {
    const previous = await this.getDivisionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Division not found' });
    }
    const branchRef = await this.db.query<{ id: string }>(
      'SELECT id FROM branches WHERE division_id = $1 LIMIT 1',
      [id]
    );
    if (branchRef.rows.length > 0) {
      throw new ConflictException({
        code: 'REFERENTIAL_INTEGRITY',
        message: 'Cannot delete division because it has linked branches',
      });
    }
    await this.ensureNoEmployeesLinked('division_id', id, 'division');
    await this.db.query('DELETE FROM divisions WHERE id = $1', [id]);
    await this.audit.record({
      actor,
      action: 'DELETE_DIVISION',
      module: 'organization',
      entity_type: 'division',
      entity_id: id,
      previous_value: previous,
      new_value: null,
    });
    return { success: true, data: { message: 'Division deleted' } };
  }

  // ==================== JOB LEVELS ====================
  async listJobLevels(q: OrgListQuery) {
    const { page, perPage, search, isActive, sortDir } = this.normalizePagination(q);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(level_code ILIKE $${values.length} OR level_name ILIKE $${values.length})`
      );
    }
    if (isActive !== null) {
      values.push(isActive);
      conditions.push(`is_active = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortMap: Record<string, string> = {
      level_code: 'level_code',
      level_name: 'level_name',
      sort_order: 'sort_order',
      is_active: 'is_active',
      created_at: 'created_at',
    };
    const orderCol = sortMap[q.sort_by ?? 'sort_order'] ?? 'sort_order';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM job_levels ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const meta = this.buildMeta(page, perPage, total);
    const offset = (meta.page - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT id, level_code, level_name, description, sort_order, is_active, created_at, updated_at
       FROM job_levels ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return { success: true, data: rowsRes.rows, meta };
  }

  async createJobLevel(dto: UpsertJobLevelDto, actor?: AuditActor) {
    const code = await this.ensureUniqueCode('job_levels', 'level_code', dto.level_code);
    const id = randomUUID();
    const res = await this.db.query(
      `INSERT INTO job_levels (id, level_code, level_name, description, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, level_code, level_name, description, sort_order, is_active, created_at, updated_at`,
      [id, code, dto.level_name.trim(), dto.description?.trim() || null, dto.sort_order]
    );
    const created = res.rows[0];
    await this.audit.record({
      actor,
      action: 'CREATE_JOB_LEVEL',
      module: 'organization',
      entity_type: 'job_level',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateJobLevel(id: string, dto: UpsertJobLevelDto, actor?: AuditActor) {
    const prevRes = await this.db.query(
      'SELECT id, level_code, level_name, description, sort_order, is_active FROM job_levels WHERE id = $1 LIMIT 1',
      [id]
    );
    const previous = prevRes.rows[0];
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Job level not found' });
    }
    const code = await this.ensureUniqueCode('job_levels', 'level_code', dto.level_code, id);
    const res = await this.db.query(
      `UPDATE job_levels
       SET level_code = $1, level_name = $2, description = $3, sort_order = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING id, level_code, level_name, description, sort_order, is_active, created_at, updated_at`,
      [code, dto.level_name.trim(), dto.description?.trim() || null, dto.sort_order, id]
    );
    const updated = res.rows[0];
    await this.audit.record({
      actor,
      action: 'UPDATE_JOB_LEVEL',
      module: 'organization',
      entity_type: 'job_level',
      entity_id: id,
      previous_value: previous,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  async updateJobLevelStatus(id: string, isActive: boolean, actor?: AuditActor) {
    const prevRes = await this.db.query(
      'SELECT id, level_code, level_name, is_active FROM job_levels WHERE id = $1 LIMIT 1',
      [id]
    );
    const previous = prevRes.rows[0];
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Job level not found' });
    }
    const res = await this.db.query(
      `UPDATE job_levels SET is_active = $1, updated_at = NOW() WHERE id = $2
       RETURNING id, level_code, level_name, description, sort_order, is_active, created_at, updated_at`,
      [isActive, id]
    );
    const updated = res.rows[0];
    await this.audit.record({
      actor,
      action: 'STATUS_JOB_LEVEL',
      module: 'organization',
      entity_type: 'job_level',
      entity_id: id,
      previous_value: previous,
      new_value: { id: updated.id, level_code: updated.level_code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  async deleteJobLevel(id: string, actor?: AuditActor) {
    const prevRes = await this.db.query(
      'SELECT id, level_code, level_name, sort_order FROM job_levels WHERE id = $1 LIMIT 1',
      [id]
    );
    const previous = prevRes.rows[0];
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Job level not found' });
    }
    const posRef = await this.db.query<{ id: string }>(
      'SELECT id FROM positions WHERE job_level_id = $1 LIMIT 1',
      [id]
    );
    if (posRef.rows.length > 0) {
      throw new ConflictException({
        code: 'REFERENTIAL_INTEGRITY',
        message: 'Cannot delete job level because it is referenced by positions',
      });
    }
    await this.ensureNoEmployeesLinked('job_level_id', id, 'job level');
    await this.db.query('DELETE FROM job_levels WHERE id = $1', [id]);
    await this.audit.record({
      actor,
      action: 'DELETE_JOB_LEVEL',
      module: 'organization',
      entity_type: 'job_level',
      entity_id: id,
      previous_value: previous,
      new_value: null,
    });
    return { success: true, data: { message: 'Job level deleted' } };
  }

  // ==================== POSITIONS ====================
  async listPositions(q: OrgListQuery) {
    const { page, perPage, search, isActive, sortDir } = this.normalizePagination(q);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(p.position_code ILIKE $${values.length} OR p.position_name ILIKE $${values.length} OR jl.level_name ILIKE $${values.length})`
      );
    }
    if (isActive !== null) {
      values.push(isActive);
      conditions.push(`p.is_active = $${values.length}`);
    }
    if (q.job_level_id) {
      values.push(q.job_level_id);
      conditions.push(`p.job_level_id = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortMap: Record<string, string> = {
      position_code: 'p.position_code',
      position_name: 'p.position_name',
      level_name: 'jl.level_name',
      is_active: 'p.is_active',
      created_at: 'p.created_at',
    };
    const orderCol = sortMap[q.sort_by ?? 'position_code'] ?? 'p.position_code';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM positions p JOIN job_levels jl ON jl.id = p.job_level_id ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const meta = this.buildMeta(page, perPage, total);
    const offset = (meta.page - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT
         p.id,
         p.position_code,
         p.position_name,
         p.job_level_id,
         jl.level_code,
         jl.level_name,
         p.description,
         p.is_active,
         p.created_at,
         p.updated_at
       FROM positions p
       JOIN job_levels jl ON jl.id = p.job_level_id
       ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return { success: true, data: rowsRes.rows, meta };
  }

  private async getPositionRow(id: string) {
    const res = await this.db.query(
      `SELECT p.id, p.position_code, p.position_name, p.job_level_id, jl.level_code, jl.level_name,
         p.description, p.is_active, p.created_at, p.updated_at
       FROM positions p JOIN job_levels jl ON jl.id = p.job_level_id WHERE p.id = $1`,
      [id]
    );
    return res.rows[0];
  }

  async createPosition(dto: UpsertPositionDto, actor?: AuditActor) {
    const jl = await this.db.query('SELECT id FROM job_levels WHERE id = $1 LIMIT 1', [
      dto.job_level_id,
    ]);
    if (jl.rows.length === 0) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Job level not found' });
    }
    const code = await this.ensureUniqueCode('positions', 'position_code', dto.position_code);
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO positions (id, position_code, position_name, job_level_id, description, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)`,
      [id, code, dto.position_name.trim(), dto.job_level_id, dto.description?.trim() || null]
    );
    const created = await this.getPositionRow(id);
    await this.audit.record({
      actor,
      action: 'CREATE_POSITION',
      module: 'organization',
      entity_type: 'position',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updatePosition(id: string, dto: UpsertPositionDto, actor?: AuditActor) {
    const previous = await this.getPositionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Position not found' });
    }
    const code = await this.ensureUniqueCode('positions', 'position_code', dto.position_code, id);
    await this.db.query(
      `UPDATE positions
       SET position_code = $1, position_name = $2, job_level_id = $3, description = $4, updated_at = NOW()
       WHERE id = $5`,
      [code, dto.position_name.trim(), dto.job_level_id, dto.description?.trim() || null, id]
    );
    const updated = await this.getPositionRow(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_POSITION',
      module: 'organization',
      entity_type: 'position',
      entity_id: id,
      previous_value: previous,
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  async updatePositionStatus(id: string, isActive: boolean, actor?: AuditActor) {
    const previous = await this.getPositionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Position not found' });
    }
    await this.db.query(
      `UPDATE positions SET is_active = $1, updated_at = NOW() WHERE id = $2`,
      [isActive, id]
    );
    const updated = await this.getPositionRow(id);
    await this.audit.record({
      actor,
      action: 'STATUS_POSITION',
      module: 'organization',
      entity_type: 'position',
      entity_id: id,
      previous_value: { id: previous.id, position_code: previous.position_code, is_active: previous.is_active },
      new_value: { id: updated.id, position_code: updated.position_code, is_active: updated.is_active },
    });
    return { success: true, data: updated };
  }

  async deletePosition(id: string, actor?: AuditActor) {
    const previous = await this.getPositionRow(id);
    if (!previous) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Position not found' });
    }
    await this.ensureNoEmployeesLinked('position_id', id, 'position');
    await this.db.query('DELETE FROM positions WHERE id = $1', [id]);
    await this.audit.record({
      actor,
      action: 'DELETE_POSITION',
      module: 'organization',
      entity_type: 'position',
      entity_id: id,
      previous_value: previous,
      new_value: null,
    });
    return { success: true, data: { message: 'Position deleted' } };
  }
}
