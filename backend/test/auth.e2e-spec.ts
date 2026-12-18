import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import * as fs from 'node:fs';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { createSeedUsers } from '../src/auth/auth.store';
import type { StoredSession, StoredUser } from '../src/auth/auth.types';
import { encryptEmail, hashEmail } from '../src/common/crypto.util';
import { ApiExceptionFilter } from '../src/common/filters/http-exception.filter';
import { DatabaseService } from '../src/database/database.service';

class InMemoryDatabaseService {
  private readonly users: Array<StoredUser & { email_hash: string }> = createSeedUsers().map((u) => ({
    ...u,
    email_hash: hashEmail(u.email),
    email: encryptEmail(u.email),
  }));
  private readonly sessions = new Map<string, StoredSession>();

  async onModuleInit() {}
  async onModuleDestroy() {}

  async query(text: string, params: unknown[] = []) {
    const sql = text.replace(/\s+/g, ' ').trim();

    if (sql.startsWith('SELECT id, email, full_name, password_hash')) {
      const emailHash = String(params[0]);
      const rawEmail = String(params[1] ?? '').toLowerCase();
      const user = this.users.find(
        (u) => u.email_hash === emailHash || u.email.toLowerCase() === rawEmail
      );
      return { rows: user ? [user] : [], rowCount: user ? 1 : 0 };
    }

    if (sql.startsWith('SELECT r.id, r.code, r.name FROM user_roles')) {
      const user = this.users.find((u) => u.id === params[0]);
      return { rows: user ? user.roles : [], rowCount: user ? user.roles.length : 0 };
    }

    if (sql.startsWith('SELECT p.code, rp.data_scope FROM user_roles')) {
      const user = this.users.find((u) => u.id === params[0]);
      return { rows: user ? user.permissions : [], rowCount: user ? user.permissions.length : 0 };
    }

    if (sql.startsWith('INSERT INTO user_sessions')) {
      const [id, user_id, csrf_token, ip_address, user_agent, created_at, expires_at] =
        params as [string, string, string, string | null, string | null, string, string];
      this.sessions.set(id, {
        id,
        user_id,
        csrf_token,
        ip_address,
        user_agent,
        created_at,
        expires_at,
        revoked_at: null,
      });
      return { rows: [], rowCount: 1 };
    }

    if (sql.startsWith('SELECT s.id AS session_id')) {
      const session = this.sessions.get(String(params[0]));
      if (!session) return { rows: [], rowCount: 0 };
      const user = this.users.find((u) => u.id === session.user_id);
      if (!user) return { rows: [], rowCount: 0 };
      return {
        rows: [
          {
            session_id: session.id,
            csrf_token: session.csrf_token,
            ip_address: session.ip_address,
            user_agent: session.user_agent,
            created_at: session.created_at,
            expires_at: session.expires_at,
            revoked_at: session.revoked_at,
            ...user,
          },
        ],
        rowCount: 1,
      };
    }

    if (sql.startsWith('UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL')) {
      const session = this.sessions.get(String(params[0]));
      if (session && !session.revoked_at) {
        session.revoked_at = new Date().toISOString();
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (sql.startsWith('UPDATE users SET password_hash = $1')) {
      const [nextHash, userId] = params as [string, string];
      const user = this.users.find((u) => u.id === userId);
      if (user) {
        user.password_hash = nextHash;
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (sql.startsWith('UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND id <> $2')) {
      const [userId, currentSessionId] = params as [string, string];
      let count = 0;
      const nowIso = new Date().toISOString();
      for (const s of this.sessions.values()) {
        if (s.user_id === userId && s.id !== currentSessionId && !s.revoked_at) {
          s.revoked_at = nowIso;
          count += 1;
        }
      }
      return { rows: [], rowCount: count };
    }

    if (sql.startsWith('SELECT id, ip_address, user_agent, created_at, expires_at FROM user_sessions')) {
      const userId = String(params[0]);
      const now = Date.now();
      const rows = Array.from(this.sessions.values()).filter(
        (s) => s.user_id === userId && !s.revoked_at && Date.parse(s.expires_at) > now
      );
      return { rows, rowCount: rows.length };
    }

    if (sql.startsWith('UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1 AND user_id = $2')) {
      const [targetId, userId] = params as [string, string];
      const s = this.sessions.get(targetId);
      if (s && s.user_id === userId && !s.revoked_at) {
        s.revoked_at = new Date().toISOString();
        return { rows: [{ id: s.id }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    return { rows: [], rowCount: 0 };
  }
}

describe('Auth, Health & Migrations (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useClass(InMemoryDatabaseService)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('includes PostgreSQL migrations for schema, seed accounts, and email encryption', () => {
    const migrationsDir = path.resolve(__dirname, '../migrations');
    const schemaSql = fs.readFileSync(path.join(migrationsDir, '001_init_auth.sql'), 'utf8');
    const seedSql = fs.readFileSync(path.join(migrationsDir, '002_seed_accounts.sql'), 'utf8');
    const encryptSql = fs.readFileSync(
      path.join(migrationsDir, '005_encrypt_user_emails.sql'),
      'utf8'
    );

    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS users');
    expect(schemaSql).toContain('CREATE TABLE IF NOT EXISTS user_sessions');
    expect(seedSql).toContain('admin@company.local');
    expect(seedSql).toContain('hr.manager@company.local');
    expect(seedSql).toContain('employee@company.local');
    expect(encryptSql).toContain('email_hash');
  });

  it('serves health checks on /health and /api/v1/health', async () => {
    const res1 = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res1.body.success).toBe(true);
    expect(res1.body.data.status).toBe('ok');

    const res2 = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res2.body.success).toBe(true);
  });

  it('rejects invalid credentials with 401 ApiErrorBody', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@company.local', password: 'WrongPassword!' })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in with HTTP-only session cookie, fetches /me, enforces CSRF on logout, and invalidates session', async () => {
    const agent = request.agent(app.getHttpServer());

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'employee@company.local', password: 'ChangeMe!12345' })
      .expect(200);

    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe('employee@company.local');
    const csrfToken = loginRes.body.data.csrf_token as string;
    expect(csrfToken).toBeTruthy();

    const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(setCookies.some((c) => c.includes('hris_session=') && c.includes('HttpOnly'))).toBe(
      true
    );

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.data.user.full_name).toBe('Rina Wijaya');

    await agent.post('/api/v1/auth/logout').expect(403);

    await agent
      .post('/api/v1/auth/logout')
      .set('X-CSRF-Token', csrfToken)
      .expect(200);

    await agent.get('/api/v1/auth/me').expect(401);
  });

  it('supports changing password and authenticating with the new password', async () => {
    const agent = request.agent(app.getHttpServer());

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'hr.manager@company.local', password: 'ChangeMe!12345' })
      .expect(200);

    const csrfToken = loginRes.body.data.csrf_token as string;

    await agent
      .post('/api/v1/auth/change-password')
      .set('X-CSRF-Token', csrfToken)
      .send({
        current_password: 'ChangeMe!12345',
        new_password: 'NewSecure!12345',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'hr.manager@company.local', password: 'ChangeMe!12345' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'hr.manager@company.local', password: 'NewSecure!12345' })
      .expect(200);
  });
});
