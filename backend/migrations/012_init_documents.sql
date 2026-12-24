CREATE TABLE IF NOT EXISTS document_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  default_classification VARCHAR(20) NOT NULL DEFAULT 'UMUM'
    CHECK (default_classification IN ('UMUM', 'TERBATAS', 'RAHASIA')),
  retention_years INT NOT NULL DEFAULT 5 CHECK (retention_years >= 1),
  requires_expiry BOOLEAN NOT NULL DEFAULT FALSE,
  allowed_mime_types JSONB NOT NULL DEFAULT '["application/pdf","image/jpeg","image/png"]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS managed_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES document_categories(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  verified_mime_type VARCHAR(120) NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  classification VARCHAR(20) NOT NULL DEFAULT 'UMUM'
    CHECK (classification IN ('UMUM', 'TERBATAS', 'RAHASIA')),
  allowed_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  scan_status VARCHAR(20) NOT NULL DEFAULT 'CLEAN'
    CHECK (scan_status IN ('PENDING', 'CLEAN', 'REJECTED')),
  scan_message TEXT NOT NULL DEFAULT '',
  issue_date DATE,
  expiry_date DATE,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  uploaded_by_name VARCHAR(150) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  deleted_by VARCHAR(150),
  retention_until DATE,
  last_reminded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_managed_documents_employee_id ON managed_documents (employee_id);
CREATE INDEX IF NOT EXISTS idx_managed_documents_category_id ON managed_documents (category_id);
CREATE INDEX IF NOT EXISTS idx_managed_documents_expiry_date ON managed_documents (expiry_date);
CREATE INDEX IF NOT EXISTS idx_managed_documents_deleted_at ON managed_documents (deleted_at);

CREATE TABLE IF NOT EXISTS letter_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'SK'
    CHECK (category IN ('SK', 'CONTRACT', 'CERTIFICATE', 'WARNING', 'OTHER')),
  description TEXT NOT NULL DEFAULT '',
  current_version INT NOT NULL DEFAULT 1,
  body_template TEXT NOT NULL,
  placeholders JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS letter_template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES letter_templates(id) ON DELETE CASCADE,
  version INT NOT NULL,
  body_template TEXT NOT NULL,
  placeholders JSONB NOT NULL DEFAULT '[]'::jsonb,
  change_note TEXT NOT NULL DEFAULT '',
  created_by VARCHAR(150) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, version)
);

CREATE TABLE IF NOT EXISTS generated_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_number VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  template_id UUID NOT NULL REFERENCES letter_templates(id) ON DELETE RESTRICT,
  template_code VARCHAR(50) NOT NULL,
  template_name VARCHAR(150) NOT NULL,
  template_version INT NOT NULL,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  issued_date DATE NOT NULL,
  effective_date DATE,
  classification VARCHAR(20) NOT NULL DEFAULT 'TERBATAS'
    CHECK (classification IN ('UMUM', 'TERBATAS', 'RAHASIA')),
  rendered_content TEXT NOT NULL,
  data_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by VARCHAR(150) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_generated_letters_employee_id ON generated_letters (employee_id);
CREATE INDEX IF NOT EXISTS idx_generated_letters_template_id ON generated_letters (template_id);

-- Initial default document categories (idempotent)
INSERT INTO document_categories (id, code, name, description, default_classification, retention_years, requires_expiry, allowed_mime_types)
VALUES
  ('96000000-0000-4000-8000-000000000001', 'KTP', 'KTP / Identitas Pribadi', 'Kartu Tanda Penduduk atau paspor karyawan', 'TERBATAS', 10, FALSE, '["application/pdf","image/jpeg","image/png"]'::jsonb),
  ('96000000-0000-4000-8000-000000000002', 'KONTRAK', 'Kontrak Kerja (PKWT/PKWTT)', 'Perjanjian kerja karyawan dan adendum', 'RAHASIA', 10, TRUE, '["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]'::jsonb),
  ('96000000-0000-4000-8000-000000000003', 'SERTIFIKAT', 'Sertifikat Kompetensi & K3', 'Sertifikasi keahlian, lisensi, dan pelatihan', 'UMUM', 5, TRUE, '["application/pdf","image/jpeg","image/png"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- Initial default letter template (idempotent)
INSERT INTO letter_templates (id, code, name, category, description, current_version, body_template, placeholders, updated_by)
VALUES
  (
    '96200000-0000-4000-8000-000000000001',
    'SK-KERJA',
    'Surat Keterangan Kerja',
    'CERTIFICATE',
    'Surat keterangan aktif bekerja untuk keperluan administrasi karyawan',
    1,
    E'SURAT KETERANGAN KERJA\n\nDengan ini menerangkan bahwa:\nNama: {{employee_name}}\nNIK Karyawan: {{employee_number}}\nDepartemen: {{department_name}}\nJabatan: {{position_name}}\n\nAdalah benar karyawan aktif terhitung sejak tanggal efektif {{effective_date}}.\n\nDiterbitkan pada {{issued_date}}.',
    '["employee_name","employee_number","department_name","position_name","effective_date","issued_date"]'::jsonb,
    'System Super Admin'
  )
ON CONFLICT (code) DO NOTHING;

INSERT INTO letter_template_versions (template_id, version, body_template, placeholders, change_note, created_by)
SELECT id, 1, body_template, placeholders, 'Versi awal template', 'System Super Admin'
FROM letter_templates
WHERE code = 'SK-KERJA'
ON CONFLICT (template_id, version) DO NOTHING;
