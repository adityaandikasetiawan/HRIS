-- Seed Recruitment module permissions and default role assignments

INSERT INTO permissions (id, module, action, code, description) VALUES
  ('10000000-0000-4000-8000-000000000047', 'recruitment', 'read', 'recruitment.read', 'View job openings and candidate pipeline'),
  ('10000000-0000-4000-8000-000000000048', 'recruitment', 'create', 'recruitment.create', 'Create job postings and add candidate applications'),
  ('10000000-0000-4000-8000-000000000049', 'recruitment', 'update', 'recruitment.update', 'Update job posting status and advance candidate stages')
ON CONFLICT (code) DO NOTHING;

-- Super Admin & HR Manager: ALL scope
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'ALL'
FROM roles r
JOIN permissions p ON p.code IN ('recruitment.read', 'recruitment.create', 'recruitment.update')
WHERE r.code IN ('SUPER_ADMIN', 'HR_MANAGER')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Department Manager: DEPARTMENT scope
INSERT INTO role_permissions (role_id, permission_id, data_scope)
SELECT r.id, p.id, 'DEPARTMENT'
FROM roles r
JOIN permissions p ON p.code IN ('recruitment.read', 'recruitment.create', 'recruitment.update')
WHERE r.code = 'DEPARTMENT_MANAGER'
ON CONFLICT (role_id, permission_id) DO NOTHING;
