CREATE TABLE IF NOT EXISTS shift_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10) NOT NULL,
  break_minutes INT NOT NULL DEFAULT 60,
  work_hours NUMERIC(5,2) NOT NULL DEFAULT 8,
  is_overnight BOOLEAN NOT NULL DEFAULT FALSE,
  grace_period_minutes INT NOT NULL DEFAULT 10,
  color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shift_policies (
  id VARCHAR(50) PRIMARY KEY,
  max_consecutive_hours INT NOT NULL DEFAULT 12,
  max_consecutive_days INT NOT NULL DEFAULT 6,
  min_rest_hours_between_shifts INT NOT NULL DEFAULT 11,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workday_rules (
  id VARCHAR(50) PRIMARY KEY,
  pattern VARCHAR(30) NOT NULL DEFAULT 'MON_FRI',
  working_days JSONB NOT NULL DEFAULT '["MON","TUE","WED","THU","FRI"]'::jsonb,
  standard_hours_per_day NUMERIC(4,2) NOT NULL DEFAULT 8,
  holiday_overtime_multiplier NUMERIC(4,2) NOT NULL DEFAULT 2,
  exclude_holidays_from_leave BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by VARCHAR(150) NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locked_periods (
  period VARCHAR(10) PRIMARY KEY,
  label VARCHAR(100) NOT NULL,
  locked_by VARCHAR(150) NOT NULL DEFAULT '',
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  type VARCHAR(30) NOT NULL DEFAULT 'COMPANY'
    CHECK (type IN ('NATIONAL', 'JOINT_LEAVE', 'COMPANY')),
  applies_to_leave BOOLEAN NOT NULL DEFAULT TRUE,
  applies_to_overtime BOOLEAN NOT NULL DEFAULT TRUE,
  applies_to_workday BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_holidays_date ON holidays (holiday_date);

CREATE TABLE IF NOT EXISTS roster_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  shift_id UUID NOT NULL REFERENCES shift_definitions(id) ON DELETE RESTRICT,
  consecutive_hours_warning BOOLEAN NOT NULL DEFAULT FALSE,
  warning_message TEXT,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, work_date)
);

CREATE INDEX IF NOT EXISTS idx_roster_assignments_work_date ON roster_assignments (work_date);
CREATE INDEX IF NOT EXISTS idx_roster_assignments_employee_id ON roster_assignments (employee_id);

CREATE TABLE IF NOT EXISTS shift_swap_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  requester_roster_id UUID NOT NULL REFERENCES roster_assignments(id) ON DELETE CASCADE,
  target_employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  target_roster_id UUID NOT NULL REFERENCES roster_assignments(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_name VARCHAR(150),
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shift_swap_requests_status ON shift_swap_requests (status);

-- Initial default shift policy & workday rules (idempotent)
INSERT INTO shift_policies (id, max_consecutive_hours, max_consecutive_days, min_rest_hours_between_shifts, updated_by)
VALUES ('default', 12, 6, 11, 'System Super Admin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO workday_rules (id, pattern, working_days, standard_hours_per_day, holiday_overtime_multiplier, exclude_holidays_from_leave, updated_by)
VALUES ('default', 'MON_FRI', '["MON","TUE","WED","THU","FRI"]'::jsonb, 8, 2, TRUE, 'System Super Admin')
ON CONFLICT (id) DO NOTHING;

-- Initial default shift definitions (idempotent)
INSERT INTO shift_definitions (id, code, name, start_time, end_time, break_minutes, work_hours, is_overnight, grace_period_minutes, color, is_active, description)
VALUES
  ('98000000-0000-4000-8000-000000000001', 'REG-PAGI', 'Regular Pagi', '08:00', '17:00', 60, 8, FALSE, 10, '#2563EB', TRUE, 'Shift kantor reguler Senin–Jumat'),
  ('98000000-0000-4000-8000-000000000002', 'SHIFT-SIANG', 'Shift Siang', '13:00', '22:00', 60, 8, FALSE, 10, '#0EA5E9', TRUE, 'Shift operasional siang'),
  ('98000000-0000-4000-8000-000000000003', 'SHIFT-MALAM', 'Shift Malam', '22:00', '07:00', 60, 8, TRUE, 10, '#7C3AED', TRUE, 'Shift operasional malam lintas hari')
ON CONFLICT (code) DO NOTHING;
