import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, randomUUID } from 'crypto';
import { type AuditActor, AuditService } from '../audit/audit.service';
import { decryptEmail, hashEmail } from '../common/crypto.util';
import { hashPassword, verifyPassword } from '../common/password.util';
import { DatabaseService } from '../database/database.service';
import type {
  AuthSessionResponse,
  AuthenticatedUser,
  DataScope,
  PermissionGrant,
  RoleSummary,
  SessionInfo,
  StoredSession,
  StoredUser,
} from './auth.types';

interface RateLimitEntry {
  attempts: number;
  windowStartMs: number;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  is_active: boolean;
  employee_id: string | null;
  department_id: string | null;
}

interface SessionWithUserRow extends UserRow {
  session_id: string;
  csrf_token: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: Date | string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
}

interface SessionRow {
  id: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: Date | string;
  expires_at: Date | string;
}

const SCOPE_PRIORITY: Record<DataScope, number> = {
  ALL: 5,
  DEPARTMENT: 4,
  TEAM: 3,
  ASSIGNED: 2,
  OWN: 1,
};

const MAX_LOGIN_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly loginRateLimits = new Map<string, RateLimitEntry>();

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService
  ) {}

  private getSessionTtlMs(): number {
    const hours = Number(process.env.SESSION_TTL_HOURS ?? 24);
    return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
  }

  private toIsoString(value: Date | string): string {
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  }

  private toAuthenticatedUser(user: StoredUser): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      is_active: user.is_active,
      employee_id: user.employee_id,
      department_id: user.department_id,
      roles: user.roles,
      permissions: user.permissions,
    };
  }

  private async loadUserAccess(userId: string): Promise<{
    roles: RoleSummary[];
    permissions: PermissionGrant[];
  }> {
    const rolesRes = await this.db.query<RoleSummary>(
      `SELECT r.id, r.code, r.name
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = $1 AND r.is_active = TRUE
       ORDER BY r.name ASC`,
      [userId]
    );

    const permsRes = await this.db.query<PermissionGrant>(
      `SELECT p.code, rp.data_scope
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       JOIN role_permissions rp ON rp.role_id = r.id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE ur.user_id = $1 AND r.is_active = TRUE`,
      [userId]
    );

    const merged = new Map<string, DataScope>();
    for (const row of permsRes.rows) {
      const prev = merged.get(row.code);
      if (!prev || SCOPE_PRIORITY[row.data_scope] > SCOPE_PRIORITY[prev]) {
        merged.set(row.code, row.data_scope);
      }
    }

    const permissions: PermissionGrant[] = Array.from(merged.entries()).map(
      ([code, data_scope]) => ({ code, data_scope })
    );

    return { roles: rolesRes.rows, permissions };
  }

  private checkRateLimit(key: string): void {
    const now = Date.now();
    const entry = this.loginRateLimits.get(key);
    if (!entry || now - entry.windowStartMs > RATE_LIMIT_WINDOW_MS) {
      return;
    }
    if (entry.attempts >= MAX_LOGIN_ATTEMPTS) {
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Too many failed login attempts. Please wait a few minutes and try again.',
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }

  private recordFailedAttempt(key: string): void {
    const now = Date.now();
    const entry = this.loginRateLimits.get(key);
    if (!entry || now - entry.windowStartMs > RATE_LIMIT_WINDOW_MS) {
      this.loginRateLimits.set(key, { attempts: 1, windowStartMs: now });
      return;
    }
    entry.attempts += 1;
  }

  private clearRateLimit(key: string): void {
    this.loginRateLimits.delete(key);
  }

  async login(
    email: string,
    password: string,
    ipAddress: string | null,
    userAgent: string | null
  ): Promise<{ session: StoredSession; payload: AuthSessionResponse }> {
    const normalizedEmail = email.trim().toLowerCase();
    const emailHash = hashEmail(normalizedEmail);
    const rateKey = `${normalizedEmail}:${ipAddress ?? 'unknown'}`;
    this.checkRateLimit(rateKey);

    const userRes = await this.db.query<UserRow>(
      `SELECT id, email, full_name, password_hash, is_active, employee_id, department_id
       FROM users
       WHERE email_hash = $1 OR LOWER(email) = $2
       LIMIT 1`,
      [emailHash, normalizedEmail]
    );
    const userRow = userRes.rows[0];

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      this.recordFailedAttempt(rateKey);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (!userRow.is_active) {
      throw new ForbiddenException({
        code: 'ACCOUNT_INACTIVE',
        message: 'This account has been deactivated. Contact an administrator.',
      });
    }

    this.clearRateLimit(rateKey);

    const now = Date.now();
    const sessionId = randomUUID();
    const csrfToken = randomBytes(24).toString('hex');
    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + this.getSessionTtlMs()).toISOString();

    await this.db.query(
      `INSERT INTO user_sessions (id, user_id, csrf_token, ip_address, user_agent, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [sessionId, userRow.id, csrfToken, ipAddress, userAgent, createdAt, expiresAt]
    );

    const plainEmail = decryptEmail(userRow.email);
    const access = await this.loadUserAccess(userRow.id);
    const storedUser: StoredUser = {
      ...userRow,
      email: plainEmail,
      roles: access.roles,
      permissions: access.permissions,
    };

    const session: StoredSession = {
      id: sessionId,
      user_id: userRow.id,
      csrf_token: csrfToken,
      ip_address: ipAddress,
      user_agent: userAgent,
      created_at: createdAt,
      expires_at: expiresAt,
      revoked_at: null,
    };

    await this.audit.record({
      actor: { userId: userRow.id, ipAddress, userAgent },
      action: 'LOGIN',
      module: 'auth',
      entity_type: 'session',
      entity_id: sessionId,
      previous_value: null,
      new_value: { email: plainEmail },
    });

    return {
      session,
      payload: {
        user: this.toAuthenticatedUser(storedUser),
        csrf_token: csrfToken,
      },
    };
  }

  async validateSession(sessionId: string | undefined): Promise<{
    session: StoredSession;
    user: StoredUser;
  } | null> {
    if (!sessionId) return null;

    const res = await this.db.query<SessionWithUserRow>(
      `SELECT
         s.id AS session_id,
         s.csrf_token,
         s.ip_address,
         s.user_agent,
         s.created_at,
         s.expires_at,
         s.revoked_at,
         u.id,
         u.email,
         u.full_name,
         u.password_hash,
         u.is_active,
         u.employee_id,
         u.department_id
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1
       LIMIT 1`,
      [sessionId]
    );

    const row = res.rows[0];
    if (!row || row.revoked_at) return null;
    if (Date.parse(this.toIsoString(row.expires_at)) <= Date.now()) {
      await this.db.query('DELETE FROM user_sessions WHERE id = $1', [row.session_id]);
      return null;
    }
    if (!row.is_active) return null;

    const access = await this.loadUserAccess(row.id);

    const session: StoredSession = {
      id: row.session_id,
      user_id: row.id,
      csrf_token: row.csrf_token,
      ip_address: row.ip_address,
      user_agent: row.user_agent,
      created_at: this.toIsoString(row.created_at),
      expires_at: this.toIsoString(row.expires_at),
      revoked_at: null,
    };

    const user: StoredUser = {
      id: row.id,
      email: decryptEmail(row.email),
      full_name: row.full_name,
      password_hash: row.password_hash,
      is_active: row.is_active,
      employee_id: row.employee_id,
      department_id: row.department_id,
      roles: access.roles,
      permissions: access.permissions,
    };

    return { session, user };
  }

  getMe(session: StoredSession, user: StoredUser): AuthSessionResponse {
    return {
      user: this.toAuthenticatedUser(user),
      csrf_token: session.csrf_token,
    };
  }

  async logout(sessionId: string, actor?: AuditActor): Promise<void> {
    await this.db.query(
      'UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL',
      [sessionId]
    );
    await this.audit.record({
      actor,
      action: 'LOGOUT',
      module: 'auth',
      entity_type: 'session',
      entity_id: sessionId,
      previous_value: null,
      new_value: { revoked: true },
    });
  }

  async changePassword(
    user: StoredUser,
    currentSessionId: string,
    currentPassword: string,
    newPassword: string,
    actor?: AuditActor
  ): Promise<void> {
    if (!verifyPassword(currentPassword, user.password_hash)) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect',
      });
    }

    const nextHash = hashPassword(newPassword);
    await this.db.query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [nextHash, user.id]
    );

    await this.db.query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [user.id, currentSessionId]
    );

    await this.audit.record({
      actor: actor ?? { userId: user.id, ipAddress: null, userAgent: null },
      action: 'CHANGE_PASSWORD',
      module: 'auth',
      entity_type: 'user',
      entity_id: user.id,
      previous_value: null,
      new_value: { password_changed: true },
    });
  }

  async listSessions(userId: string, currentSessionId: string): Promise<SessionInfo[]> {
    const res = await this.db.query<SessionRow>(
      `SELECT id, ip_address, user_agent, created_at, expires_at
       FROM user_sessions
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.rows.map((s) => ({
      id: s.id,
      ip_address: s.ip_address,
      user_agent: s.user_agent,
      created_at: this.toIsoString(s.created_at),
      expires_at: this.toIsoString(s.expires_at),
      is_current: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, targetSessionId: string, actor?: AuditActor): Promise<void> {
    const res = await this.db.query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
       RETURNING id`,
      [targetSessionId, userId]
    );

    if (res.rowCount === 0) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Active session not found',
      });
    }

    await this.audit.record({
      actor: actor ?? { userId, ipAddress: null, userAgent: null },
      action: 'REVOKE_SESSION',
      module: 'auth',
      entity_type: 'session',
      entity_id: targetSessionId,
      previous_value: { is_active: true },
      new_value: { revoked: true },
    });
  }
}
