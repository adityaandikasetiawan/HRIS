-- Employees module tables and seed data

CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  employee_number VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  preferred_name VARCHAR(100),
  gender VARCHAR(20),
  place_of_birth VARCHAR(100),
  date_of_birth DATE,
  marital_status VARCHAR(30),
  nationality VARCHAR(80),
  personal_email TEXT,
  company_email TEXT,
  phone_number TEXT,
  phone_number_hash VARCHAR(64),
  join_date DATE NOT NULL,
  employment_type VARCHAR(30) NOT NULL,
  employment_status VARCHAR(30) NOT NULL,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  division_id UUID REFERENCES divisions(id) ON DELETE SET NULL,
  position_id UUID NOT NULL REFERENCES positions(id) ON DELETE RESTRICT,
  job_level_id UUID NOT NULL REFERENCES job_levels(id) ON DELETE RESTRICT,
  direct_manager_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  contract_start_date DATE,
  contract_end_date DATE,
  probation_end_date DATE,
  nik TEXT,
  nik_hash VARCHAR(64),
  npwp TEXT,
  npwp_hash VARCHAR(64),
  bpjs_kesehatan TEXT,
  bpjs_ketenagakerjaan TEXT,
  bank_name TEXT,
  bank_account_number TEXT,
  bank_account_holder TEXT,
  photo_data BYTEA,
  photo_mime VARCHAR(100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_branch ON employees(branch_id);
CREATE INDEX IF NOT EXISTS idx_employees_user ON employees(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_nik_hash ON employees(nik_hash) WHERE nik_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_npwp_hash ON employees(npwp_hash) WHERE npwp_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_phone_number_hash ON employees(phone_number_hash) WHERE phone_number_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS employee_family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  relationship VARCHAR(50) NOT NULL,
  date_of_birth DATE,
  is_dependent BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employee_family_emp ON employee_family_members(employee_id);

CREATE TABLE IF NOT EXISTS employee_change_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL',
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sensitive_changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  non_sensitive_changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  applied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emp_change_req_emp ON employee_change_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_emp_change_req_status ON employee_change_requests(status, effective_date);

-- Grant employee.update (OWN scope) to EMPLOYEE so self-service updates enter HRM approval queue (AC-02)
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'OWN'
FROM roles r
JOIN permissions p ON p.code = 'employee.update'
WHERE r.code = 'EMPLOYEE'
ON CONFLICT (role_id, permission_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS employee_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  address_type VARCHAR(40) NOT NULL DEFAULT 'CURRENT',
  street_address TEXT NOT NULL,
  city VARCHAR(100),
  province VARCHAR(100),
  postal_code VARCHAR(20),
  country VARCHAR(80) DEFAULT 'Indonesia',
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  contact_type VARCHAR(40) NOT NULL DEFAULT 'EMERGENCY',
  contact_name VARCHAR(150) NOT NULL,
  relationship VARCHAR(80),
  phone_number TEXT NOT NULL,
  email TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  contract_number VARCHAR(80),
  employment_type VARCHAR(30) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  probation_end_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,
  title VARCHAR(150) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  file_data BYTEA,
  notes TEXT,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  change_type VARCHAR(50) NOT NULL,
  effective_date DATE NOT NULL,
  previous_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  division_id UUID REFERENCES divisions(id) ON DELETE SET NULL,
  position_id UUID REFERENCES positions(id) ON DELETE SET NULL,
  job_level_id UUID REFERENCES job_levels(id) ON DELETE SET NULL,
  direct_manager_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  employment_type VARCHAR(30),
  employment_status VARCHAR(30),
  reason TEXT,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Align seeded users department_id with seeded departments UUIDs
UPDATE users SET department_id = '50000000-0000-4000-8000-000000000002'
WHERE id = '90000000-0000-4000-8000-000000000002' AND department_id = '40000000-0000-4000-8000-000000000002';

UPDATE users SET department_id = '50000000-0000-4000-8000-000000000001'
WHERE id IN ('90000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000004')
  AND department_id = '40000000-0000-4000-8000-000000000001';

-- Seed initial employees
INSERT INTO employees (
  id, user_id, employee_number, full_name, preferred_name, gender, place_of_birth, date_of_birth,
  marital_status, nationality, personal_email, company_email, phone_number, npwp, join_date,
  employment_type, employment_status, branch_id, department_id, division_id, position_id,
  job_level_id, direct_manager_id, is_active
) VALUES
  (
    '80000000-0000-4000-8000-000000000001', '90000000-0000-4000-8000-000000000003',
    '20230201090001', 'Budi Santoso', 'Budi', 'MALE', 'Surabaya', '1988-05-14',
    'MARRIED', 'Indonesia',
    'budi.personal@mail.com', 'budi.santoso@company.local', '081230000001', '091234567001001',
    '2023-02-01',
    'PERMANENT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000003',
    '70000000-0000-4000-8000-000000000004', NULL, TRUE
  ),
  (
    '80000000-0000-4000-8000-000000000002', '90000000-0000-4000-8000-000000000002',
    '20230410090002', 'Nadia Kusuma', 'Nadia', 'FEMALE', 'Jakarta', '1990-08-22',
    'MARRIED', 'Indonesia',
    'nadia.personal@mail.com', 'hr.manager@company.local', '081230000002', '091234567001002',
    '2023-04-10',
    'PERMANENT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002',
    '60000000-0000-4000-8000-000000000003', '75000000-0000-4000-8000-000000000004',
    '70000000-0000-4000-8000-000000000004', NULL, TRUE
  ),
  (
    '80000000-0000-4000-8000-000000000003', '90000000-0000-4000-8000-000000000004',
    '20240115090003', 'Rina Wijaya', 'Rina', 'FEMALE', 'Bandung', '1994-11-03',
    'SINGLE', 'Indonesia',
    'rina.personal@mail.com', 'employee@company.local', '081230000003', '091234567001003',
    '2024-01-15',
    'PERMANENT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000002', '75000000-0000-4000-8000-000000000002',
    '70000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000001', TRUE
  ),
  (
    '80000000-0000-4000-8000-000000000004', NULL,
    '20240601090004', 'Dimas Pratama', 'Dimas', 'MALE', 'Yogyakarta', '1995-03-19',
    'SINGLE', 'Indonesia',
    'dimas.pratama@mail.com', 'dimas.pratama@company.local', '081230000004', '091234567001004',
    '2024-06-01',
    'PERMANENT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000001', TRUE
  ),
  (
    '80000000-0000-4000-8000-000000000005', NULL,
    '20250501090005', 'Siti Rahmawati', 'Siti', 'FEMALE', 'Semarang', '1996-07-27',
    'SINGLE', 'Indonesia',
    'siti.rahmawati@mail.com', 'siti.rahmawati@company.local', '081230000005', '091234567001005',
    '2025-05-01',
    'PERMANENT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000004',
    NULL, '75000000-0000-4000-8000-000000000006',
    '70000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000002', TRUE
  ),
  (
    '80000000-0000-4000-8000-000000000006', NULL,
    '20240901090006', 'Andi Kurniawan', 'Andi', 'MALE', 'Malang', '1993-09-12',
    'MARRIED', 'Indonesia',
    'andi.kurniawan@mail.com', 'andi.kurniawan@company.local', '081230000006', '091234567001006',
    '2024-09-01',
    'CONTRACT', 'ACTIVE',
    '40000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000003',
    '60000000-0000-4000-8000-000000000004', '75000000-0000-4000-8000-000000000005',
    '70000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000002', TRUE
  )
ON CONFLICT (employee_number) DO NOTHING;

INSERT INTO employee_history (
  id, employee_id, change_type, effective_date, previous_values, new_values,
  branch_id, department_id, division_id, position_id, job_level_id,
  employment_type, employment_status, reason, changed_by
)
SELECT
  gen_random_uuid(),
  e.id,
  'HIRE',
  e.join_date,
  '{}'::jsonb,
  jsonb_build_object(
    'employee_number', e.employee_number,
    'employment_type', e.employment_type,
    'employment_status', e.employment_status
  ),
  e.branch_id, e.department_id, e.division_id, e.position_id, e.job_level_id,
  e.employment_type, e.employment_status,
  'Initial onboarding record',
  '90000000-0000-4000-8000-000000000001'
FROM employees e
WHERE NOT EXISTS (
  SELECT 1 FROM employee_history eh WHERE eh.employee_id = e.id
);
