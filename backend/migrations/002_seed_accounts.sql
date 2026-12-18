-- Seed Default Roles, Permissions, and Accounts (Super Admin, HR Manager, Dept Manager, Employee)
-- Default password for all seeded accounts: ChangeMe!12345

INSERT INTO permissions (id, module, action, code, description) VALUES
  ('10000000-0000-4000-8000-000000000001', 'dashboard', 'read', 'dashboard.read', 'View HR dashboard summary and analytics'),
  ('10000000-0000-4000-8000-000000000002', 'user', 'read', 'user.read', 'View user accounts'),
  ('10000000-0000-4000-8000-000000000003', 'user', 'create', 'user.create', 'Create user accounts'),
  ('10000000-0000-4000-8000-000000000004', 'user', 'update', 'user.update', 'Update user accounts, roles, and active status'),
  ('10000000-0000-4000-8000-000000000005', 'role', 'read', 'role.read', 'View RBAC roles'),
  ('10000000-0000-4000-8000-000000000006', 'role', 'create', 'role.create', 'Create RBAC roles'),
  ('10000000-0000-4000-8000-000000000007', 'role', 'update', 'role.update', 'Update RBAC roles'),
  ('10000000-0000-4000-8000-000000000008', 'permission', 'read', 'permission.read', 'View available permissions'),
  ('10000000-0000-4000-8000-000000000009', 'permission', 'assign', 'permission.assign', 'Assign permissions and data scopes to roles'),
  ('10000000-0000-4000-8000-000000000010', 'organization', 'read', 'organization.read', 'View branches, departments, divisions, positions, and job levels'),
  ('10000000-0000-4000-8000-000000000011', 'organization', 'create', 'organization.create', 'Create organizational records'),
  ('10000000-0000-4000-8000-000000000012', 'organization', 'update', 'organization.update', 'Update organizational records'),
  ('10000000-0000-4000-8000-000000000013', 'organization', 'delete', 'organization.delete', 'Delete unreferenced organizational records'),
  ('10000000-0000-4000-8000-000000000014', 'employee', 'read', 'employee.read', 'View employee profiles and history'),
  ('10000000-0000-4000-8000-000000000015', 'employee', 'create', 'employee.create', 'Create employee records'),
  ('10000000-0000-4000-8000-000000000016', 'employee', 'update', 'employee.update', 'Edit employee profiles and employment placement'),
  ('10000000-0000-4000-8000-000000000017', 'employee', 'export', 'employee.export', 'Export employee directory CSV'),
  ('10000000-0000-4000-8000-000000000018', 'employee', 'status', 'employee.status', 'Activate or deactivate employee records'),
  ('10000000-0000-4000-8000-000000000019', 'employee_document', 'read', 'employee_document.read', 'View and download employee documents'),
  ('10000000-0000-4000-8000-000000000020', 'employee_document', 'create', 'employee_document.create', 'Upload employee documents'),
  ('10000000-0000-4000-8000-000000000021', 'employee_document', 'delete', 'employee_document.delete', 'Remove employee documents'),
  ('10000000-0000-4000-8000-000000000022', 'audit', 'read', 'audit.read', 'View immutable audit logs'),
  ('10000000-0000-4000-8000-000000000023', 'attendance', 'read', 'attendance.read', 'View employee attendance records and daily logs'),
  ('10000000-0000-4000-8000-000000000024', 'attendance', 'create', 'attendance.create', 'Clock in/out and record attendance entries'),
  ('10000000-0000-4000-8000-000000000025', 'attendance', 'update', 'attendance.update', 'Adjust and correct employee attendance records'),
  ('10000000-0000-4000-8000-000000000026', 'leave', 'read', 'leave.read', 'View leave requests and employee leave balances'),
  ('10000000-0000-4000-8000-000000000027', 'leave', 'create', 'leave.create', 'Submit leave requests'),
  ('10000000-0000-4000-8000-000000000028', 'leave', 'approve', 'leave.approve', 'Approve or reject employee leave requests'),
  ('10000000-0000-4000-8000-000000000029', 'payroll', 'read', 'payroll.read', 'View payroll runs and payslips'),
  ('10000000-0000-4000-8000-000000000030', 'payroll', 'create', 'payroll.create', 'Generate and adjust monthly payroll'),
  ('10000000-0000-4000-8000-000000000031', 'payroll', 'approve', 'payroll.approve', 'Approve payroll and mark salaries as paid'),
  ('10000000-0000-4000-8000-000000000032', 'reimbursement', 'read', 'reimbursement.read', 'View expense reimbursement claims'),
  ('10000000-0000-4000-8000-000000000033', 'reimbursement', 'create', 'reimbursement.create', 'Submit expense reimbursement claims'),
  ('10000000-0000-4000-8000-000000000034', 'reimbursement', 'approve', 'reimbursement.approve', 'Approve, reject, or disburse reimbursement claims'),
  ('10000000-0000-4000-8000-000000000035', 'overtime', 'read', 'overtime.read', 'View employee overtime requests'),
  ('10000000-0000-4000-8000-000000000036', 'overtime', 'create', 'overtime.create', 'Submit overtime requests'),
  ('10000000-0000-4000-8000-000000000037', 'overtime', 'approve', 'overtime.approve', 'Approve or reject employee overtime requests'),
  ('10000000-0000-4000-8000-000000000038', 'asset', 'read', 'asset.read', 'View company inventory assets and assignments'),
  ('10000000-0000-4000-8000-000000000039', 'asset', 'create', 'asset.create', 'Register new inventory assets'),
  ('10000000-0000-4000-8000-000000000040', 'asset', 'update', 'asset.update', 'Assign, return, or update inventory assets'),
  ('10000000-0000-4000-8000-000000000041', 'task', 'read', 'task.read', 'View team and personal tasks'),
  ('10000000-0000-4000-8000-000000000042', 'task', 'create', 'task.create', 'Create and assign new tasks'),
  ('10000000-0000-4000-8000-000000000043', 'task', 'update', 'task.update', 'Update task status, priority, or details')
ON CONFLICT (code) DO NOTHING;

INSERT INTO roles (id, code, name, description, is_system, is_active) VALUES
  ('20000000-0000-4000-8000-000000000001', 'SUPER_ADMIN', 'Super Admin', 'Full unrestricted system and HR access', TRUE, TRUE),
  ('20000000-0000-4000-8000-000000000003', 'HR_MANAGER', 'HR Manager', 'Manage organization, employees, attendance, leave, and approvals', TRUE, TRUE),
  ('20000000-0000-4000-8000-000000000004', 'DEPARTMENT_MANAGER', 'Department Manager', 'Department-scoped team visibility and request approvals', TRUE, TRUE),
  ('20000000-0000-4000-8000-000000000005', 'EMPLOYEE', 'Employee', 'Self-service access to own profile, attendance, leave, claims, and tasks', TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Super Admin: all permissions with ALL scope
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT '20000000-0000-4000-8000-000000000001', id, 'ALL'
FROM permissions
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- HR Manager permissions
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT '20000000-0000-4000-8000-000000000003', id, 'ALL'
FROM permissions
WHERE code IN (
  'dashboard.read',
  'organization.read', 'organization.create', 'organization.update',
  'employee.read', 'employee.create', 'employee.update', 'employee.export', 'employee.status',
  'employee_document.read', 'employee_document.create',
  'attendance.read', 'attendance.create', 'attendance.update',
  'leave.read', 'leave.create', 'leave.approve',
  'payroll.read',
  'reimbursement.read', 'reimbursement.create', 'reimbursement.approve',
  'overtime.read', 'overtime.create', 'overtime.approve',
  'asset.read', 'asset.create', 'asset.update',
  'task.read', 'task.create', 'task.update',
  'audit.read'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Department Manager permissions
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT '20000000-0000-4000-8000-000000000004', id,
  CASE
    WHEN code = 'organization.read' THEN 'ALL'
    WHEN code IN ('leave.create', 'payroll.read', 'reimbursement.create', 'overtime.create') THEN 'OWN'
    ELSE 'DEPARTMENT'
  END
FROM permissions
WHERE code IN (
  'dashboard.read', 'organization.read', 'employee.read', 'employee_document.read',
  'attendance.read', 'attendance.create', 'attendance.update',
  'leave.read', 'leave.create', 'leave.approve',
  'payroll.read',
  'reimbursement.read', 'reimbursement.create', 'reimbursement.approve',
  'overtime.read', 'overtime.create', 'overtime.approve',
  'asset.read', 'task.read', 'task.create', 'task.update'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Employee permissions (OWN scope)
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT '20000000-0000-4000-8000-000000000005', id, 'OWN'
FROM permissions
WHERE code IN (
  'dashboard.read', 'employee.read', 'employee_document.read',
  'attendance.read', 'attendance.create',
  'leave.read', 'leave.create',
  'payroll.read',
  'reimbursement.read', 'reimbursement.create',
  'overtime.read', 'overtime.create',
  'asset.read', 'task.read', 'task.update'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Seeded User Accounts (password: ChangeMe!12345)
INSERT INTO users (id, email, full_name, password_hash, is_active, employee_id, department_id) VALUES
  (
    '90000000-0000-4000-8000-000000000001',
    'admin@company.local',
    'System Super Admin',
    '2d9dc5c17e76b2aa074d28168f9fac78:0f99f88f2133b434c8ae850f379a9c7fd7a1c9e21ba5b1d4a5c4bc996f45c998fcf6652307f081b957b9271d30ac3acd6d144fc025e2f76c38c0546ee9c340f9',
    TRUE,
    NULL,
    NULL
  ),
  (
    '90000000-0000-4000-8000-000000000002',
    'hr.manager@company.local',
    'Nadia Kusuma',
    '2d9dc5c17e76b2aa074d28168f9fac78:0f99f88f2133b434c8ae850f379a9c7fd7a1c9e21ba5b1d4a5c4bc996f45c998fcf6652307f081b957b9271d30ac3acd6d144fc025e2f76c38c0546ee9c340f9',
    TRUE,
    '80000000-0000-4000-8000-000000000002',
    '40000000-0000-4000-8000-000000000002'
  ),
  (
    '90000000-0000-4000-8000-000000000003',
    'dept.manager@company.local',
    'Budi Santoso',
    '2d9dc5c17e76b2aa074d28168f9fac78:0f99f88f2133b434c8ae850f379a9c7fd7a1c9e21ba5b1d4a5c4bc996f45c998fcf6652307f081b957b9271d30ac3acd6d144fc025e2f76c38c0546ee9c340f9',
    TRUE,
    '80000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001'
  ),
  (
    '90000000-0000-4000-8000-000000000004',
    'employee@company.local',
    'Rina Wijaya',
    '2d9dc5c17e76b2aa074d28168f9fac78:0f99f88f2133b434c8ae850f379a9c7fd7a1c9e21ba5b1d4a5c4bc996f45c998fcf6652307f081b957b9271d30ac3acd6d144fc025e2f76c38c0546ee9c340f9',
    TRUE,
    '80000000-0000-4000-8000-000000000003',
    '40000000-0000-4000-8000-000000000001'
  )
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id) VALUES
  ('90000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
  ('90000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003'),
  ('90000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000004'),
  ('90000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000005')
ON CONFLICT (user_id, role_id) DO NOTHING;
