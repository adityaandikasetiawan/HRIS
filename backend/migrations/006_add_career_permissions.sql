-- Seed Career module permissions and default role assignments

INSERT INTO permissions (id, module, action, code, description) VALUES
  ('10000000-0000-4000-8000-000000000044', 'career', 'read', 'career.read', 'View employee career movements and progression'),
  ('10000000-0000-4000-8000-000000000045', 'career', 'create', 'career.create', 'Create promotion, transfer, and career movement records'),
  ('10000000-0000-4000-8000-000000000046', 'career', 'update', 'career.update', 'Update or finalize career movement status')
ON CONFLICT (code) DO NOTHING;

-- Super Admin & HR Manager: ALL scope
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'ALL'
FROM roles r
JOIN permissions p ON p.code IN ('career.read', 'career.create', 'career.update')
WHERE r.code IN ('SUPER_ADMIN', 'HR_MANAGER')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Department Manager: DEPARTMENT scope
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'DEPARTMENT'
FROM roles r
JOIN permissions p ON p.code IN ('career.read', 'career.create', 'career.update')
WHERE r.code = 'DEPARTMENT_MANAGER'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Employee: OWN scope for career.read
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'OWN'
FROM roles r
JOIN permissions p ON p.code = 'career.read'
WHERE r.code = 'EMPLOYEE'
ON CONFLICT (role_id, permission_id) DO NOTHING;
