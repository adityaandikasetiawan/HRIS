import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type AuditActor, AuditService } from '../audit/audit.service';
import type { AuthenticatedUser, DataScope } from '../auth/auth.types';
import { rowsToExcelBuffer } from '../common/excel.util';
import { DatabaseService } from '../database/database.service';
import type {
  AssignAssetDto,
  CreateAssetDto,
  ReturnAssetDto,
  UpdateAssetDto,
} from './dto/asset.dto';

export interface AssetListQuery {
  search?: string;
  status?: string;
  category?: string;
  page?: string;
  per_page?: string;
  sort_by?: string;
  sort_dir?: string;
}

interface AssetRow {
  id: string;
  asset_code: string;
  asset_name: string;
  category: string;
  serial_number: string | null;
  brand_model: string | null;
  purchase_date: Date | string | null;
  purchase_value: string | number;
  condition: string;
  status: string;
  assigned_to_id: string | null;
  assigned_to_number: string | null;
  assigned_to_name: string | null;
  assigned_department_name: string | null;
  assigned_date: Date | string | null;
  notes: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const SORT_COLUMNS: Record<string, string> = {
  asset_code: 'a.asset_code',
  asset_name: 'a.asset_name',
  category: 'a.category',
  purchase_value: 'a.purchase_value',
  condition: 'a.condition',
  status: 'a.status',
  assigned_date: 'a.assigned_date',
  created_at: 'a.created_at',
};

@Injectable()
export class AssetsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService
  ) {}

  private toDateStr(val: Date | string | null | undefined): string | null {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return String(val).slice(0, 10);
  }

  private toIso(val: Date | string): string {
    return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
  }

  private getScope(user: AuthenticatedUser | undefined): DataScope {
    const perm = user?.permissions.find((p) => p.code === 'asset.read');
    return perm?.data_scope ?? 'ALL';
  }

  private buildWhereClause(
    query: AssetListQuery,
    user: AuthenticatedUser | undefined,
    scope: DataScope
  ): { whereClause: string; values: unknown[] } {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(`a.assigned_to_id = $${values.length}`);
      } else {
        conditions.push('1 = 0');
      }
    } else if (scope === 'DEPARTMENT') {
      if (user?.department_id) {
        values.push(user.department_id);
        conditions.push(`(e.department_id = $${values.length} OR a.assigned_to_id IS NULL)`);
      } else {
        conditions.push('a.assigned_to_id IS NULL');
      }
    }

    if (query.search?.trim()) {
      values.push(`%${query.search.trim()}%`);
      conditions.push(
        `(a.asset_code ILIKE $${values.length} OR a.asset_name ILIKE $${values.length} OR COALESCE(a.serial_number, '') ILIKE $${values.length} OR COALESCE(a.brand_model, '') ILIKE $${values.length} OR COALESCE(e.full_name, '') ILIKE $${values.length})`
      );
    }

    if (query.status?.trim()) {
      values.push(query.status.trim().toUpperCase());
      conditions.push(`a.status = $${values.length}`);
    }

    if (query.category?.trim()) {
      values.push(query.category.trim().toUpperCase());
      conditions.push(`a.category = $${values.length}`);
    }

    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      values,
    };
  }

  private mapRow(row: AssetRow) {
    return {
      id: row.id,
      asset_code: row.asset_code,
      asset_name: row.asset_name,
      category: row.category,
      serial_number: row.serial_number,
      brand_model: row.brand_model,
      purchase_date: this.toDateStr(row.purchase_date),
      purchase_value: Number(row.purchase_value ?? 0),
      condition: row.condition,
      status: row.status,
      assigned_to_id: row.assigned_to_id,
      assigned_to_number: row.assigned_to_number,
      assigned_to_name: row.assigned_to_name,
      assigned_department_name: row.assigned_department_name,
      assigned_date: this.toDateStr(row.assigned_date),
      notes: row.notes,
      created_at: this.toIso(row.created_at),
      updated_at: this.toIso(row.updated_at),
    };
  }

  private async getByIdOrThrow(id: string) {
    const res = await this.db.query<AssetRow>(
      `SELECT
         a.*,
         e.employee_number AS assigned_to_number,
         e.full_name AS assigned_to_name,
         d.department_name AS assigned_department_name
       FROM assets a
       LEFT JOIN employees e ON e.id = a.assigned_to_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE a.id = $1`,
      [id]
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: 'Asset not found' });
    }
    return this.mapRow(row);
  }

  private async recordHistory(params: {
    asset_id: string;
    event_type: 'REGISTERED' | 'UPDATED' | 'ASSIGNED' | 'RETURNED';
    event_date?: string | null;
    employee_id?: string | null;
    condition?: string | null;
    status?: string | null;
    notes?: string | null;
    changed_by?: string | null;
  }) {
    await this.db.query(
      `INSERT INTO asset_history (
         asset_id, event_type, event_date, employee_id, condition, status, notes, changed_by
       ) VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4, $5, $6, $7, $8)`,
      [
        params.asset_id,
        params.event_type,
        params.event_date?.trim() || null,
        params.employee_id ?? null,
        params.condition ?? null,
        params.status ?? null,
        params.notes?.trim() || null,
        params.changed_by ?? null,
      ]
    );
  }

  async getAssetHistory(id: string, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user);
    const asset = await this.getByIdOrThrow(id);

    if (scope === 'OWN' && asset.assigned_to_id !== user?.employee_id) {
      throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: 'Asset not found' });
    }
    if (scope === 'DEPARTMENT' && asset.assigned_to_id) {
      const empDeptRes = await this.db.query<{ department_id: string }>(
        `SELECT department_id FROM employees WHERE id = $1`,
        [asset.assigned_to_id]
      );
      if (empDeptRes.rows[0]?.department_id !== user?.department_id) {
        throw new NotFoundException({ code: 'ASSET_NOT_FOUND', message: 'Asset not found' });
      }
    }

    const res = await this.db.query<{
      id: string;
      asset_id: string;
      event_type: string;
      event_date: Date | string;
      employee_id: string | null;
      employee_number: string | null;
      employee_name: string | null;
      condition: string | null;
      status: string | null;
      notes: string | null;
      changed_by: string | null;
      changed_by_name: string | null;
      created_at: Date | string;
    }>(
      `SELECT
         h.id,
         h.asset_id,
         h.event_type,
         h.event_date,
         h.employee_id,
         e.employee_number,
         e.full_name AS employee_name,
         h.condition,
         h.status,
         h.notes,
         h.changed_by,
         u.full_name AS changed_by_name,
         h.created_at
       FROM asset_history h
       LEFT JOIN employees e ON e.id = h.employee_id
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.asset_id = $1
       ORDER BY h.created_at DESC`,
      [id]
    );

    return {
      success: true,
      data: {
        asset,
        history: res.rows.map((r) => ({
          id: r.id,
          asset_id: r.asset_id,
          event_type: r.event_type,
          event_date: this.toDateStr(r.event_date) ?? '',
          employee_id: r.employee_id,
          employee_number: r.employee_number,
          employee_name: r.employee_name,
          condition: r.condition,
          status: r.status,
          notes: r.notes,
          changed_by: r.changed_by,
          changed_by_name: r.changed_by_name,
          created_at: this.toIso(r.created_at),
        })),
      },
    };
  }

  async listAssets(query: AssetListQuery, user: AuthenticatedUser | undefined) {
    const scope = this.getScope(user);
    const page = Math.max(1, Number(query.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(query.per_page) || 10));
    const offset = (page - 1) * perPage;

    const sortCol = SORT_COLUMNS[query.sort_by ?? 'asset_code'] ?? 'a.asset_code';
    const sortDir = query.sort_dir?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';

    const { whereClause, values } = this.buildWhereClause(query, user, scope);

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM assets a
       LEFT JOIN employees e ON e.id = a.assigned_to_id
       ${whereClause}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const dataRes = await this.db.query<AssetRow>(
      `SELECT
         a.*,
         e.employee_number AS assigned_to_number,
         e.full_name AS assigned_to_name,
         d.department_name AS assigned_department_name
       FROM assets a
       LEFT JOIN employees e ON e.id = a.assigned_to_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY ${sortCol} ${sortDir}, a.created_at DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return {
      success: true,
      data: dataRes.rows.map((r) => this.mapRow(r)),
      meta: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async exportAssetsExcel(
    query: AssetListQuery,
    user: AuthenticatedUser | undefined,
    actor: AuditActor
  ): Promise<Buffer> {
    const scope = this.getScope(user);
    const { whereClause, values } = this.buildWhereClause(query, user, scope);

    const dataRes = await this.db.query<AssetRow>(
      `SELECT
         a.*,
         e.employee_number AS assigned_to_number,
         e.full_name AS assigned_to_name,
         d.department_name AS assigned_department_name
       FROM assets a
       LEFT JOIN employees e ON e.id = a.assigned_to_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY a.asset_code ASC`,
      values
    );

    const headers = [
      'Asset Code',
      'Asset Name',
      'Category',
      'Brand / Model',
      'Serial Number',
      'Purchase Date',
      'Purchase Value',
      'Condition',
      'Status',
      'Assigned To',
      'Employee Number',
      'Department',
      'Assigned Date',
      'Notes',
    ];

    const rows = dataRes.rows.map((r) => [
      r.asset_code,
      r.asset_name,
      r.category,
      r.brand_model ?? '',
      r.serial_number ?? '',
      this.toDateStr(r.purchase_date) ?? '',
      Number(r.purchase_value ?? 0),
      r.condition,
      r.status,
      r.assigned_to_name ?? '',
      r.assigned_to_number ?? '',
      r.assigned_department_name ?? '',
      this.toDateStr(r.assigned_date) ?? '',
      r.notes ?? '',
    ]);

    await this.auditService.record({
      actor,
      module: 'asset',
      action: 'EXPORT_ASSETS',
      entity_type: 'asset',
      entity_id: null,
      new_value: {
        exported_rows: dataRes.rows.length,
        scope,
        format: 'xlsx',
        filters: {
          search: query.search || null,
          status: query.status || null,
          category: query.category || null,
        },
      },
    });

    return rowsToExcelBuffer('Assets', headers, rows);
  }

  async createAsset(dto: CreateAssetDto, actor: AuditActor) {
    const code = dto.asset_code.trim().toUpperCase();
    const dup = await this.db.query(`SELECT id FROM assets WHERE UPPER(asset_code) = $1`, [code]);
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_ASSET_CODE',
        message: `Asset code ${code} already exists`,
      });
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO assets (
         asset_code, asset_name, category, serial_number, brand_model,
         purchase_date, purchase_value, condition, status, notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'AVAILABLE', $9)
       RETURNING id`,
      [
        code,
        dto.asset_name.trim(),
        dto.category,
        dto.serial_number?.trim() || null,
        dto.brand_model?.trim() || null,
        dto.purchase_date?.trim() || null,
        dto.purchase_value ?? 0,
        dto.condition,
        dto.notes?.trim() || null,
      ]
    );
    const id = res.rows[0]!.id;

    await this.recordHistory({
      asset_id: id,
      event_type: 'REGISTERED',
      event_date: dto.purchase_date,
      condition: dto.condition,
      status: 'AVAILABLE',
      notes: dto.notes ?? 'Asset registered in inventory',
      changed_by: actor.userId,
    });

    await this.auditService.record({
      actor,
      module: 'asset',
      action: 'CREATE_ASSET',
      entity_type: 'asset',
      entity_id: id,
      new_value: {
        asset_code: code,
        asset_name: dto.asset_name.trim(),
        category: dto.category,
        purchase_value: dto.purchase_value ?? 0,
      },
    });

    return { success: true, data: await this.getByIdOrThrow(id) };
  }

  async updateAsset(id: string, dto: UpdateAssetDto, actor: AuditActor) {
    const existing = await this.getByIdOrThrow(id);

    const clearAssignment = dto.status !== 'ASSIGNED';
    await this.db.query(
      `UPDATE assets
       SET asset_name = $1,
           category = $2,
           serial_number = $3,
           brand_model = $4,
           purchase_value = $5,
           condition = $6,
           status = $7,
           notes = $8,
           assigned_to_id = CASE WHEN $9 THEN NULL ELSE assigned_to_id END,
           assigned_date = CASE WHEN $9 THEN NULL ELSE assigned_date END,
           updated_at = NOW()
       WHERE id = $10`,
      [
        dto.asset_name.trim(),
        dto.category,
        dto.serial_number?.trim() || null,
        dto.brand_model?.trim() || null,
        dto.purchase_value ?? 0,
        dto.condition,
        dto.status,
        dto.notes?.trim() || null,
        clearAssignment,
        id,
      ]
    );

    await this.recordHistory({
      asset_id: id,
      event_type: 'UPDATED',
      employee_id: clearAssignment ? null : existing.assigned_to_id,
      condition: dto.condition,
      status: dto.status,
      notes: dto.notes ?? 'Asset details updated',
      changed_by: actor.userId,
    });

    await this.auditService.record({
      actor,
      module: 'asset',
      action: 'UPDATE_ASSET',
      entity_type: 'asset',
      entity_id: id,
      previous_value: {
        asset_name: existing.asset_name,
        category: existing.category,
        condition: existing.condition,
        status: existing.status,
      },
      new_value: {
        asset_name: dto.asset_name.trim(),
        category: dto.category,
        condition: dto.condition,
        status: dto.status,
      },
    });

    return { success: true, data: await this.getByIdOrThrow(id) };
  }

  async assignAsset(id: string, dto: AssignAssetDto, actor: AuditActor) {
    const existing = await this.getByIdOrThrow(id);
    if (existing.status === 'RETIRED') {
      throw new BadRequestException({
        code: 'ASSET_RETIRED',
        message: 'Retired assets cannot be assigned',
      });
    }

    const empRes = await this.db.query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM employees WHERE id = $1 AND is_active = TRUE`,
      [dto.employee_id]
    );
    const emp = empRes.rows[0];
    if (!emp) {
      throw new NotFoundException({
        code: 'EMPLOYEE_NOT_FOUND',
        message: 'Active employee not found',
      });
    }

    const assignedDate = dto.assigned_date?.trim() || new Date().toISOString().slice(0, 10);
    await this.db.query(
      `UPDATE assets
       SET assigned_to_id = $1,
           assigned_date = $2,
           status = 'ASSIGNED',
           notes = COALESCE($3, notes),
           updated_at = NOW()
       WHERE id = $4`,
      [dto.employee_id, assignedDate, dto.notes?.trim() || null, id]
    );

    await this.recordHistory({
      asset_id: id,
      event_type: 'ASSIGNED',
      event_date: assignedDate,
      employee_id: dto.employee_id,
      condition: existing.condition,
      status: 'ASSIGNED',
      notes: dto.notes ?? `Assigned to ${emp.full_name}`,
      changed_by: actor.userId,
    });

    await this.auditService.record({
      actor,
      module: 'asset',
      action: 'ASSIGN_ASSET',
      entity_type: 'asset',
      entity_id: id,
      previous_value: {
        status: existing.status,
        assigned_to_id: existing.assigned_to_id,
      },
      new_value: {
        status: 'ASSIGNED',
        assigned_to_id: dto.employee_id,
        assigned_to_name: emp.full_name,
        assigned_date: assignedDate,
      },
    });

    return { success: true, data: await this.getByIdOrThrow(id) };
  }

  async returnAsset(id: string, dto: ReturnAssetDto, actor: AuditActor) {
    const existing = await this.getByIdOrThrow(id);

    await this.db.query(
      `UPDATE assets
       SET assigned_to_id = NULL,
           assigned_date = NULL,
           status = 'AVAILABLE',
           condition = $1,
           notes = COALESCE($2, notes),
           updated_at = NOW()
       WHERE id = $3`,
      [dto.condition, dto.notes?.trim() || null, id]
    );

    await this.recordHistory({
      asset_id: id,
      event_type: 'RETURNED',
      employee_id: existing.assigned_to_id,
      condition: dto.condition,
      status: 'AVAILABLE',
      notes: dto.notes ?? 'Returned to inventory',
      changed_by: actor.userId,
    });

    await this.auditService.record({
      actor,
      module: 'asset',
      action: 'RETURN_ASSET',
      entity_type: 'asset',
      entity_id: id,
      previous_value: {
        status: existing.status,
        condition: existing.condition,
        assigned_to_id: existing.assigned_to_id,
      },
      new_value: {
        status: 'AVAILABLE',
        condition: dto.condition,
        assigned_to_id: null,
      },
    });

    return { success: true, data: await this.getByIdOrThrow(id) };
  }
}
