export type DataScope = 'ALL' | 'DEPARTMENT' | 'TEAM' | 'OWN' | 'ASSIGNED';

export interface RoleSummary {
  id: string;
  code: string;
  name: string;
}

export interface PermissionGrant {
  code: string;
  data_scope: DataScope;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  employee_id: string | null;
  department_id: string | null;
  roles: RoleSummary[];
  permissions: PermissionGrant[];
}

export interface AuthSessionResponse {
  user: AuthenticatedUser;
  csrf_token: string;
}

export interface SessionInfo {
  id: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  expires_at: string;
  is_current: boolean;
}

export interface StoredUser {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  is_active: boolean;
  employee_id: string | null;
  department_id: string | null;
  roles: RoleSummary[];
  permissions: PermissionGrant[];
}

export interface StoredSession {
  id: string;
  user_id: string;
  csrf_token: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
}
