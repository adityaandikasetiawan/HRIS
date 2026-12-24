CREATE TABLE IF NOT EXISTS contract_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version VARCHAR(50) NOT NULL UNIQUE,
  effective_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  regulatory_parameters JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employment_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_number VARCHAR(80) NOT NULL UNIQUE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  contract_type VARCHAR(30) NOT NULL
    CHECK (contract_type IN ('PKWT', 'PKWTT', 'PROBATION', 'INTERNSHIP', 'OUTSOURCE')),
  employment_type VARCHAR(30) NOT NULL
    CHECK (employment_type IN ('CONTRACT', 'PERMANENT', 'INTERNSHIP')),
  start_date DATE NOT NULL,
  end_date DATE,
  probation_end_date DATE,
  duration_months INT,
  extension_sequence INT NOT NULL DEFAULT 0,
  parent_contract_id UUID REFERENCES employment_contracts(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('DRAFT', 'ACTIVE', 'EXPIRING', 'EXPIRED', 'CLOSED')),
  policy_version VARCHAR(50) NOT NULL DEFAULT 'v2026.2',
  policy_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
  reminder_tier_sent INT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employment_contracts_employee_id ON employment_contracts (employee_id);
CREATE INDEX IF NOT EXISTS idx_employment_contracts_status ON employment_contracts (status);
CREATE INDEX IF NOT EXISTS idx_employment_contracts_end_date ON employment_contracts (end_date);

CREATE TABLE IF NOT EXISTS contract_reminder_configs (
  id VARCHAR(50) PRIMARY KEY,
  tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_code VARCHAR(60) NOT NULL UNIQUE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  transaction_type VARCHAR(30) NOT NULL
    CHECK (transaction_type IN ('MUTATION', 'PROMOTION', 'DEMOTION', 'STATUS_CHANGE', 'RENEWAL')),
  effective_date DATE NOT NULL,
  previous_employment_end_date DATE NOT NULL,
  previous_branch_name VARCHAR(150) NOT NULL DEFAULT '',
  previous_department_name VARCHAR(150) NOT NULL DEFAULT '',
  previous_position_name VARCHAR(150) NOT NULL DEFAULT '',
  previous_job_level_name VARCHAR(150) NOT NULL DEFAULT '',
  previous_employment_status VARCHAR(30) NOT NULL,
  new_branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  new_department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  new_position_id UUID NOT NULL REFERENCES positions(id) ON DELETE RESTRICT,
  new_job_level_id UUID NOT NULL REFERENCES job_levels(id) ON DELETE RESTRICT,
  new_employment_status VARCHAR(30) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  submitted_by VARCHAR(150) NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by VARCHAR(150),
  reviewed_at TIMESTAMPTZ,
  decision_notes TEXT,
  generated_sk_number VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_employment_transactions_employee_id ON employment_transactions (employee_id);
CREATE INDEX IF NOT EXISTS idx_employment_transactions_status ON employment_transactions (status);

CREATE TABLE IF NOT EXISTS decision_letter_formats (
  id VARCHAR(50) PRIMARY KEY,
  pattern VARCHAR(120) NOT NULL,
  next_sequence INT NOT NULL DEFAULT 1,
  sample_preview VARCHAR(120) NOT NULL,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS decision_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sk_number VARCHAR(100) NOT NULL UNIQUE,
  letter_type VARCHAR(30) NOT NULL
    CHECK (letter_type IN ('CONTRACT', 'RENEWAL', 'MUTATION', 'PROMOTION', 'DEMOTION', 'STATUS_CHANGE')),
  title VARCHAR(200) NOT NULL,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  source_reference VARCHAR(100),
  effective_date DATE NOT NULL,
  issued_date DATE NOT NULL,
  signatory_name VARCHAR(150) NOT NULL,
  signatory_title VARCHAR(150) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ISSUED'
    CHECK (status IN ('DRAFT', 'ISSUED', 'REVOKED')),
  summary TEXT NOT NULL,
  created_by VARCHAR(150) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_decision_letters_employee_id ON decision_letters (employee_id);

-- Initial default contract policy (idempotent)
INSERT INTO contract_policies (id, version, effective_date, is_active, rules, regulatory_parameters, updated_by)
VALUES
  (
    '97000000-0000-4000-8000-000000000002',
    'v2026.2',
    '2026-07-01',
    TRUE,
    '[
      {"contract_type":"PKWT","max_duration_months":24,"max_extensions":2,"probation_max_months":0,"enforcement_mode":"BLOCK","notes":"PKWT dilarang mencantumkan masa percobaan; akumulasi maksimal mengikuti regulasi."},
      {"contract_type":"PKWTT","max_duration_months":null,"max_extensions":null,"probation_max_months":3,"enforcement_mode":"BLOCK","notes":"Masa percobaan PKWTT maksimal 3 bulan."},
      {"contract_type":"PROBATION","max_duration_months":3,"max_extensions":0,"probation_max_months":3,"enforcement_mode":"BLOCK","notes":"Kontrak masa percobaan maksimal 3 bulan tanpa perpanjangan."},
      {"contract_type":"INTERNSHIP","max_duration_months":12,"max_extensions":1,"probation_max_months":0,"enforcement_mode":"WARN","notes":"Program pemagangan maksimal 12 bulan dengan peringatan jika diperpanjang."},
      {"contract_type":"OUTSOURCE","max_duration_months":12,"max_extensions":2,"probation_max_months":0,"enforcement_mode":"WARN","notes":"Alih daya mengikuti perjanjian kerja sama vendor."}
    ]'::jsonb,
    '[
      {"key":"uu27_2026_pkwt_max_total_months","label":"Batas Akumulasi Total PKWT (Bulan)","regulation_ref":"UU 27/2026 — Menunggu PP Turunan","value":"60","status":"PENDING_DERIVATIVE","updated_at":"2026-11-15T09:00:00Z"},
      {"key":"uu27_2026_pkwt_compensation_formula","label":"Rumus Uang Kompensasi Akhir PKWT","regulation_ref":"UU 27/2026 — Menunggu PP Turunan","value":"(masa_kerja_bulan / 12) * 1_bulan_upah","status":"PENDING_DERIVATIVE","updated_at":"2026-11-15T09:00:00Z"},
      {"key":"uu27_2026_outsourcing_job_scope","label":"Cakupan Jenis Pekerjaan Alih Daya","regulation_ref":"UU 27/2026 — Menunggu PP Turunan","value":"NON_CORE_AND_SPECIFIED","status":"PENDING_DERIVATIVE","updated_at":"2026-11-15T09:00:00Z"}
    ]'::jsonb,
    'System Super Admin'
  )
ON CONFLICT (version) DO NOTHING;

-- Initial default reminder config (idempotent)
INSERT INTO contract_reminder_configs (id, tiers, updated_by)
VALUES
  (
    'default',
    '[
      {"days_before":90,"label":"T-90 · Perencanaan Awal","channels":["IN_APP","EMAIL"],"recipients":["HR_ADMIN"],"enabled":true},
      {"days_before":60,"label":"T-60 · Evaluasi Atasan","channels":["IN_APP","EMAIL"],"recipients":["HR_ADMIN","DIRECT_MANAGER"],"enabled":true},
      {"days_before":30,"label":"T-30 · Keputusan Perpanjangan / Konversi","channels":["IN_APP","EMAIL","WHATSAPP"],"recipients":["HR_ADMIN","DIRECT_MANAGER"],"enabled":true},
      {"days_before":14,"label":"T-14 · Eskalasi Mendesak","channels":["IN_APP","EMAIL","WHATSAPP"],"recipients":["HR_ADMIN","DIRECT_MANAGER","EMPLOYEE"],"enabled":true}
    ]'::jsonb,
    'System Super Admin'
  )
ON CONFLICT (id) DO NOTHING;

-- Initial default SK format (idempotent)
INSERT INTO decision_letter_formats (id, pattern, next_sequence, sample_preview, updated_by)
VALUES
  ('default', 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}', 1, 'SK/PROM/2026/12/0001', 'System Super Admin')
ON CONFLICT (id) DO NOTHING;
