import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import type { RoleSummary } from '../auth/auth.types';
import { decryptEmail, encryptEmail, hashEmail } from '../common/crypto.util';
import { hashPassword } from '../common/password.util';
import { DatabaseService } from '../database/database.service';
import type {
  AssignRolePermissionsDto,
  CreateRoleDto,
  CreateUserDto,
  UpdateRoleDto,
  UpdateUserDto,
} from './dto/user.dto';

export interface UserListItem {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  roles: RoleSummary[];
  employee_id: string | null;
  employee_number: string | null;
}

export interface RoleDetailItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_active: boolean;
  user_count: number;
  permission_count: number;
  created_at: string;
  updated_at: string;
  permissions: Array<{
    id: string;
    permission_id: string;
    module: string;
    action: string;
    code: string;
    description: string | null;
    data_scope: string;
  }>;
}

interface UserDbRow {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  employee_id: string | null;
  created_at: Date | string;
  updated_at: Date | string;
  last_login_at: Date | string | null;
}

interface UserRoleJoinRow {
  user_id: string;
  id: string;
  code: string;
  name: string;
}

interface RolePermJoinRow {
  role_id: string;
  id: string;
  module: string;
  action: string;
  code: string;
  description: string | null;
  data_scope: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService
  ) {}

  private toIso(val: Date | string | null): string | null {
    if (!val) return null;
    return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
  }

  private async hydrateUsers(rows: UserDbRow[]): Promise<UserListItem[]> {
    if (rows.length === 0) return [];
    const userIds = rows.map((r) => r.id);

    const rolesRes = await this.db.query<UserRoleJoinRow>(
      `SELECT ur.user_id, r.id, r.code, r.name
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ANY($1::uuid[])
       ORDER BY r.name ASC`,
      [userIds]
    );

    const rolesByUser = new Map<string, RoleSummary[]>();
    for (const rr of rolesRes.rows) {
      const list = rolesByUser.get(rr.user_id) ?? [];
      list.push({ id: rr.id, code: rr.code, name: rr.name });
      rolesByUser.set(rr.user_id, list);
    }

    const empIds = rows.map((r) => r.employee_id).filter((id): id is string => Boolean(id));
    const empById = new Map<string, { id: string; employee_number: string }>();
    const empByUserId = new Map<string, { id: string; employee_number: string }>();
    const empRes = await this.db.query<{
      id: string;
      user_id: string | null;
      employee_number: string;
    }>(
      `SELECT id, user_id, employee_number
       FROM employees
       WHERE user_id = ANY($1::uuid[]) OR id = ANY($2::uuid[])`,
      [userIds, empIds]
    );
    for (const er of empRes.rows) {
      empById.set(er.id, { id: er.id, employee_number: er.employee_number });
      if (er.user_id) {
        empByUserId.set(er.user_id, { id: er.id, employee_number: er.employee_number });
      }
    }

    return rows.map((u) => {
      const linked = (u.employee_id ? empById.get(u.employee_id) : undefined) ?? empByUserId.get(u.id);
      return {
        id: u.id,
        email: decryptEmail(u.email),
        full_name: u.full_name,
        is_active: u.is_active,
        last_login_at: this.toIso(u.last_login_at),
        created_at: this.toIso(u.created_at) ?? new Date().toISOString(),
        updated_at: this.toIso(u.updated_at) ?? new Date().toISOString(),
        roles: rolesByUser.get(u.id) ?? [],
        employee_id: linked?.id ?? u.employee_id,
        employee_number: linked?.employee_number ?? null,
      };
    });
  }

  async listUsers(params: {
    page?: number;
    per_page?: number;
    search?: string;
    sort_by?: string;
    sort_dir?: string;
    is_active?: string;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(params.per_page) || 10));
    const search = (params.search ?? '').trim();
    const isActiveParam =
      params.is_active === 'true' ? true : params.is_active === 'false' ? false : null;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      conditions.push(
        `(u.full_name ILIKE $${values.length} OR u.email ILIKE $${values.length})`
      );
    }

    if (isActiveParam !== null) {
      values.push(isActiveParam);
      conditions.push(`u.is_active = $${values.length}`);
    }

    const sortColumnMap: Record<string, string> = {
      full_name: 'u.full_name',
      email: 'u.email',
      is_active: 'u.is_active',
      created_at: 'u.created_at',
    };
    const orderCol = sortColumnMap[params.sort_by ?? 'created_at'] ?? 'u.created_at';
    const orderDir = params.sort_dir?.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    if (search) {
      const qLower = search.toLowerCase();
      const rowsRes = await this.db.query<UserDbRow>(
        `SELECT
           u.id, u.email, u.full_name, u.is_active, u.employee_id, u.created_at, u.updated_at,
           (SELECT MAX(s.created_at) FROM user_sessions s WHERE s.user_id = u.id) AS last_login_at
         FROM users u
         ${isActiveParam !== null ? 'WHERE u.is_active = $1' : ''}
         ORDER BY ${orderCol} ${orderDir}`,
        isActiveParam !== null ? [isActiveParam] : []
      );
      const hydrated = await this.hydrateUsers(rowsRes.rows);
      const filtered = hydrated.filter(
        (u) =>
          u.full_name.toLowerCase().includes(qLower) || u.email.toLowerCase().includes(qLower)
      );
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      const safePage = Math.min(page, totalPages);
      const offset = (safePage - 1) * perPage;
      return {
        success: true,
        data: filtered.slice(offset, offset + perPage),
        meta: { page: safePage, per_page: perPage, total, total_pages: totalPages },
      };
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM users u ${whereClause}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * perPage;

    const dataValues = [...values, perPage, offset];
    const rowsRes = await this.db.query<UserDbRow>(
      `SELECT
         u.id,
         u.email,
         u.full_name,
         u.is_active,
         u.employee_id,
         u.created_at,
         u.updated_at,
         (
           SELECT MAX(s.created_at)
           FROM user_sessions s
           WHERE s.user_id = u.id
         ) AS last_login_at
       FROM users u
       ${whereClause}
       ORDER BY ${orderCol} ${orderDir}
       LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
      dataValues
    );

    const data = await this.hydrateUsers(rowsRes.rows);

    return {
      success: true,
      data,
      meta: {
        page: safePage,
        per_page: perPage,
        total,
        total_pages: totalPages,
      },
    };
  }

  async getUserById(id: string): Promise<UserListItem> {
    const res = await this.db.query<UserDbRow>(
      `SELECT
         u.id,
         u.email,
         u.full_name,
         u.is_active,
         u.employee_id,
         u.created_at,
         u.updated_at,
         (
           SELECT MAX(s.created_at)
           FROM user_sessions s
           WHERE s.user_id = u.id
         ) AS last_login_at
       FROM users u
       WHERE u.id = $1
       LIMIT 1`,
      [id]
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
    const hydrated = await this.hydrateUsers([row]);
    return hydrated[0];
  }

  async createUser(dto: CreateUserDto, actor?: AuditActor): Promise<UserListItem> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const emailHash = hashEmail(normalizedEmail);
    const encryptedEmail = encryptEmail(normalizedEmail);

    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE email_hash = $1 OR LOWER(email) = $2 LIMIT 1',
      [emailHash, normalizedEmail]
    );
    if (existing.rows.length > 0) {
      throw new ConflictException({
        code: 'EMAIL_EXISTS',
        message: 'A user with this email already exists',
      });
    }

    const userId = randomUUID();
    const passwordHash = hashPassword(dto.password);
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO users (id, email, email_hash, full_name, password_hash, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)`,
        [userId, encryptedEmail, emailHash, dto.full_name.trim(), passwordHash]
      );

      for (const roleId of dto.role_ids) {
        await client.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [userId, roleId]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const created = await this.getUserById(userId);
    await this.audit.record({
      actor,
      action: 'CREATE_USER',
      module: 'users',
      entity_type: 'user',
      entity_id: userId,
      previous_value: null,
      new_value: {
        email: created.email,
        full_name: created.full_name,
        is_active: created.is_active,
        roles: created.roles.map((r) => r.name),
      },
    });
    return created;
  }

  async updateUser(id: string, dto: UpdateUserDto, actor?: AuditActor): Promise<UserListItem> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const emailHash = hashEmail(normalizedEmail);
    const encryptedEmail = encryptEmail(normalizedEmail);
    const previous = await this.getUserById(id);

    const dup = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE (email_hash = $1 OR LOWER(email) = $2) AND id <> $3 LIMIT 1',
      [emailHash, normalizedEmail, id]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'EMAIL_EXISTS',
        message: 'A user with this email already exists',
      });
    }

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE users
         SET email = $1, email_hash = $2, full_name = $3, updated_at = NOW()
         WHERE id = $4`,
        [encryptedEmail, emailHash, dto.full_name.trim(), id]
      );

      await client.query('DELETE FROM user_roles WHERE user_id = $1', [id]);
      for (const roleId of dto.role_ids) {
        await client.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [id, roleId]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const updated = await this.getUserById(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_USER',
      module: 'users',
      entity_type: 'user',
      entity_id: id,
      previous_value: {
        email: previous.email,
        full_name: previous.full_name,
        roles: previous.roles.map((r) => r.name),
      },
      new_value: {
        email: updated.email,
        full_name: updated.full_name,
        roles: updated.roles.map((r) => r.name),
      },
    });
    return updated;
  }

  async updateStatus(
    id: string,
    isActive: boolean,
    actorUserId: string,
    actor?: AuditActor
  ): Promise<UserListItem> {
    if (!isActive && id === actorUserId) {
      throw new BadRequestException({
        code: 'CANNOT_DEACTIVATE_SELF',
        message: 'You cannot deactivate your own active account',
      });
    }

    const previous = await this.getUserById(id);
    await this.db.query(
      'UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2',
      [isActive, id]
    );

    if (!isActive) {
      await this.db.query(
        'UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
        [id]
      );
    }

    const updated = await this.getUserById(id);
    await this.audit.record({
      actor,
      action: 'STATUS_USER',
      module: 'users',
      entity_type: 'user',
      entity_id: id,
      previous_value: { email: previous.email, is_active: previous.is_active },
      new_value: { email: updated.email, is_active: updated.is_active },
    });
    return updated;
  }

  // ==================== ROLES & PERMISSIONS ====================
  async listRoles(params?: { isActiveOnly?: boolean; search?: string }): Promise<RoleDetailItem[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params?.isActiveOnly) {
      conditions.push('r.is_active = TRUE');
    }
    if (params?.search?.trim()) {
      values.push(`%${params.search.trim()}%`);
      conditions.push(
        `(r.name ILIKE $${values.length} OR r.code ILIKE $${values.length} OR COALESCE(r.description, '') ILIKE $${values.length})`
      );
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const rolesRes = await this.db.query<{
      id: string;
      code: string;
      name: string;
      description: string | null;
      is_system: boolean;
      is_active: boolean;
      created_at: Date | string;
      updated_at: Date | string;
      user_count: string;
      permission_count: string;
    }>(
      `SELECT
         r.id,
         r.code,
         r.name,
         r.description,
         r.is_system,
         r.is_active,
         r.created_at,
         r.updated_at,
         (SELECT COUNT(*)::text FROM user_roles ur WHERE ur.role_id = r.id) AS user_count,
         (SELECT COUNT(*)::text FROM role_permissions rp WHERE rp.role_id = r.id) AS permission_count
       FROM roles r
       ${whereClause}
       ORDER BY r.name ASC`,
      values
    );

    const roleIds = rolesRes.rows.map((r) => r.id);
    const permsByRole = new Map<string, RoleDetailItem['permissions']>();

    if (roleIds.length > 0) {
      const permsRes = await this.db.query<RolePermJoinRow>(
        `SELECT rp.role_id, p.id, p.module, p.action, p.code, p.description, rp.data_scope
         FROM role_permissions rp
         JOIN permissions p ON p.id = rp.permission_id
         WHERE rp.role_id = ANY($1::uuid[])
         ORDER BY p.module ASC, p.action ASC`,
        [roleIds]
      );

      for (const row of permsRes.rows) {
        const list = permsByRole.get(row.role_id) ?? [];
        list.push({
          id: row.id,
          permission_id: row.id,
          module: row.module,
          action: row.action,
          code: row.code,
          description: row.description,
          data_scope: row.data_scope,
        });
        permsByRole.set(row.role_id, list);
      }
    }

    return rolesRes.rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      is_system: r.is_system,
      is_active: r.is_active,
      user_count: Number(r.user_count),
      permission_count: Number(r.permission_count),
      created_at: this.toIso(r.created_at) ?? new Date().toISOString(),
      updated_at: this.toIso(r.updated_at) ?? new Date().toISOString(),
      permissions: permsByRole.get(r.id) ?? [],
    }));
  }

  async getRoleById(id: string): Promise<RoleDetailItem> {
    const roles = await this.listRoles();
    const role = roles.find((r) => r.id === id);
    if (!role) {
      throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'Role not found' });
    }
    return role;
  }

  async createRole(dto: CreateRoleDto, actor?: AuditActor): Promise<RoleDetailItem> {
    const code = dto.code.trim().toUpperCase();
    const dup = await this.db.query<{ id: string }>(
      'SELECT id FROM roles WHERE UPPER(code) = $1 LIMIT 1',
      [code]
    );
    if (dup.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_CODE',
        message: `Role code "${code}" already exists`,
      });
    }

    const id = randomUUID();
    await this.db.query(
      `INSERT INTO roles (id, code, name, description, is_system, is_active)
       VALUES ($1, $2, $3, $4, FALSE, TRUE)`,
      [id, code, dto.name.trim(), dto.description?.trim() || null]
    );

    const created = await this.getRoleById(id);
    await this.audit.record({
      actor,
      action: 'CREATE_ROLE',
      module: 'roles',
      entity_type: 'role',
      entity_id: id,
      previous_value: null,
      new_value: { code: created.code, name: created.name, description: created.description },
    });
    return created;
  }

  async updateRole(id: string, dto: UpdateRoleDto, actor?: AuditActor): Promise<RoleDetailItem> {
    const previous = await this.getRoleById(id);
    const nextCode = dto.code ? dto.code.trim().toUpperCase() : previous.code;

    if (nextCode !== previous.code) {
      const dup = await this.db.query<{ id: string }>(
        'SELECT id FROM roles WHERE UPPER(code) = $1 AND id <> $2 LIMIT 1',
        [nextCode, id]
      );
      if (dup.rows.length > 0) {
        throw new ConflictException({
          code: 'DUPLICATE_CODE',
          message: `Role code "${nextCode}" already exists`,
        });
      }
    }

    await this.db.query(
      `UPDATE roles
       SET code = $1, name = $2, description = $3, is_active = $4, updated_at = NOW()
       WHERE id = $5`,
      [
        nextCode,
        dto.name.trim(),
        dto.description?.trim() || null,
        dto.is_active ?? previous.is_active,
        id,
      ]
    );

    const updated = await this.getRoleById(id);
    await this.audit.record({
      actor,
      action: 'UPDATE_ROLE',
      module: 'roles',
      entity_type: 'role',
      entity_id: id,
      previous_value: {
        code: previous.code,
        name: previous.name,
        description: previous.description,
        is_active: previous.is_active,
      },
      new_value: {
        code: updated.code,
        name: updated.name,
        description: updated.description,
        is_active: updated.is_active,
      },
    });
    return updated;
  }

  async listPermissions() {
    const res = await this.db.query(
      'SELECT id, module, action, code, description FROM permissions ORDER BY module ASC, action ASC'
    );
    return res.rows;
  }

  async assignRolePermissions(
    roleId: string,
    dto: AssignRolePermissionsDto,
    actor?: AuditActor
  ): Promise<RoleDetailItem> {
    const previous = await this.getRoleById(roleId);
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM role_permissions WHERE role_id = $1', [roleId]);
      for (const grant of dto.permissions) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id, data_scope)
           VALUES ($1, $2, $3)
           ON CONFLICT (role_id, permission_id) DO UPDATE SET data_scope = EXCLUDED.data_scope`,
          [roleId, grant.permission_id, grant.data_scope]
        );
      }
      await client.query('UPDATE roles SET updated_at = NOW() WHERE id = $1', [roleId]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const updated = await this.getRoleById(roleId);
    await this.audit.record({
      actor,
      action: 'ASSIGN_ROLE_PERMISSIONS',
      module: 'roles',
      entity_type: 'role_permissions',
      entity_id: roleId,
      previous_value: {
        role_code: previous.code,
        permission_count: previous.permission_count,
      },
      new_value: {
        role_code: updated.code,
        permission_count: updated.permission_count,
      },
    });
    return updated;
  }
}
