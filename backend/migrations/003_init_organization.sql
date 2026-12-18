-- Organization Management Schema & Seed Data

CREATE TABLE IF NOT EXISTS branches (
  id UUID PRIMARY KEY,
  branch_code VARCHAR(50) NOT NULL UNIQUE,
  branch_name VARCHAR(150) NOT NULL,
  address TEXT,
  city VARCHAR(100),
  province VARCHAR(100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY,
  department_code VARCHAR(50) NOT NULL UNIQUE,
  department_name VARCHAR(150) NOT NULL,
  description TEXT,
  head_of_department_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS divisions (
  id UUID PRIMARY KEY,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  division_code VARCHAR(50) NOT NULL UNIQUE,
  division_name VARCHAR(150) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_divisions_department_id ON divisions (department_id);

CREATE TABLE IF NOT EXISTS job_levels (
  id UUID PRIMARY KEY,
  level_code VARCHAR(50) NOT NULL UNIQUE,
  level_name VARCHAR(150) NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS positions (
  id UUID PRIMARY KEY,
  position_code VARCHAR(50) NOT NULL UNIQUE,
  position_name VARCHAR(150) NOT NULL,
  job_level_id UUID NOT NULL REFERENCES job_levels(id) ON DELETE RESTRICT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_positions_job_level_id ON positions (job_level_id);

-- Seed Branches
INSERT INTO branches (id, branch_code, branch_name, address, city, province, is_active) VALUES
  ('40000000-0000-4000-8000-000000000001', 'JKT-HQ', 'Jakarta Head Office', 'Jl. Jend. Sudirman Kav. 52-53', 'Jakarta Selatan', 'DKI Jakarta', TRUE),
  ('40000000-0000-4000-8000-000000000002', 'BDG-TECH', 'Bandung Tech Hub', 'Jl. Dago No. 88', 'Bandung', 'Jawa Barat', TRUE),
  ('40000000-0000-4000-8000-000000000003', 'SBY-OPS', 'Surabaya Operations', 'Jl. Basuki Rahmat No. 12', 'Surabaya', 'Jawa Timur', TRUE)
ON CONFLICT (branch_code) DO NOTHING;

-- Seed Departments
INSERT INTO departments (id, department_code, department_name, description, head_of_department_id, is_active) VALUES
  ('50000000-0000-4000-8000-000000000001', 'ENG', 'Engineering', 'Software architecture, platform, and product engineering', '80000000-0000-4000-8000-000000000001', TRUE),
  ('50000000-0000-4000-8000-000000000002', 'HR', 'Human Resources', 'People operations, talent acquisition, and compliance', '80000000-0000-4000-8000-000000000002', TRUE),
  ('50000000-0000-4000-8000-000000000003', 'FIN', 'Finance & Payroll', 'Accounting, budgeting, and payroll administration', NULL, TRUE),
  ('50000000-0000-4000-8000-000000000004', 'OPS', 'Operations', 'Business operations, logistics, and workplace facilities', NULL, TRUE),
  ('50000000-0000-4000-8000-000000000005', 'SALES', 'Sales & Marketing', 'Enterprise growth, partnerships, and brand marketing', NULL, TRUE)
ON CONFLICT (department_code) DO NOTHING;

-- Seed Divisions
INSERT INTO divisions (id, department_id, division_code, division_name, description, is_active) VALUES
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'PLAT', 'Platform Engineering', 'Core infrastructure, cloud, and security engineering', TRUE),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', 'PROD', 'Product Engineering', 'Customer-facing web and mobile applications', TRUE),
  ('60000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000002', 'TA', 'Talent Acquisition', 'Recruiting, employer branding, and onboarding', TRUE),
  ('60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000003', 'PAY', 'Payroll & Compensation', 'Monthly payroll runs and statutory reporting', TRUE)
ON CONFLICT (division_code) DO NOTHING;

-- Seed Job Levels
INSERT INTO job_levels (id, level_code, level_name, description, sort_order, is_active) VALUES
  ('70000000-0000-4000-8000-000000000001', 'L1', 'Junior / Associate', 'Entry-level individual contributor', 1, TRUE),
  ('70000000-0000-4000-8000-000000000002', 'L2', 'Mid-Level', 'Independent contributor', 2, TRUE),
  ('70000000-0000-4000-8000-000000000003', 'L3', 'Senior', 'Senior specialist or technical lead', 3, TRUE),
  ('70000000-0000-4000-8000-000000000004', 'L4', 'Manager / Lead', 'People or functional team manager', 4, TRUE),
  ('70000000-0000-4000-8000-000000000005', 'L5', 'Director / VP', 'Executive department leadership', 5, TRUE)
ON CONFLICT (level_code) DO NOTHING;

-- Seed Positions
INSERT INTO positions (id, position_code, position_name, job_level_id, description, is_active) VALUES
  ('75000000-0000-4000-8000-000000000001', 'SWE', 'Software Engineer', '70000000-0000-4000-8000-000000000002', 'Full-stack software development', TRUE),
  ('75000000-0000-4000-8000-000000000002', 'SR-SWE', 'Senior Software Engineer', '70000000-0000-4000-8000-000000000003', 'Senior architecture and mentoring', TRUE),
  ('75000000-0000-4000-8000-000000000003', 'ENG-MGR', 'Engineering Manager', '70000000-0000-4000-8000-000000000004', 'Leads engineering squads', TRUE),
  ('75000000-0000-4000-8000-000000000004', 'HR-MGR', 'HR Manager', '70000000-0000-4000-8000-000000000004', 'Leads HR operations and policy', TRUE),
  ('75000000-0000-4000-8000-000000000005', 'PAY-OFF', 'Payroll Officer', '70000000-0000-4000-8000-000000000002', 'Payroll processing and tax compliance', TRUE),
  ('75000000-0000-4000-8000-000000000006', 'OPS-SPEC', 'Operations Specialist', '70000000-0000-4000-8000-000000000002', 'Daily workplace and vendor operations', TRUE)
ON CONFLICT (position_code) DO NOTHING;
