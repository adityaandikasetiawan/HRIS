import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { decryptEmail, hashEmail } from '../common/crypto.util';
import { DatabaseService } from '../database/database.service';

export interface AuditActor {
  userId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestId?: string | null;
}

export interface RecordAuditInput {
  actor?: AuditActor;
  action: string;
  module: string;
  entity_type: string;
  entity_id?: string | null;
  previous_value?: unknown;
  new_value?: unknown;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: DatabaseService) {}

  async record(input: RecordAuditInput): Promise<void> {
    await this.db.query(
      `INSERT INTO audit_logs (
         id, user_id, action, module, entity_type, entity_id,
         previous_value, new_value, ip_address, user_agent, request_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)`,
      [
        randomUUID(),
        input.actor?.userId ?? null,
        input.action,
        input.module,
        input.entity_type,
        input.entity_id ?? null,
        input.previous_value !== undefined && input.previous_value !== null
          ? JSON.stringify(input.previous_value)
          : null,
        input.new_value !== undefined && input.new_value !== null
          ? JSON.stringify(input.new_value)
          : null,
        input.actor?.ipAddress ?? null,
        input.actor?.userAgent ?? null,
        input.actor?.requestId ?? null,
      ]
    );
  }

  private buildFilterClause(params: {
    search?: string;
    module?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const search = (params.search ?? '').trim();
    const moduleFilter = (params.module ?? '').trim();
    const startDate = (params.start_date ?? '').trim();
    const endDate = (params.end_date ?? '').trim();

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (search) {
      values.push(`%${search}%`);
      const likeParam = `$${values.length}`;
      values.push(hashEmail(search));
      const hashParam = `$${values.length}`;
      conditions.push(
        `(a.action ILIKE ${likeParam}
          OR a.module ILIKE ${likeParam}
          OR a.entity_type ILIKE ${likeParam}
          OR COALESCE(u.full_name, '') ILIKE ${likeParam}
          OR u.email_hash = ${hashParam})`
      );
    }

    if (moduleFilter) {
      values.push(moduleFilter);
      conditions.push(`a.module = $${values.length}`);
    }

    if (startDate) {
      values.push(startDate);
      conditions.push(`a.created_at >= $${values.length}::date`);
    }

    if (endDate) {
      values.push(endDate);
      conditions.push(`a.created_at < ($${values.length}::date + INTERVAL '1 day')`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return { where, values };
  }

  async listLogs(params: {
    page?: number;
    per_page?: number;
    search?: string;
    module?: string;
    start_date?: string;
    end_date?: string;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(params.per_page) || 10));
    const { where, values } = this.buildFilterClause(params);

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${where}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * perPage;

    const rowsRes = await this.db.query(
      `SELECT
         a.id,
         a.user_id,
         u.email AS user_email,
         u.full_name AS user_name,
         a.action,
         a.module,
         a.entity_type,
         a.entity_id,
         a.previous_value,
         a.new_value,
         a.ip_address,
         a.user_agent,
         a.request_id,
         a.created_at
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, perPage, offset]
    );

    return {
      success: true,
      data: rowsRes.rows.map((r) => ({
        ...r,
        user_email: r.user_email ? decryptEmail(String(r.user_email)) : null,
      })),
      meta: {
        page: safePage,
        per_page: perPage,
        total,
        total_pages: totalPages,
      },
    };
  }

  private escapeCsv(value: unknown): string {
    if (value === null || value === undefined) return '';
    const str = typeof value === 'string' ? value : JSON.stringify(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async exportLogsCsv(params: {
    search?: string;
    module?: string;
    start_date?: string;
    end_date?: string;
  }): Promise<string> {
    const { where, values } = this.buildFilterClause(params);
    const rowsRes = await this.db.query<{
      created_at: Date | string;
      user_name: string | null;
      user_email: string | null;
      module: string;
      action: string;
      entity_type: string;
      entity_id: string | null;
      ip_address: string | null;
      previous_value: unknown;
      new_value: unknown;
    }>(
      `SELECT
         a.created_at,
         u.full_name AS user_name,
         u.email AS user_email,
         a.module,
         a.action,
         a.entity_type,
         a.entity_id,
         a.ip_address,
         a.previous_value,
         a.new_value
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT 5000`,
      values
    );

    const header = [
      'Timestamp',
      'Actor Name',
      'Actor Email',
      'Module',
      'Action',
      'Entity Type',
      'Entity ID',
      'IP Address',
      'Previous Value',
      'New Value',
    ];

    const lines = [
      header.join(','),
      ...rowsRes.rows.map((r) =>
        [
          r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          r.user_name ?? 'System',
          r.user_email ? decryptEmail(r.user_email) : '-',
          r.module,
          r.action,
          r.entity_type,
          r.entity_id ?? '',
          r.ip_address ?? '',
          r.previous_value ? JSON.stringify(r.previous_value) : '',
          r.new_value ? JSON.stringify(r.new_value) : '',
        ]
          .map((cell) => this.escapeCsv(cell))
          .join(',')
      ),
    ];

    return lines.join('\r\n');
  }
}
