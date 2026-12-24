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
import { DatabaseService } from '../database/database.service';
import type {
  CreateDocumentCategoryDto,
  CreateLetterTemplateDto,
  GenerateLetterDto,
  UpdateDocumentCategoryDto,
  UpdateLetterTemplateDto,
  UploadManagedDocumentDto,
} from './dto/document.dto';

export interface DocumentListQuery {
  search?: string;
  employee_id?: string;
  category_id?: string;
  classification?: string;
  include_deleted?: string;
}

export interface TemplateListQuery {
  category?: string;
  search?: string;
}

export interface LetterListQuery {
  search?: string;
}

export interface ExpiringQuery {
  days?: string;
  category_id?: string;
}

function toDateStr(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function toIso(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

function extractTemplatePlaceholders(bodyTemplate: string): string[] {
  const matches = bodyTemplate.match(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g) ?? [];
  const names = matches.map((m) => m.replace(/\{\{|\}\}/g, '').trim());
  return Array.from(new Set(names));
}

function renderTemplateBody(bodyTemplate: string, snapshot: Record<string, string>): string {
  return bodyTemplate.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    return snapshot[key] ?? `[${key}]`;
  });
}

function verifyMimeFromSignature(
  sigHex: string,
  declaredMime: string,
  lowerName: string
): string | null {
  if (sigHex) {
    if (sigHex.startsWith('25504446')) return 'application/pdf';
    if (sigHex.startsWith('89504E47')) return 'image/png';
    if (sigHex.startsWith('FFD8FF')) return 'image/jpeg';
    if (sigHex.startsWith('504B0304')) {
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
    return null;
  }
  const allowedMimes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (declaredMime && allowedMimes.includes(declaredMime)) return declaredMime;
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return null;
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService
  ) {}

  private getReadScope(user: AuthenticatedUser | undefined): DataScope {
    const perm = user?.permissions.find((p) => p.code === 'employee_document.read');
    return perm?.data_scope ?? 'ALL';
  }

  private evaluateDocumentAccess(
    classification: string,
    allowedRoles: string[],
    employeeId: string,
    user: AuthenticatedUser | undefined
  ): { canAccess: boolean; reason: string | null } {
    if (!user) {
      return { canAccess: false, reason: 'Autentikasi diperlukan.' };
    }
    const roleNames = user.roles.map((r) => r.name.toLowerCase());
    const isSuperAdminOrHrd = roleNames.some(
      (n) => n.includes('super admin') || n.includes('hr director') || n.includes('hrd')
    );
    const isHrManager = roleNames.some((n) => n.includes('hr manager') || n.includes('hrm'));
    const isHr = isSuperAdminOrHrd || isHrManager || roleNames.some((n) => n.includes('hr'));
    const isOwner = user.employee_id === employeeId;
    const hasReadPerm = user.permissions.some((p) => p.code.toLowerCase() === 'employee_document.read');

    if (classification === 'UMUM') {
      if (isHr || isOwner || hasReadPerm) {
        return { canAccess: true, reason: null };
      }
      return {
        canAccess: false,
        reason: 'Dokumen Umum hanya dapat dibaca oleh HR atau karyawan pemilik (BL-04-02).',
      };
    }

    if (classification === 'TERBATAS') {
      if (isSuperAdminOrHrd || isHrManager) {
        return { canAccess: true, reason: null };
      }
      return {
        canAccess: false,
        reason: 'Klasifikasi Terbatas hanya dapat diakses oleh HRM atau HRD (BL-04-02).',
      };
    }

    if (isSuperAdminOrHrd) {
      return { canAccess: true, reason: null };
    }
    const allowedLower = allowedRoles.map((r) => r.toLowerCase());
    if (roleNames.some((r) => allowedLower.includes(r))) {
      return { canAccess: true, reason: null };
    }
    return {
      canAccess: false,
      reason: `Klasifikasi Rahasia hanya untuk HRD atau peran ditunjuk (${allowedRoles.join(', ') || 'HRD'}) (BL-04-02).`,
    };
  }

  private mapCategoryRow(row: Record<string, unknown>) {
    return {
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      description: String(row.description ?? ''),
      default_classification: String(row.default_classification),
      retention_years: Number(row.retention_years ?? 5),
      requires_expiry: Boolean(row.requires_expiry),
      allowed_mime_types: Array.isArray(row.allowed_mime_types) ? row.allowed_mime_types : [],
      is_active: Boolean(row.is_active),
      document_count: Number(row.document_count ?? 0),
      updated_at: toIso(row.updated_at as Date | string) ?? new Date().toISOString(),
    };
  }

  private mapManagedDocumentRow(row: Record<string, unknown>, user: AuthenticatedUser | undefined) {
    const allowedRoles = Array.isArray(row.allowed_roles)
      ? (row.allowed_roles as string[])
      : [];
    const classification = String(row.classification);
    const employeeId = String(row.employee_id);
    const access = this.evaluateDocumentAccess(classification, allowedRoles, employeeId, user);
    const expiryDate = toDateStr(row.expiry_date as Date | string | null);
    let daysUntilExpiry: number | null = null;
    if (expiryDate) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const expMs = new Date(`${expiryDate}T00:00:00Z`).getTime();
      const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
      daysUntilExpiry = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
    }

    return {
      id: String(row.id),
      employee_id: employeeId,
      employee_number: String(row.employee_number ?? '-'),
      employee_name: String(row.employee_name ?? 'Unknown Employee'),
      department_name: String(row.department_name ?? '-'),
      category_id: String(row.category_id),
      category_code: String(row.category_code ?? 'OTHER'),
      category_name: String(row.category_name ?? 'Lainnya'),
      title: String(row.title),
      file_name: String(row.file_name),
      mime_type: String(row.mime_type),
      verified_mime_type: String(row.verified_mime_type),
      file_size_bytes: Number(row.file_size_bytes ?? 0),
      classification,
      allowed_roles: allowedRoles,
      scan_status: String(row.scan_status),
      scan_message: String(row.scan_message ?? ''),
      issue_date: toDateStr(row.issue_date as Date | string | null),
      expiry_date: expiryDate,
      days_until_expiry: daysUntilExpiry,
      uploaded_by: row.uploaded_by ? String(row.uploaded_by) : '',
      uploaded_by_name: String(row.uploaded_by_name ?? ''),
      created_at: toIso(row.created_at as Date | string) ?? new Date().toISOString(),
      deleted_at: toIso(row.deleted_at as Date | string | null),
      deleted_by: row.deleted_by ? String(row.deleted_by) : null,
      retention_until: toDateStr(row.retention_until as Date | string | null),
      can_access: access.canAccess,
      access_denied_reason: access.reason,
      last_reminded_at: toIso(row.last_reminded_at as Date | string | null),
    };
  }

  // ==================== DOCUMENT CATEGORIES ====================

  async listCategories() {
    const res = await this.db.query(
      `SELECT c.*,
         COUNT(d.id) FILTER (WHERE d.deleted_at IS NULL)::int AS document_count
       FROM document_categories c
       LEFT JOIN managed_documents d ON d.category_id = c.id
       GROUP BY c.id
       ORDER BY c.code ASC`
    );
    return { success: true, data: res.rows.map((r) => this.mapCategoryRow(r)) };
  }

  async createCategory(dto: CreateDocumentCategoryDto, actor?: AuditActor) {
    const code = dto.code.trim().toUpperCase();
    const name = dto.name.trim();
    if (!code || !name) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Kode dan nama kategori dokumen wajib diisi.',
      });
    }
    const existing = await this.db.query(
      'SELECT id FROM document_categories WHERE UPPER(code) = $1 LIMIT 1',
      [code]
    );
    if (existing.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_CATEGORY',
        message: `Kode kategori ${code} sudah terdaftar.`,
      });
    }

    const id = randomUUID();
    const allowedMimes =
      dto.allowed_mime_types && dto.allowed_mime_types.length > 0
        ? dto.allowed_mime_types
        : ['application/pdf', 'image/jpeg', 'image/png'];

    const res = await this.db.query(
      `INSERT INTO document_categories (
         id, code, name, description, default_classification,
         retention_years, requires_expiry, allowed_mime_types, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, TRUE)
       RETURNING *, 0::int AS document_count`,
      [
        id,
        code,
        name,
        dto.description?.trim() ?? '',
        dto.default_classification ?? 'UMUM',
        Math.max(1, Number(dto.retention_years ?? 5)),
        Boolean(dto.requires_expiry),
        JSON.stringify(allowedMimes),
      ]
    );
    const created = this.mapCategoryRow(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'CREATE_DOCUMENT_CATEGORY',
      module: 'documents',
      entity_type: 'document_category',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateCategory(id: string, dto: UpdateDocumentCategoryDto, actor?: AuditActor) {
    const prevRes = await this.db.query('SELECT * FROM document_categories WHERE id = $1 LIMIT 1', [
      id,
    ]);
    const prev = prevRes.rows[0];
    if (!prev) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Kategori dokumen tidak ditemukan.',
      });
    }

    const res = await this.db.query(
      `UPDATE document_categories
       SET name = $1,
           description = $2,
           default_classification = $3,
           retention_years = $4,
           requires_expiry = $5,
           allowed_mime_types = $6::jsonb,
           is_active = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *,
         (SELECT COUNT(*)::int FROM managed_documents d WHERE d.category_id = $8 AND d.deleted_at IS NULL) AS document_count`,
      [
        dto.name !== undefined ? dto.name.trim() : prev.name,
        dto.description !== undefined ? dto.description.trim() : prev.description,
        dto.default_classification ?? prev.default_classification,
        dto.retention_years !== undefined
          ? Math.max(1, Number(dto.retention_years))
          : prev.retention_years,
        dto.requires_expiry !== undefined ? Boolean(dto.requires_expiry) : prev.requires_expiry,
        JSON.stringify(
          dto.allowed_mime_types !== undefined ? dto.allowed_mime_types : prev.allowed_mime_types
        ),
        dto.is_active !== undefined ? Boolean(dto.is_active) : prev.is_active,
        id,
      ]
    );
    const updated = this.mapCategoryRow(res.rows[0]);
    await this.auditService.record({
      actor,
      action: 'UPDATE_DOCUMENT_CATEGORY',
      module: 'documents',
      entity_type: 'document_category',
      entity_id: id,
      previous_value: this.mapCategoryRow(prev),
      new_value: updated,
    });
    return { success: true, data: updated };
  }

  // ==================== LETTER TEMPLATES ====================

  private async getTemplateById(id: string) {
    const res = await this.db.query('SELECT * FROM letter_templates WHERE id = $1 LIMIT 1', [id]);
    const tpl = res.rows[0];
    if (!tpl) return null;
    const versionsRes = await this.db.query(
      `SELECT version, body_template, placeholders, change_note, created_by, created_at
       FROM letter_template_versions
       WHERE template_id = $1
       ORDER BY version DESC`,
      [id]
    );
    return {
      id: String(tpl.id),
      code: String(tpl.code),
      name: String(tpl.name),
      category: String(tpl.category),
      description: String(tpl.description ?? ''),
      current_version: Number(tpl.current_version),
      body_template: String(tpl.body_template),
      placeholders: Array.isArray(tpl.placeholders) ? tpl.placeholders : [],
      is_active: Boolean(tpl.is_active),
      updated_by: String(tpl.updated_by ?? ''),
      updated_at: toIso(tpl.updated_at as Date | string) ?? new Date().toISOString(),
      versions: versionsRes.rows.map((v) => ({
        version: Number(v.version),
        body_template: String(v.body_template),
        placeholders: Array.isArray(v.placeholders) ? v.placeholders : [],
        change_note: String(v.change_note ?? ''),
        created_by: String(v.created_by ?? ''),
        created_at: toIso(v.created_at as Date | string) ?? new Date().toISOString(),
      })),
    };
  }

  async listTemplates(q: TemplateListQuery) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (q.category?.trim()) {
      values.push(q.category.trim().toUpperCase());
      conditions.push(`category = $${values.length}`);
    }
    if (q.search?.trim()) {
      values.push(`%${q.search.trim()}%`);
      conditions.push(`(code ILIKE $${values.length} OR name ILIKE $${values.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT id FROM letter_templates ${where} ORDER BY updated_at DESC`,
      values
    );
    const items = await Promise.all(res.rows.map((r) => this.getTemplateById(String(r.id))));
    return { success: true, data: items.filter(Boolean) };
  }

  async createTemplate(
    dto: CreateLetterTemplateDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    const code = dto.code.trim().toUpperCase();
    const name = dto.name.trim();
    if (!code || !name || !dto.body_template?.trim()) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Kode, nama, dan isi template surat wajib diisi.',
      });
    }
    const existing = await this.db.query(
      'SELECT id FROM letter_templates WHERE UPPER(code) = $1 LIMIT 1',
      [code]
    );
    if (existing.rows.length > 0) {
      throw new ConflictException({
        code: 'DUPLICATE_TEMPLATE',
        message: `Kode template ${code} sudah digunakan.`,
      });
    }

    const placeholders = extractTemplatePlaceholders(dto.body_template);
    const actorName = user?.full_name ?? 'System';
    const id = randomUUID();

    await this.db.withTransaction(async () => {
      await this.db.query(
        `INSERT INTO letter_templates (
           id, code, name, category, description, current_version,
           body_template, placeholders, is_active, updated_by
         )
         VALUES ($1, $2, $3, $4, $5, 1, $6, $7::jsonb, TRUE, $8)`,
        [
          id,
          code,
          name,
          dto.category ?? 'SK',
          dto.description?.trim() ?? '',
          dto.body_template,
          JSON.stringify(placeholders),
          actorName,
        ]
      );
      await this.db.query(
        `INSERT INTO letter_template_versions (
           template_id, version, body_template, placeholders, change_note, created_by
         )
         VALUES ($1, 1, $2, $3::jsonb, $4, $5)`,
        [
          id,
          dto.body_template,
          JSON.stringify(placeholders),
          dto.change_note?.trim() || 'Versi awal template',
          actorName,
        ]
      );
    });

    const created = await this.getTemplateById(id);
    await this.auditService.record({
      actor,
      action: 'CREATE_LETTER_TEMPLATE',
      module: 'documents',
      entity_type: 'letter_template',
      entity_id: id,
      previous_value: null,
      new_value: created,
    });
    return { success: true, data: created };
  }

  async updateTemplate(
    id: string,
    dto: UpdateLetterTemplateDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    const prev = await this.getTemplateById(id);
    if (!prev) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Template surat tidak ditemukan.',
      });
    }

    const actorName = user?.full_name ?? 'System';
    const bodyChanged =
      dto.body_template !== undefined && dto.body_template !== prev.body_template;
    const nextVersion = bodyChanged ? prev.current_version + 1 : prev.current_version;
    const nextBody = dto.body_template ?? prev.body_template;
    const nextPlaceholders = bodyChanged
      ? extractTemplatePlaceholders(nextBody)
      : prev.placeholders;

    await this.db.withTransaction(async () => {
      await this.db.query(
        `UPDATE letter_templates
         SET name = $1,
             category = $2,
             description = $3,
             is_active = $4,
             current_version = $5,
             body_template = $6,
             placeholders = $7::jsonb,
             updated_by = $8,
             updated_at = NOW()
         WHERE id = $9`,
        [
          dto.name !== undefined ? dto.name.trim() : prev.name,
          dto.category ?? prev.category,
          dto.description !== undefined ? dto.description.trim() : prev.description,
          dto.is_active !== undefined ? Boolean(dto.is_active) : prev.is_active,
          nextVersion,
          nextBody,
          JSON.stringify(nextPlaceholders),
          actorName,
          id,
        ]
      );

      if (bodyChanged) {
        await this.db.query(
          `INSERT INTO letter_template_versions (
             template_id, version, body_template, placeholders, change_note, created_by
           )
           VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
          [
            id,
            nextVersion,
            nextBody,
            JSON.stringify(nextPlaceholders),
            dto.change_note?.trim() || `Pembaruan versi v${nextVersion}`,
            actorName,
          ]
        );
      }
    });

    const updated = await this.getTemplateById(id);
    await this.auditService.record({
      actor,
      action: 'UPDATE_LETTER_TEMPLATE',
      module: 'documents',
      entity_type: 'letter_template',
      entity_id: id,
      previous_value: { current_version: prev.current_version, name: prev.name },
      new_value: { current_version: nextVersion, name: updated?.name },
    });
    return { success: true, data: updated };
  }

  // ==================== GENERATED LETTERS ====================

  async listLetters(q: LetterListQuery) {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (q.search?.trim()) {
      values.push(`%${q.search.trim()}%`);
      conditions.push(
        `(gl.letter_number ILIKE $${values.length} OR e.full_name ILIKE $${values.length} OR gl.template_name ILIKE $${values.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT gl.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(d.department_name, '-') AS department_name,
         COALESCE(p.position_name, '-') AS position_name
       FROM generated_letters gl
       JOIN employees e ON e.id = gl.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN positions p ON p.id = e.position_id
       ${where}
       ORDER BY gl.created_at DESC`,
      values
    );

    return {
      success: true,
      data: res.rows.map((r) => ({
        id: String(r.id),
        letter_number: String(r.letter_number),
        title: String(r.title),
        template_id: String(r.template_id),
        template_code: String(r.template_code),
        template_name: String(r.template_name),
        template_version: Number(r.template_version),
        employee_id: String(r.employee_id),
        employee_number: String(r.employee_number ?? '-'),
        employee_name: String(r.employee_name ?? '-'),
        department_name: String(r.department_name ?? '-'),
        position_name: String(r.position_name ?? '-'),
        issued_date: toDateStr(r.issued_date as Date | string) ?? new Date().toISOString().slice(0, 10),
        effective_date: toDateStr(r.effective_date as Date | string | null),
        classification: String(r.classification),
        rendered_content: String(r.rendered_content),
        data_snapshot:
          r.data_snapshot && typeof r.data_snapshot === 'object' ? r.data_snapshot : {},
        created_by: String(r.created_by ?? ''),
        created_at: toIso(r.created_at as Date | string) ?? new Date().toISOString(),
      })),
    };
  }

  async generateLetter(
    dto: GenerateLetterDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    const tplRes = await this.db.query('SELECT * FROM letter_templates WHERE id = $1 LIMIT 1', [
      dto.template_id,
    ]);
    const tpl = tplRes.rows[0];
    if (!tpl) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Template surat tidak ditemukan.',
      });
    }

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
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Karyawan tidak ditemukan.' });
    }

    const issuedDate = new Date().toISOString().slice(0, 10);
    const snapshot: Record<string, string> = {
      employee_name: String(emp.full_name),
      employee_number: String(emp.employee_number),
      department_name: String(emp.department_name),
      position_name: String(emp.position_name),
      effective_date: dto.effective_date || issuedDate,
      issued_date: issuedDate,
      ...(dto.custom_values ?? {}),
    };

    const renderedContent = renderTemplateBody(String(tpl.body_template), snapshot);
    const countRes = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM generated_letters'
    );
    const seq = String(Number(countRes.rows[0]?.total ?? 0) + 1).padStart(3, '0');
    const letterNumber = `DOC/${String(tpl.code)}/${new Date().getFullYear()}/${seq}`;
    const id = randomUUID();
    const title = dto.title?.trim() || `${String(tpl.name)} — ${String(emp.full_name)}`;
    const classification = dto.classification ?? 'TERBATAS';
    const createdBy = user?.full_name ?? 'System';

    const insertRes = await this.db.query(
      `INSERT INTO generated_letters (
         id, letter_number, title, template_id, template_code, template_name,
         template_version, employee_id, issued_date, effective_date,
         classification, rendered_content, data_snapshot, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10::date, $11, $12, $13::jsonb, $14)
       RETURNING *`,
      [
        id,
        letterNumber,
        title,
        tpl.id,
        tpl.code,
        tpl.name,
        tpl.current_version,
        emp.id,
        issuedDate,
        dto.effective_date || null,
        classification,
        renderedContent,
        JSON.stringify(snapshot),
        createdBy,
      ]
    );
    const r = insertRes.rows[0];
    const created = {
      id: String(r.id),
      letter_number: String(r.letter_number),
      title: String(r.title),
      template_id: String(r.template_id),
      template_code: String(r.template_code),
      template_name: String(r.template_name),
      template_version: Number(r.template_version),
      employee_id: String(r.employee_id),
      employee_number: String(emp.employee_number),
      employee_name: String(emp.full_name),
      department_name: String(emp.department_name),
      position_name: String(emp.position_name),
      issued_date: toDateStr(r.issued_date as Date | string) ?? issuedDate,
      effective_date: toDateStr(r.effective_date as Date | string | null),
      classification: String(r.classification),
      rendered_content: String(r.rendered_content),
      data_snapshot: snapshot,
      created_by: createdBy,
      created_at: toIso(r.created_at as Date | string) ?? new Date().toISOString(),
    };

    await this.auditService.record({
      actor,
      action: 'GENERATE_LETTER',
      module: 'documents',
      entity_type: 'generated_letter',
      entity_id: id,
      previous_value: null,
      new_value: {
        letter_number: created.letter_number,
        template_code: created.template_code,
        template_version: created.template_version,
        employee_id: created.employee_id,
      },
    });
    return { success: true, data: created };
  }

  // ==================== MANAGED DOCUMENTS ====================

  private async fetchManagedDocumentRow(id: string) {
    const res = await this.db.query(
      `SELECT d.*,
         e.employee_number,
         e.full_name AS employee_name,
         e.department_id AS employee_department_id,
         COALESCE(dept.department_name, '-') AS department_name,
         c.code AS category_code,
         c.name AS category_name,
         c.retention_years
       FROM managed_documents d
       JOIN employees e ON e.id = d.employee_id
       LEFT JOIN departments dept ON dept.id = e.department_id
       JOIN document_categories c ON c.id = d.category_id
       WHERE d.id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  }

  async listDocuments(q: DocumentListQuery, user: AuthenticatedUser | undefined) {
    const scope = this.getReadScope(user);
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (q.include_deleted !== 'true') {
      conditions.push('d.deleted_at IS NULL');
    }

    if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(`d.employee_id = $${values.length}`);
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

    if (q.employee_id?.trim()) {
      values.push(q.employee_id.trim());
      conditions.push(`d.employee_id = $${values.length}`);
    }
    if (q.category_id?.trim()) {
      values.push(q.category_id.trim());
      conditions.push(`d.category_id = $${values.length}`);
    }
    if (q.classification?.trim()) {
      values.push(q.classification.trim().toUpperCase());
      conditions.push(`d.classification = $${values.length}`);
    }
    if (q.search?.trim()) {
      values.push(`%${q.search.trim()}%`);
      conditions.push(
        `(d.title ILIKE $${values.length} OR d.file_name ILIKE $${values.length} OR e.full_name ILIKE $${values.length} OR c.name ILIKE $${values.length})`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.db.query(
      `SELECT d.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(dept.department_name, '-') AS department_name,
         c.code AS category_code,
         c.name AS category_name
       FROM managed_documents d
       JOIN employees e ON e.id = d.employee_id
       LEFT JOIN departments dept ON dept.id = e.department_id
       JOIN document_categories c ON c.id = d.category_id
       ${where}
       ORDER BY d.created_at DESC`,
      values
    );

    return {
      success: true,
      data: res.rows.map((r) => this.mapManagedDocumentRow(r, user)),
    };
  }

  async uploadDocument(
    dto: UploadManagedDocumentDto,
    user: AuthenticatedUser | undefined,
    actor?: AuditActor
  ) {
    const empRes = await this.db.query('SELECT id FROM employees WHERE id = $1 LIMIT 1', [
      dto.employee_id,
    ]);
    if (empRes.rows.length === 0) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Karyawan tidak ditemukan.' });
    }

    const catRes = await this.db.query('SELECT * FROM document_categories WHERE id = $1 LIMIT 1', [
      dto.category_id,
    ]);
    const cat = catRes.rows[0];
    if (!cat) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Kategori dokumen tidak ditemukan.',
      });
    }

    if (!dto.title?.trim() || !dto.file_name?.trim()) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Judul dokumen dan berkas wajib diisi.',
      });
    }

    const lowerName = dto.file_name.toLowerCase();
    const sig = (dto.content_signature_hex ?? '').toUpperCase();
    if (dto.simulate_malware || lowerName.includes('eicar') || lowerName.includes('malware')) {
      throw new UnprocessableEntityException({
        code: 'MALWARE_DETECTED',
        message:
          'Berkas ditolak oleh pemindai keamanan: terindikasi konten berbahaya (BL-04-01).',
      });
    }
    if (
      sig.startsWith('4D5A') ||
      sig.startsWith('7F454C46') ||
      lowerName.endsWith('.exe') ||
      lowerName.endsWith('.bat') ||
      lowerName.endsWith('.sh')
    ) {
      throw new UnprocessableEntityException({
        code: 'CONTENT_VALIDATION_FAILED',
        message:
          'Berkas ditolak: isi file terdeteksi sebagai executable/skrip berbahaya, tidak sesuai tipe dokumen yang diizinkan (BL-04-01).',
      });
    }

    const verifiedMime = verifyMimeFromSignature(sig, dto.mime_type ?? '', lowerName);
    if (!verifiedMime) {
      throw new UnprocessableEntityException({
        code: 'CONTENT_VALIDATION_FAILED',
        message:
          'Berkas ditolak: magic bytes / isi berkas tidak cocok dengan ekstensi atau tipe MIME yang diizinkan (BL-04-01).',
      });
    }

    const classification = dto.classification ?? String(cat.default_classification);
    if (classification === 'RAHASIA' && (!dto.allowed_roles || dto.allowed_roles.length === 0)) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message:
          'Dokumen klasifikasi Rahasia wajib menentukan minimal satu peran yang ditunjuk (BL-04-02).',
      });
    }
    if (cat.requires_expiry && !dto.expiry_date) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: `Kategori ${String(cat.name)} mewajibkan tanggal kedaluwarsa.`,
      });
    }

    const id = randomUUID();
    const allowedRoles =
      classification === 'RAHASIA' ? dto.allowed_roles ?? ['Super Admin'] : [];
    const issueDate = dto.issue_date || new Date().toISOString().slice(0, 10);

    await this.db.query(
      `INSERT INTO managed_documents (
         id, employee_id, category_id, title, file_name, mime_type,
         verified_mime_type, file_size_bytes, classification, allowed_roles,
         scan_status, scan_message, issue_date, expiry_date,
         uploaded_by, uploaded_by_name
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'CLEAN', $11, $12::date, $13::date, $14, $15)`,
      [
        id,
        dto.employee_id,
        dto.category_id,
        dto.title.trim(),
        dto.file_name.trim(),
        dto.mime_type || verifiedMime,
        verifiedMime,
        Math.max(128, Number(dto.file_size_bytes || 1024)),
        classification,
        JSON.stringify(allowedRoles),
        `Terverifikasi aman (${verifiedMime})`,
        issueDate,
        dto.expiry_date || null,
        user?.id ?? null,
        user?.full_name ?? 'System',
      ]
    );

    const row = await this.fetchManagedDocumentRow(id);
    const created = this.mapManagedDocumentRow(row, user);
    await this.auditService.record({
      actor,
      action: 'UPLOAD_DOCUMENT',
      module: 'documents',
      entity_type: 'document',
      entity_id: id,
      previous_value: null,
      new_value: {
        title: created.title,
        classification: created.classification,
        verified_mime_type: created.verified_mime_type,
      },
    });
    return { success: true, data: created };
  }

  async openDocument(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    const row = await this.fetchManagedDocumentRow(id);
    if (!row) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Dokumen tidak ditemukan.' });
    }
    const hydrated = this.mapManagedDocumentRow(row, user);
    if (!hydrated.can_access) {
      await this.auditService.record({
        actor,
        action: 'ACCESS_DENIED_DOCUMENT',
        module: 'documents',
        entity_type: 'document',
        entity_id: id,
        previous_value: null,
        new_value: {
          classification: hydrated.classification,
          reason: hydrated.access_denied_reason,
        },
      });
      throw new ForbiddenException({
        code: 'DOCUMENT_ACCESS_DENIED',
        message:
          hydrated.access_denied_reason ?? 'Akses ditolak berdasarkan klasifikasi dokumen.',
      });
    }

    const shouldAudit =
      hydrated.classification === 'TERBATAS' || hydrated.classification === 'RAHASIA';
    let auditLogId: string | null = null;
    if (shouldAudit) {
      await this.auditService.record({
        actor,
        action: 'OPEN_SENSITIVE_DOCUMENT',
        module: 'documents',
        entity_type: 'document',
        entity_id: id,
        previous_value: null,
        new_value: {
          title: hydrated.title,
          classification: hydrated.classification,
          employee_id: hydrated.employee_id,
        },
      });
      const logRes = await this.db.query<{ id: string }>(
        `SELECT id FROM audit_logs
         WHERE entity_id = $1 AND action = 'OPEN_SENSITIVE_DOCUMENT'
         ORDER BY created_at DESC LIMIT 1`,
        [id]
      );
      auditLogId = logRes.rows[0]?.id ?? null;
    }

    return {
      success: true,
      data: {
        document: hydrated,
        preview_text: `Dokumen: ${hydrated.title}\nBerkas: ${hydrated.file_name} (${hydrated.verified_mime_type})\nKlasifikasi: ${hydrated.classification}\nStatus Pemindaian: ${hydrated.scan_status}\nKaryawan: ${hydrated.employee_name} (${hydrated.employee_number})`,
        audit_logged: shouldAudit,
        audit_log_id: auditLogId,
      },
    };
  }

  async downloadDocument(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    const row = await this.fetchManagedDocumentRow(id);
    if (!row || row.deleted_at) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Dokumen tidak ditemukan.' });
    }
    const hydrated = this.mapManagedDocumentRow(row, user);
    if (!hydrated.can_access) {
      await this.auditService.record({
        actor,
        action: 'DOWNLOAD_DENIED_DOCUMENT',
        module: 'documents',
        entity_type: 'document',
        entity_id: id,
        previous_value: null,
        new_value: { classification: hydrated.classification },
      });
      throw new ForbiddenException({
        code: 'DOCUMENT_ACCESS_DENIED',
        message: hydrated.access_denied_reason ?? 'Akses unduh ditolak.',
      });
    }

    if (hydrated.classification === 'TERBATAS' || hydrated.classification === 'RAHASIA') {
      await this.auditService.record({
        actor,
        action: 'DOWNLOAD_SENSITIVE_DOCUMENT',
        module: 'documents',
        entity_type: 'document',
        entity_id: id,
        previous_value: null,
        new_value: {
          title: hydrated.title,
          classification: hydrated.classification,
          employee_id: hydrated.employee_id,
        },
      });
    }

    const content = `HRIS Document Export\nTitle: ${hydrated.title}\nClassification: ${hydrated.classification}\nEmployee: ${hydrated.employee_name} (${hydrated.employee_number})\nVerified MIME: ${hydrated.verified_mime_type}\n`;
    return {
      fileName: hydrated.file_name,
      buffer: Buffer.from(content, 'utf-8'),
    };
  }

  async getExpiringDocuments(q: ExpiringQuery, user: AuthenticatedUser | undefined) {
    const withinDays = Number(q.days || '90');
    if (Number.isNaN(withinDays)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Parameter days tidak valid.' });
    }
    const scope = this.getReadScope(user);
    const conditions = ['d.deleted_at IS NULL', 'd.expiry_date IS NOT NULL'];
    const values: unknown[] = [];

    if (scope === 'OWN') {
      if (user?.employee_id) {
        values.push(user.employee_id);
        conditions.push(`d.employee_id = $${values.length}`);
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

    const res = await this.db.query(
      `SELECT d.*,
         e.employee_number,
         e.full_name AS employee_name,
         COALESCE(dept.department_name, '-') AS department_name,
         c.code AS category_code,
         c.name AS category_name
       FROM managed_documents d
       JOIN employees e ON e.id = d.employee_id
       LEFT JOIN departments dept ON dept.id = e.department_id
       JOIN document_categories c ON c.id = d.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.expiry_date ASC`,
      values
    );

    const hydrated = res.rows.map((r) => this.mapManagedDocumentRow(r, user));
    const categoryId = q.category_id?.trim() || '';
    const filtered = hydrated
      .filter((d) => (categoryId ? d.category_id === categoryId : true))
      .filter((d) => d.days_until_expiry !== null && d.days_until_expiry <= withinDays)
      .sort((a, b) => (a.days_until_expiry ?? 9999) - (b.days_until_expiry ?? 9999));

    return {
      success: true,
      data: {
        total_tracked: hydrated.length,
        expired_count: hydrated.filter((d) => (d.days_until_expiry ?? 1) < 0).length,
        within_30_days: hydrated.filter(
          (d) =>
            d.days_until_expiry !== null &&
            d.days_until_expiry >= 0 &&
            d.days_until_expiry <= 30
        ).length,
        within_60_days: hydrated.filter(
          (d) =>
            d.days_until_expiry !== null &&
            d.days_until_expiry > 30 &&
            d.days_until_expiry <= 60
        ).length,
        within_90_days: hydrated.filter(
          (d) =>
            d.days_until_expiry !== null &&
            d.days_until_expiry > 60 &&
            d.days_until_expiry <= 90
        ).length,
        items: filtered,
      },
    };
  }

  async remindDocument(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    const existing = await this.fetchManagedDocumentRow(id);
    if (!existing || existing.deleted_at) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Dokumen tidak ditemukan.' });
    }
    await this.db.query('UPDATE managed_documents SET last_reminded_at = NOW() WHERE id = $1', [id]);
    const updated = this.mapManagedDocumentRow(await this.fetchManagedDocumentRow(id), user);
    await this.auditService.record({
      actor,
      action: 'SEND_DOCUMENT_EXPIRY_REMINDER',
      module: 'documents',
      entity_type: 'document',
      entity_id: id,
      previous_value: null,
      new_value: {
        employee_id: updated.employee_id,
        title: updated.title,
        expiry_date: updated.expiry_date,
      },
    });
    return { success: true, data: updated };
  }

  async softDeleteDocument(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    const existing = await this.fetchManagedDocumentRow(id);
    if (!existing || existing.deleted_at) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Dokumen tidak ditemukan atau sudah dihapus lunak.',
      });
    }
    const retentionYears = Number(existing.retention_years ?? 5);
    const deletedBy = user?.full_name ?? 'System';
    await this.db.query(
      `UPDATE managed_documents
       SET deleted_at = NOW(),
           deleted_by = $1,
           retention_until = (CURRENT_DATE + ($2 * INTERVAL '1 year'))::date
       WHERE id = $3`,
      [deletedBy, retentionYears, id]
    );
    const updated = this.mapManagedDocumentRow(await this.fetchManagedDocumentRow(id), user);
    await this.auditService.record({
      actor,
      action: 'SOFT_DELETE_DOCUMENT',
      module: 'documents',
      entity_type: 'document',
      entity_id: id,
      previous_value: null,
      new_value: {
        title: updated.title,
        retention_until: updated.retention_until,
      },
    });
    return { success: true, data: updated };
  }

  async restoreDocument(id: string, user: AuthenticatedUser | undefined, actor?: AuditActor) {
    const existing = await this.fetchManagedDocumentRow(id);
    if (!existing) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Dokumen tidak ditemukan.' });
    }
    await this.db.query(
      `UPDATE managed_documents
       SET deleted_at = NULL,
           deleted_by = NULL,
           retention_until = NULL
       WHERE id = $1`,
      [id]
    );
    const updated = this.mapManagedDocumentRow(await this.fetchManagedDocumentRow(id), user);
    await this.auditService.record({
      actor,
      action: 'RESTORE_DOCUMENT',
      module: 'documents',
      entity_type: 'document',
      entity_id: id,
      previous_value: null,
      new_value: null,
    });
    return { success: true, data: updated };
  }
}
