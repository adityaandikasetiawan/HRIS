import * as XLSX from 'xlsx';
import { ApiError } from './api-client';
import type {
  AccessReviewItem,
  AccessReviewStatus,
  ApiResponse,
  AssetCategory,
  AssetCondition,
  AssetItem,
  AssetOverview,
  AssetStatus,
  AttendanceCorrectionItem,
  AttendanceCorrectionStatus,
  AttendancePeriodItem,
  AttendancePolicyConfig,
  AttendanceRecapRow,
  AttendanceRecord,
  AttendanceSource,
  AttendanceStatus,
  AttendanceSummary,
  AttendanceTodayContext,
  BiometricAdapterType,
  BiometricDeviceItem,
  BiometricMappingItem,
  BiometricSyncLogItem,
  GeofenceEnforcementMode,
  GeofenceStatus,
  PayrollAttendanceSnapshotItem,
  AuditLogItem,
  AuthSessionResponse,
  AuthenticatedUser,
  BranchItem,
  BreakGlassSessionItem,
  CareerMovementItem,
  CareerMovementStatus,
  CareerMovementType,
  CareerOverview,
  ContractCategory,
  ContractLifecycleStatus,
  ContractPolicyRule,
  ContractPolicyVersion,
  ContractReminderConfig,
  DashboardOverview,
  DataScope,
  DataSubjectRequestItem,
  DecisionLetterFormatConfig,
  DecisionLetterItem,
  DecisionLetterType,
  DepartmentItem,
  DivisionItem,
  DocumentCategoryItem,
  DocumentClassification,
  DocumentOpenResponse,
  DsarRequestType,
  DsarStatus,
  HolidayItem,
  HolidayType,
  LockedPeriodItem,
  RosterAssignmentItem,
  ShiftDefinitionItem,
  ShiftPolicyConfig,
  ShiftSwapRequestItem,
  ShiftSwapStatus,
  WorkdayPattern,
  WorkdayRuleConfig,
  EmployeeAddressDto,
  EmployeeBankAccountDto,
  EmployeeChangeRequestItem,
  EmployeeChangeRequestStatus,
  EmployeeContactDto,
  EmployeeDetail,
  EmployeeDocumentItem,
  EmployeeFamilyMemberDto,
  EmployeeHistoryApplyStatus,
  EmployeeHistoryItem,
  EmployeeImportApplyResult,
  EmployeeImportRowValidation,
  EmployeeImportValidationResult,
  EmployeeListItem,
  EmploymentContractRecord,
  EmploymentStatus,
  EmploymentTransactionItem,
  EmploymentTransactionType,
  EmploymentType,
  ExpiringContractsSummary,
  ExpiringDocumentsSummary,
  GeneratedLetterItem,
  RegulatoryParameter,
  Gender,
  JobLevelItem,
  JobPostingItem,
  LeaveBalanceItem,
  LeaveOverview,
  LeaveRequestItem,
  LeaveStatus,
  LetterTemplateCategory,
  LetterTemplateItem,
  ManagedDocumentItem,
  LeaveType,
  MaritalStatus,
  MfaEnrollmentResponse,
  MfaStatus,
  OvertimeItem,
  OvertimeOverview,
  OvertimeRateType,
  OvertimeStatus,
  PaginationMeta,
  PayrollItem,
  PayrollOverview,
  PayrollStatus,
  PermissionGrant,
  PermissionItem,
  PositionItem,
  RecruitmentApplicantItem,
  SensitiveEmployeeField,
  RecruitmentCandidateStage,
  RecruitmentJobStatus,
  RecruitmentOverview,
  ReimbursementCategory,
  ReimbursementItem,
  ReimbursementOverview,
  ReimbursementStatus,
  RetentionAction,
  RetentionPolicyItem,
  RetentionSchedule,
  RoleDetail,
  RolePermissionItem,
  RoleSummary,
  SessionInfo,
  TaskItem,
  TaskOverview,
  TaskPriority,
  TaskStatus,
  UserListItem,
  WorkMode,
} from '@/types/api';

const DEMO_SESSION_KEY = 'hris_demo_session_uid';

interface MockUserRecord {
  id: string;
  email: string;
  password: string;
  full_name: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  role_ids: string[];
}

interface MockRoleRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  permissions: Array<{ permission_id: string; data_scope: DataScope }>;
}

interface MockEmployeeRecord {
  id: string;
  user_id: string | null;
  employee_number: string;
  full_name: string;
  preferred_name: string | null;
  gender: Gender | null;
  place_of_birth: string | null;
  date_of_birth: string | null;
  marital_status: MaritalStatus | null;
  nationality: string | null;
  personal_email: string | null;
  company_email: string | null;
  phone_number: string | null;
  photo_data_url: string | null;
  join_date: string;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  branch_id: string;
  department_id: string;
  division_id: string | null;
  position_id: string;
  job_level_id: string;
  direct_manager_id: string | null;
  contract_start_date: string | null;
  contract_end_date: string | null;
  probation_end_date: string | null;
  nik?: string | null;
  npwp?: string | null;
  bpjs_kesehatan_number?: string | null;
  bpjs_ketenagakerjaan_number?: string | null;
  dependents_count?: number;
  family_members?: EmployeeFamilyMemberDto[];
  bank_account?: EmployeeBankAccountDto | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  addresses: EmployeeAddressDto[];
  contacts: EmployeeContactDto[];
  contracts: EmployeeDetail['contracts'];
}

interface MockDocumentRecord extends EmployeeDocumentItem {
  blob?: Blob;
  deleted_at?: string | null;
  deleted_by?: string | null;
  retention_until?: string | null;
  classification?: DocumentClassification;
}

const SCOPE_RANK: Record<DataScope, number> = {
  ALL: 5,
  DEPARTMENT: 4,
  TEAM: 3,
  ASSIGNED: 2,
  OWN: 1,
};

function nowIso(): string {
  return new Date().toISOString();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeUuid(prefix: string): string {
  const rand = Math.random().toString(16).slice(2, 10).padEnd(8, '0');
  return `${prefix}-4000-8000-${rand}0000`;
}

// ============================================================================
// INITIAL SEED DATA
// ============================================================================

const PERMISSIONS: PermissionItem[] = [
  { id: '10000000-0000-4000-8000-000000000001', module: 'dashboard', action: 'read', code: 'dashboard.read', description: 'View HR dashboard summary and analytics' },
  { id: '10000000-0000-4000-8000-000000000002', module: 'user', action: 'read', code: 'user.read', description: 'View user accounts' },
  { id: '10000000-0000-4000-8000-000000000003', module: 'user', action: 'create', code: 'user.create', description: 'Create user accounts' },
  { id: '10000000-0000-4000-8000-000000000004', module: 'user', action: 'update', code: 'user.update', description: 'Update user accounts, roles, and active status' },
  { id: '10000000-0000-4000-8000-000000000005', module: 'role', action: 'read', code: 'role.read', description: 'View RBAC roles' },
  { id: '10000000-0000-4000-8000-000000000006', module: 'role', action: 'create', code: 'role.create', description: 'Create RBAC roles' },
  { id: '10000000-0000-4000-8000-000000000007', module: 'role', action: 'update', code: 'role.update', description: 'Update RBAC roles' },
  { id: '10000000-0000-4000-8000-000000000008', module: 'permission', action: 'read', code: 'permission.read', description: 'View available permissions' },
  { id: '10000000-0000-4000-8000-000000000009', module: 'permission', action: 'assign', code: 'permission.assign', description: 'Assign permissions and data scopes to roles' },
  { id: '10000000-0000-4000-8000-000000000010', module: 'organization', action: 'read', code: 'organization.read', description: 'View branches, departments, divisions, positions, and job levels' },
  { id: '10000000-0000-4000-8000-000000000011', module: 'organization', action: 'create', code: 'organization.create', description: 'Create organization structures' },
  { id: '10000000-0000-4000-8000-000000000012', module: 'organization', action: 'update', code: 'organization.update', description: 'Update organization structures and status' },
  { id: '10000000-0000-4000-8000-000000000013', module: 'organization', action: 'delete', code: 'organization.delete', description: 'Delete unreferenced organization structures' },
  { id: '10000000-0000-4000-8000-000000000014', module: 'employee', action: 'read', code: 'employee.read', description: 'View employee profiles and history' },
  { id: '10000000-0000-4000-8000-000000000015', module: 'employee', action: 'create', code: 'employee.create', description: 'Create employee records' },
  { id: '10000000-0000-4000-8000-000000000016', module: 'employee', action: 'update', code: 'employee.update', description: 'Update employee profiles, employment, and status' },
  { id: '10000000-0000-4000-8000-000000000017', module: 'employee', action: 'delete', code: 'employee.delete', description: 'Deactivate or soft-delete employee records' },
  { id: '10000000-0000-4000-8000-000000000018', module: 'employee', action: 'export', code: 'employee.export', description: 'Export employee directory data' },
  { id: '10000000-0000-4000-8000-000000000019', module: 'employee_document', action: 'read', code: 'employee_document.read', description: 'View and download employee documents' },
  { id: '10000000-0000-4000-8000-000000000020', module: 'employee_document', action: 'create', code: 'employee_document.create', description: 'Upload employee documents' },
  { id: '10000000-0000-4000-8000-000000000021', module: 'employee_document', action: 'delete', code: 'employee_document.delete', description: 'Remove employee documents' },
  { id: '10000000-0000-4000-8000-000000000022', module: 'audit', action: 'read', code: 'audit.read', description: 'View immutable audit logs' },
  { id: '10000000-0000-4000-8000-000000000023', module: 'attendance', action: 'read', code: 'attendance.read', description: 'View employee attendance records and daily logs' },
  { id: '10000000-0000-4000-8000-000000000026', module: 'attendance', action: 'create', code: 'attendance.create', description: 'Clock in/out and record attendance entries' },
  { id: '10000000-0000-4000-8000-000000000027', module: 'attendance', action: 'update', code: 'attendance.update', description: 'Adjust and correct employee attendance records' },
  { id: '10000000-0000-4000-8000-000000000024', module: 'leave', action: 'approve', code: 'leave.approve', description: 'Approve or reject employee leave requests' },
  { id: '10000000-0000-4000-8000-000000000028', module: 'leave', action: 'read', code: 'leave.read', description: 'View employee leave requests and balances' },
  { id: '10000000-0000-4000-8000-000000000029', module: 'leave', action: 'create', code: 'leave.create', description: 'Submit new leave requests' },
  { id: '10000000-0000-4000-8000-000000000025', module: 'payroll', action: 'read', code: 'payroll.read', description: 'View payroll runs and employee payslips' },
  { id: '10000000-0000-4000-8000-000000000030', module: 'payroll', action: 'create', code: 'payroll.create', description: 'Generate and adjust monthly payroll runs' },
  { id: '10000000-0000-4000-8000-000000000031', module: 'payroll', action: 'approve', code: 'payroll.approve', description: 'Approve payroll and mark as paid' },
  { id: '10000000-0000-4000-8000-000000000032', module: 'reimbursement', action: 'read', code: 'reimbursement.read', description: 'View employee reimbursement claims' },
  { id: '10000000-0000-4000-8000-000000000033', module: 'reimbursement', action: 'create', code: 'reimbursement.create', description: 'Submit new reimbursement claims' },
  { id: '10000000-0000-4000-8000-000000000034', module: 'reimbursement', action: 'approve', code: 'reimbursement.approve', description: 'Approve, reject, or disburse reimbursement claims' },
  { id: '10000000-0000-4000-8000-000000000035', module: 'overtime', action: 'read', code: 'overtime.read', description: 'View employee overtime requests and hours' },
  { id: '10000000-0000-4000-8000-000000000036', module: 'overtime', action: 'create', code: 'overtime.create', description: 'Submit overtime requests' },
  { id: '10000000-0000-4000-8000-000000000037', module: 'overtime', action: 'approve', code: 'overtime.approve', description: 'Approve or reject overtime requests' },
  { id: '10000000-0000-4000-8000-000000000038', module: 'asset', action: 'read', code: 'asset.read', description: 'View company assets and inventory assignments' },
  { id: '10000000-0000-4000-8000-000000000039', module: 'asset', action: 'create', code: 'asset.create', description: 'Register new company assets' },
  { id: '10000000-0000-4000-8000-000000000040', module: 'asset', action: 'update', code: 'asset.update', description: 'Assign, return, and update company assets' },
  { id: '10000000-0000-4000-8000-000000000041', module: 'task', action: 'read', code: 'task.read', description: 'View assigned tasks and team task board' },
  { id: '10000000-0000-4000-8000-000000000042', module: 'task', action: 'create', code: 'task.create', description: 'Create new operational tasks' },
  { id: '10000000-0000-4000-8000-000000000043', module: 'task', action: 'update', code: 'task.update', description: 'Update task status, priority, and assignee' },
  { id: '10000000-0000-4000-8000-000000000044', module: 'career', action: 'read', code: 'career.read', description: 'View employee career movements and progression' },
  { id: '10000000-0000-4000-8000-000000000045', module: 'career', action: 'create', code: 'career.create', description: 'Create promotion, transfer, and career movement records' },
  { id: '10000000-0000-4000-8000-000000000046', module: 'career', action: 'update', code: 'career.update', description: 'Update or finalize career movement status' },
  { id: '10000000-0000-4000-8000-000000000047', module: 'recruitment', action: 'read', code: 'recruitment.read', description: 'View job openings and candidate pipeline' },
  { id: '10000000-0000-4000-8000-000000000048', module: 'recruitment', action: 'create', code: 'recruitment.create', description: 'Create job postings and add candidate applications' },
  { id: '10000000-0000-4000-8000-000000000049', module: 'recruitment', action: 'update', code: 'recruitment.update', description: 'Update job posting status and advance candidate stages' },
];

const permId = (code: string) => PERMISSIONS.find((p) => p.code === code)!.id;

const ROLE_IDS = {
  SUPER_ADMIN: '20000000-0000-4000-8000-000000000001',
  HR_ADMIN: '20000000-0000-4000-8000-000000000002',
  HR_MANAGER: '20000000-0000-4000-8000-000000000003',
  DEPARTMENT_MANAGER: '20000000-0000-4000-8000-000000000004',
  EMPLOYEE: '20000000-0000-4000-8000-000000000005',
  PAYROLL_OFFICER: '20000000-0000-4000-8000-000000000006',
};

const rolesStore: MockRoleRecord[] = [
  {
    id: ROLE_IDS.SUPER_ADMIN,
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    description: 'Full unrestricted system administration access',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: PERMISSIONS.map((p) => ({ permission_id: p.id, data_scope: 'ALL' })),
  },
  {
    id: ROLE_IDS.HR_ADMIN,
    code: 'HR_ADMIN',
    name: 'HR Admin',
    description: 'HR administration across users, organization, and employee records',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: [
      'dashboard.read',
      'user.read',
      'user.create',
      'user.update',
      'role.read',
      'permission.read',
      'organization.read',
      'organization.create',
      'organization.update',
      'organization.delete',
      'employee.read',
      'employee.create',
      'employee.update',
      'employee.delete',
      'employee.export',
      'employee_document.read',
      'employee_document.create',
      'employee_document.delete',
      'attendance.read',
      'attendance.create',
      'attendance.update',
      'leave.read',
      'leave.create',
      'leave.approve',
      'payroll.read',
      'payroll.create',
      'payroll.approve',
      'reimbursement.read',
      'reimbursement.create',
      'reimbursement.approve',
      'overtime.read',
      'overtime.create',
      'overtime.approve',
      'asset.read',
      'asset.create',
      'asset.update',
      'task.read',
      'task.create',
      'task.update',
      'career.read',
      'career.create',
      'career.update',
      'recruitment.read',
      'recruitment.create',
      'recruitment.update',
      'audit.read',
    ].map((code) => ({ permission_id: permId(code), data_scope: 'ALL' as DataScope })),
  },
  {
    id: ROLE_IDS.HR_MANAGER,
    code: 'HR_MANAGER',
    name: 'HR Manager',
    description: 'HR management across organization and employee operations',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: [
      'dashboard.read',
      'organization.read',
      'organization.create',
      'organization.update',
      'employee.read',
      'employee.create',
      'employee.update',
      'employee.export',
      'employee_document.read',
      'employee_document.create',
      'attendance.read',
      'attendance.create',
      'attendance.update',
      'leave.read',
      'leave.create',
      'leave.approve',
      'payroll.read',
      'payroll.create',
      'payroll.approve',
      'reimbursement.read',
      'reimbursement.create',
      'reimbursement.approve',
      'overtime.read',
      'overtime.create',
      'overtime.approve',
      'asset.read',
      'asset.create',
      'asset.update',
      'task.read',
      'task.create',
      'task.update',
      'career.read',
      'career.create',
      'career.update',
      'recruitment.read',
      'recruitment.create',
      'recruitment.update',
      'audit.read',
    ].map((code) => ({ permission_id: permId(code), data_scope: 'ALL' as DataScope })),
  },
  {
    id: ROLE_IDS.DEPARTMENT_MANAGER,
    code: 'DEPARTMENT_MANAGER',
    name: 'Department Manager',
    description: 'Department-scoped employee visibility and managerial oversight',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: [
      { permission_id: permId('dashboard.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('organization.read'), data_scope: 'ALL' },
      { permission_id: permId('employee.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('employee_document.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('attendance.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('attendance.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('attendance.update'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('leave.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('leave.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('leave.approve'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('reimbursement.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('reimbursement.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('reimbursement.approve'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('overtime.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('overtime.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('overtime.approve'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('asset.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('task.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('task.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('task.update'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('career.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('career.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('career.update'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('recruitment.read'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('recruitment.create'), data_scope: 'DEPARTMENT' },
      { permission_id: permId('recruitment.update'), data_scope: 'DEPARTMENT' },
    ],
  },
  {
    id: ROLE_IDS.EMPLOYEE,
    code: 'EMPLOYEE',
    name: 'Employee',
    description: 'Self-service access to own employee profile and documents',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: [
      { permission_id: permId('dashboard.read'), data_scope: 'OWN' },
      { permission_id: permId('employee.read'), data_scope: 'OWN' },
      { permission_id: permId('employee_document.read'), data_scope: 'OWN' },
      { permission_id: permId('attendance.read'), data_scope: 'OWN' },
      { permission_id: permId('attendance.create'), data_scope: 'OWN' },
      { permission_id: permId('leave.read'), data_scope: 'OWN' },
      { permission_id: permId('leave.create'), data_scope: 'OWN' },
      { permission_id: permId('payroll.read'), data_scope: 'OWN' },
      { permission_id: permId('reimbursement.read'), data_scope: 'OWN' },
      { permission_id: permId('reimbursement.create'), data_scope: 'OWN' },
      { permission_id: permId('overtime.read'), data_scope: 'OWN' },
      { permission_id: permId('overtime.create'), data_scope: 'OWN' },
      { permission_id: permId('asset.read'), data_scope: 'OWN' },
      { permission_id: permId('task.read'), data_scope: 'OWN' },
      { permission_id: permId('task.update'), data_scope: 'OWN' },
      { permission_id: permId('career.read'), data_scope: 'OWN' },
    ],
  },
  {
    id: ROLE_IDS.PAYROLL_OFFICER,
    code: 'PAYROLL_OFFICER',
    name: 'Payroll Officer',
    description: 'Read/export access to employee and payroll data',
    is_system: true,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    permissions: [
      { permission_id: permId('dashboard.read'), data_scope: 'ALL' },
      { permission_id: permId('organization.read'), data_scope: 'ALL' },
      { permission_id: permId('employee.read'), data_scope: 'ALL' },
      { permission_id: permId('employee.export'), data_scope: 'ALL' },
      { permission_id: permId('payroll.read'), data_scope: 'ALL' },
      { permission_id: permId('payroll.create'), data_scope: 'ALL' },
      { permission_id: permId('payroll.approve'), data_scope: 'ALL' },
      { permission_id: permId('reimbursement.read'), data_scope: 'ALL' },
      { permission_id: permId('reimbursement.approve'), data_scope: 'ALL' },
      { permission_id: permId('overtime.read'), data_scope: 'ALL' },
      { permission_id: permId('overtime.approve'), data_scope: 'ALL' },
    ],
  },
];

const USER_IDS = {
  ADMIN: '30000000-0000-4000-8000-000000000001',
  HR_MGR: '30000000-0000-4000-8000-000000000002',
  DEPT_MGR: '30000000-0000-4000-8000-000000000003',
  EMP: '30000000-0000-4000-8000-000000000004',
  INACTIVE: '30000000-0000-4000-8000-000000000005',
};

const usersStore: MockUserRecord[] = [
  {
    id: USER_IDS.ADMIN,
    email: 'admin@company.local',
    password: 'ChangeMe!12345',
    full_name: 'System Super Admin',
    is_active: true,
    last_login_at: '2026-12-16T08:00:00Z',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    role_ids: [ROLE_IDS.SUPER_ADMIN],
  },
  {
    id: USER_IDS.HR_MGR,
    email: 'hr.manager@company.local',
    password: 'ChangeMe!12345',
    full_name: 'Nadia Kusuma',
    is_active: true,
    last_login_at: '2026-12-15T09:15:00Z',
    created_at: '2026-01-10T00:00:00Z',
    updated_at: '2026-01-10T00:00:00Z',
    role_ids: [ROLE_IDS.HR_MANAGER],
  },
  {
    id: USER_IDS.DEPT_MGR,
    email: 'dept.manager@company.local',
    password: 'ChangeMe!12345',
    full_name: 'Budi Santoso',
    is_active: true,
    last_login_at: '2026-12-14T14:22:00Z',
    created_at: '2026-01-12T00:00:00Z',
    updated_at: '2026-01-12T00:00:00Z',
    role_ids: [ROLE_IDS.DEPARTMENT_MANAGER],
  },
  {
    id: USER_IDS.EMP,
    email: 'employee@company.local',
    password: 'ChangeMe!12345',
    full_name: 'Rina Wijaya',
    is_active: true,
    last_login_at: '2026-12-16T07:45:00Z',
    created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-02-01T00:00:00Z',
    role_ids: [ROLE_IDS.EMPLOYEE],
  },
  {
    id: USER_IDS.INACTIVE,
    email: 'inactive@company.local',
    password: 'ChangeMe!12345',
    full_name: 'Former Contractor',
    is_active: false,
    last_login_at: null,
    created_at: '2026-02-15T00:00:00Z',
    updated_at: '2026-06-01T00:00:00Z',
    role_ids: [ROLE_IDS.EMPLOYEE],
  },
];

const BRANCH_IDS = {
  JKT: '40000000-0000-4000-8000-000000000001',
  BDG: '40000000-0000-4000-8000-000000000002',
  SBY: '40000000-0000-4000-8000-000000000003',
};

const branchesStore: BranchItem[] = [
  {
    id: BRANCH_IDS.JKT,
    branch_code: 'HQ-JKT',
    branch_name: 'Jakarta Head Office',
    address: 'Jl. Jend. Sudirman Kav. 52-53',
    city: 'Jakarta Selatan',
    province: 'DKI Jakarta',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: BRANCH_IDS.BDG,
    branch_code: 'BR-BDG',
    branch_name: 'Bandung Tech Hub',
    address: 'Jl. Ir. H. Juanda No. 120',
    city: 'Bandung',
    province: 'Jawa Barat',
    is_active: true,
    created_at: '2026-01-02T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
  },
  {
    id: BRANCH_IDS.SBY,
    branch_code: 'BR-SBY',
    branch_name: 'Surabaya Regional Office',
    address: 'Jl. Basuki Rahmat No. 88',
    city: 'Surabaya',
    province: 'Jawa Timur',
    is_active: true,
    created_at: '2026-01-03T00:00:00Z',
    updated_at: '2026-01-03T00:00:00Z',
  },
];

const DEPT_IDS = {
  ENG: '50000000-0000-4000-8000-000000000001',
  HR: '50000000-0000-4000-8000-000000000002',
  FIN: '50000000-0000-4000-8000-000000000003',
  OPS: '50000000-0000-4000-8000-000000000004',
  SALES: '50000000-0000-4000-8000-000000000005',
};

const EMP_IDS = {
  BUDI: '80000000-0000-4000-8000-000000000001',
  NADIA: '80000000-0000-4000-8000-000000000002',
  RINA: '80000000-0000-4000-8000-000000000003',
  DIMAS: '80000000-0000-4000-8000-000000000004',
  SITI: '80000000-0000-4000-8000-000000000005',
  ANDI: '80000000-0000-4000-8000-000000000006',
  MAYA: '80000000-0000-4000-8000-000000000007',
  HENDRA: '80000000-0000-4000-8000-000000000008',
};

interface MockDeptRecord {
  id: string;
  department_code: string;
  department_name: string;
  description: string | null;
  head_of_department_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const departmentsStore: MockDeptRecord[] = [
  {
    id: DEPT_IDS.ENG,
    department_code: 'ENG',
    department_name: 'Engineering',
    description: 'Core software engineering and platform infrastructure',
    head_of_department_id: EMP_IDS.BUDI,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DEPT_IDS.SALES,
    department_code: 'MKT',
    department_name: 'Sales & Marketing',
    description: 'Revenue growth, enterprise sales, and brand marketing',
    head_of_department_id: '80000000-0000-4000-8000-000000000017',
    is_active: true,
    created_at: '2026-01-04T00:00:00Z',
    updated_at: '2026-01-04T00:00:00Z',
  },
  {
    id: DEPT_IDS.HR,
    department_code: 'HR',
    department_name: 'Human Resources',
    description: 'People operations, talent acquisition, and compliance',
    head_of_department_id: EMP_IDS.NADIA,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DEPT_IDS.FIN,
    department_code: 'FIN',
    department_name: 'Finance & Payroll',
    description: 'Accounting, payroll administration, and treasury',
    head_of_department_id: EMP_IDS.SITI,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DEPT_IDS.OPS,
    department_code: 'OPS',
    department_name: 'Operations',
    description: 'Branch operations, facilities, and enterprise support',
    head_of_department_id: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const DIV_IDS = {
  PLAT: '60000000-0000-4000-8000-000000000001',
  PROD: '60000000-0000-4000-8000-000000000002',
  TA: '60000000-0000-4000-8000-000000000003',
  PAY: '60000000-0000-4000-8000-000000000004',
};

interface MockDivRecord {
  id: string;
  department_id: string;
  division_code: string;
  division_name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const divisionsStore: MockDivRecord[] = [
  {
    id: DIV_IDS.PLAT,
    department_id: DEPT_IDS.ENG,
    division_code: 'PLAT',
    division_name: 'Platform Engineering',
    description: 'Cloud infrastructure, security, and core APIs',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DIV_IDS.PROD,
    department_id: DEPT_IDS.ENG,
    division_code: 'PROD',
    division_name: 'Product Engineering',
    description: 'Frontend and web product applications',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DIV_IDS.TA,
    department_id: DEPT_IDS.HR,
    division_code: 'TA',
    division_name: 'Talent & People Ops',
    description: 'Hiring, onboarding, and employee relations',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: DIV_IDS.PAY,
    department_id: DEPT_IDS.FIN,
    division_code: 'COMP',
    division_name: 'Payroll & Compensation',
    description: 'Monthly payroll, tax, and statutory benefits',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const LEVEL_IDS = {
  L1: '70000000-0000-4000-8000-000000000001',
  L2: '70000000-0000-4000-8000-000000000002',
  L3: '70000000-0000-4000-8000-000000000003',
  L4: '70000000-0000-4000-8000-000000000004',
  L5: '70000000-0000-4000-8000-000000000005',
};

const jobLevelsStore: JobLevelItem[] = [
  { id: LEVEL_IDS.L1, level_code: 'L1', level_name: 'Associate', description: 'Entry-level contributor', sort_order: 1, is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: LEVEL_IDS.L2, level_code: 'L2', level_name: 'Specialist', description: 'Independent professional contributor', sort_order: 2, is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: LEVEL_IDS.L3, level_code: 'L3', level_name: 'Senior Specialist', description: 'Senior technical or functional lead', sort_order: 3, is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: LEVEL_IDS.L4, level_code: 'L4', level_name: 'Manager', description: 'People and departmental manager', sort_order: 4, is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: LEVEL_IDS.L5, level_code: 'L5', level_name: 'Director', description: 'Executive leadership band', sort_order: 5, is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
];

const POS_IDS = {
  ENG_MGR: '75000000-0000-4000-8000-000000000001',
  SWE_SR: '75000000-0000-4000-8000-000000000002',
  SWE: '75000000-0000-4000-8000-000000000003',
  HR_MGR: '75000000-0000-4000-8000-000000000004',
  HR_SPEC: '75000000-0000-4000-8000-000000000005',
  FIN_MGR: '75000000-0000-4000-8000-000000000006',
  OPS_SPEC: '75000000-0000-4000-8000-000000000007',
};

interface MockPosRecord {
  id: string;
  position_code: string;
  position_name: string;
  job_level_id: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const positionsStore: MockPosRecord[] = [
  { id: POS_IDS.ENG_MGR, position_code: 'ENG-MGR', position_name: 'Engineering Manager', job_level_id: LEVEL_IDS.L4, description: 'Leads engineering teams', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.SWE_SR, position_code: 'SWE-SR', position_name: 'Senior Software Engineer', job_level_id: LEVEL_IDS.L3, description: 'Senior backend/frontend engineer', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.SWE, position_code: 'SWE', position_name: 'Software Engineer', job_level_id: LEVEL_IDS.L2, description: 'Full-stack product engineer', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.HR_MGR, position_code: 'HR-MGR', position_name: 'HR Manager', job_level_id: LEVEL_IDS.L4, description: 'Leads HR operations', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.HR_SPEC, position_code: 'HR-SPEC', position_name: 'HR Operations Specialist', job_level_id: LEVEL_IDS.L2, description: 'Employee administration & onboarding', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.FIN_MGR, position_code: 'FIN-MGR', position_name: 'Finance & Payroll Lead', job_level_id: LEVEL_IDS.L4, description: 'Manages payroll and finance', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
  { id: POS_IDS.OPS_SPEC, position_code: 'OPS-SPEC', position_name: 'Operations Coordinator', job_level_id: LEVEL_IDS.L1, description: 'Supports regional operations', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
];

const employeesStore: MockEmployeeRecord[] = [
  {
    id: EMP_IDS.BUDI,
    user_id: USER_IDS.DEPT_MGR,
    employee_number: 'EMP-0001',
    full_name: 'Budi Santoso',
    preferred_name: 'Budi',
    gender: 'MALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1989-05-14',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'budi.santoso@gmail.com',
    company_email: 'budi.santoso@company.local',
    phone_number: '+62 812-8001-0001',
    photo_data_url: null,
    join_date: '2023-03-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PLAT,
    position_id: POS_IDS.ENG_MGR,
    job_level_id: LEVEL_IDS.L4,
    direct_manager_id: null,
    contract_start_date: '2023-03-01',
    contract_end_date: null,
    probation_end_date: '2023-06-01',
    is_active: true,
    created_at: '2026-01-05T08:00:00Z',
    updated_at: '2026-06-01T08:00:00Z',
    addresses: [{ id: 'a1', address_type: 'RESIDENTIAL', street_address: 'Jl. Kemang Raya No. 18', city: 'Jakarta Selatan', province: 'DKI Jakarta', postal_code: '12730', country: 'Indonesia', is_primary: true }],
    contacts: [{ id: 'c1', contact_type: 'EMERGENCY', contact_name: 'Dewi Santoso', relationship: 'Spouse', phone_number: '+62 812-8001-9999', email: null, is_primary: true }],
    contracts: [{ id: 'ct1', contract_number: 'PKWTT-2023-001', employment_type: 'PERMANENT', start_date: '2023-03-01', end_date: null, probation_end_date: '2023-06-01', status: 'ACTIVE', notes: 'Permanent Engineering Manager contract', created_at: '2023-03-01T08:00:00Z' }],
  },
  {
    id: EMP_IDS.NADIA,
    user_id: USER_IDS.HR_MGR,
    employee_number: 'EMP-0002',
    full_name: 'Nadia Kusuma',
    preferred_name: 'Nadia',
    gender: 'FEMALE',
    place_of_birth: 'Bandung',
    date_of_birth: '1991-08-22',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'nadia.kusuma@gmail.com',
    company_email: 'nadia.kusuma@company.local',
    phone_number: '+62 812-8001-0002',
    photo_data_url: null,
    join_date: '2023-06-15',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.HR,
    division_id: DIV_IDS.TA,
    position_id: POS_IDS.HR_MGR,
    job_level_id: LEVEL_IDS.L4,
    direct_manager_id: null,
    contract_start_date: '2023-06-15',
    contract_end_date: null,
    probation_end_date: '2023-09-15',
    is_active: true,
    created_at: '2026-01-06T08:00:00Z',
    updated_at: '2026-01-06T08:00:00Z',
    addresses: [{ id: 'a2', address_type: 'RESIDENTIAL', street_address: 'Jl. Tebet Barat Dalam No. 42', city: 'Jakarta Selatan', province: 'DKI Jakarta', postal_code: '12810', country: 'Indonesia', is_primary: true }],
    contacts: [{ id: 'c2', contact_type: 'EMERGENCY', contact_name: 'Hendra Kusuma', relationship: 'Spouse', phone_number: '+62 811-2233-4455', email: null, is_primary: true }],
    contracts: [{ id: 'ct2', contract_number: 'PKWTT-2023-002', employment_type: 'PERMANENT', start_date: '2023-06-15', end_date: null, probation_end_date: '2023-09-15', status: 'ACTIVE', notes: null, created_at: '2023-06-15T08:00:00Z' }],
  },
  {
    id: EMP_IDS.RINA,
    user_id: USER_IDS.EMP,
    employee_number: 'EMP-0003',
    full_name: 'Rina Wijaya',
    preferred_name: 'Rina',
    gender: 'FEMALE',
    place_of_birth: 'Surabaya',
    date_of_birth: '1995-11-04',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'rina.wijaya@gmail.com',
    company_email: 'rina.wijaya@company.local',
    phone_number: '+62 813-8001-0003',
    photo_data_url: null,
    join_date: '2024-02-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PROD,
    position_id: POS_IDS.SWE_SR,
    job_level_id: LEVEL_IDS.L3,
    direct_manager_id: EMP_IDS.BUDI,
    contract_start_date: '2024-02-01',
    contract_end_date: null,
    probation_end_date: '2024-05-01',
    is_active: true,
    created_at: '2026-01-08T08:00:00Z',
    updated_at: '2026-08-01T08:00:00Z',
    addresses: [{ id: 'a3', address_type: 'RESIDENTIAL', street_address: 'Jl. Dago Asri No. 11', city: 'Bandung', province: 'Jawa Barat', postal_code: '40135', country: 'Indonesia', is_primary: true }],
    contacts: [{ id: 'c3', contact_type: 'EMERGENCY', contact_name: 'Bambang Wijaya', relationship: 'Parent', phone_number: '+62 813-9000-1122', email: null, is_primary: true }],
    contracts: [{ id: 'ct3', contract_number: 'PKWTT-2024-014', employment_type: 'PERMANENT', start_date: '2024-02-01', end_date: null, probation_end_date: '2024-05-01', status: 'ACTIVE', notes: 'Promoted to Senior SWE in Aug 2026', created_at: '2024-02-01T08:00:00Z' }],
  },
  {
    id: EMP_IDS.DIMAS,
    user_id: null,
    employee_number: 'EMP-0004',
    full_name: 'Dimas Pratama',
    preferred_name: 'Dimas',
    gender: 'MALE',
    place_of_birth: 'Yogyakarta',
    date_of_birth: '1998-03-19',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'dimas.pratama@gmail.com',
    company_email: 'dimas.pratama@company.local',
    phone_number: '+62 815-8001-0004',
    photo_data_url: null,
    join_date: '2026-12-01',
    employment_type: 'PROBATION',
    employment_status: 'PROBATION',
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PLAT,
    position_id: POS_IDS.SWE,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.BUDI,
    contract_start_date: '2026-12-01',
    contract_end_date: '2027-03-01',
    probation_end_date: '2027-03-01',
    is_active: true,
    created_at: '2026-12-01T08:00:00Z',
    updated_at: '2026-12-01T08:00:00Z',
    addresses: [{ id: 'a4', address_type: 'RESIDENTIAL', street_address: 'Jl. Ciumbuleuit No. 75', city: 'Bandung', province: 'Jawa Barat', postal_code: '40142', country: 'Indonesia', is_primary: true }],
    contacts: [],
    contracts: [{ id: 'ct4', contract_number: 'PROB-2026-088', employment_type: 'PROBATION', start_date: '2026-12-01', end_date: '2027-03-01', probation_end_date: '2027-03-01', status: 'ACTIVE', notes: '3-month probation period', created_at: '2026-12-01T08:00:00Z' }],
  },
  {
    id: EMP_IDS.SITI,
    user_id: null,
    employee_number: 'EMP-0005',
    full_name: 'Siti Rahmawati',
    preferred_name: 'Siti',
    gender: 'FEMALE',
    place_of_birth: 'Semarang',
    date_of_birth: '1990-02-10',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'siti.rahma@gmail.com',
    company_email: 'siti.rahmawati@company.local',
    phone_number: '+62 812-8001-0005',
    photo_data_url: null,
    join_date: '2024-01-10',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.FIN,
    division_id: DIV_IDS.PAY,
    position_id: POS_IDS.FIN_MGR,
    job_level_id: LEVEL_IDS.L4,
    direct_manager_id: null,
    contract_start_date: '2024-01-10',
    contract_end_date: null,
    probation_end_date: '2024-04-10',
    is_active: true,
    created_at: '2026-01-10T08:00:00Z',
    updated_at: '2026-01-10T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: EMP_IDS.ANDI,
    user_id: null,
    employee_number: 'EMP-0006',
    full_name: 'Andi Kurniawan',
    preferred_name: 'Andi',
    gender: 'MALE',
    place_of_birth: 'Surabaya',
    date_of_birth: '1996-07-29',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'andi.k@gmail.com',
    company_email: 'andi.kurniawan@company.local',
    phone_number: '+62 817-8001-0006',
    photo_data_url: null,
    join_date: '2026-11-25',
    employment_type: 'CONTRACT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: EMP_IDS.NADIA,
    contract_start_date: '2026-11-25',
    contract_end_date: '2027-11-24',
    probation_end_date: null,
    is_active: true,
    created_at: '2026-11-25T08:00:00Z',
    updated_at: '2026-11-25T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [{ id: 'ct6', contract_number: 'PKWT-2026-041', employment_type: 'CONTRACT', start_date: '2026-11-25', end_date: '2027-11-24', probation_end_date: null, status: 'ACTIVE', notes: '12-month fixed term', created_at: '2026-11-25T08:00:00Z' }],
  },
  {
    id: EMP_IDS.MAYA,
    user_id: null,
    employee_number: 'EMP-0007',
    full_name: 'Maya Lestari',
    preferred_name: 'Maya',
    gender: 'FEMALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1994-12-03',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'maya.lestari@gmail.com',
    company_email: 'maya.lestari@company.local',
    phone_number: '+62 818-8001-0007',
    photo_data_url: null,
    join_date: '2024-09-01',
    employment_type: 'PERMANENT',
    employment_status: 'ON_LEAVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.HR,
    division_id: DIV_IDS.TA,
    position_id: POS_IDS.HR_SPEC,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.NADIA,
    contract_start_date: '2024-09-01',
    contract_end_date: null,
    probation_end_date: '2024-12-01',
    is_active: true,
    created_at: '2026-01-12T08:00:00Z',
    updated_at: '2026-11-01T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: EMP_IDS.HENDRA,
    user_id: null,
    employee_number: 'EMP-0008',
    full_name: 'Hendra Gunawan',
    preferred_name: 'Hendra',
    gender: 'MALE',
    place_of_birth: 'Medan',
    date_of_birth: '1992-04-17',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'hendra.g@gmail.com',
    company_email: 'hendra.gunawan@company.local',
    phone_number: '+62 819-8001-0008',
    photo_data_url: null,
    join_date: '2023-08-01',
    employment_type: 'CONTRACT',
    employment_status: 'RESIGNED',
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: null,
    contract_start_date: '2023-08-01',
    contract_end_date: '2026-10-31',
    probation_end_date: null,
    is_active: false,
    created_at: '2026-01-15T08:00:00Z',
    updated_at: '2026-10-31T17:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000009',
    user_id: null,
    employee_number: 'EMP-0009',
    full_name: 'Fajar Nugroho',
    preferred_name: 'Fajar',
    gender: 'MALE',
    place_of_birth: 'Bandung',
    date_of_birth: '1993-09-12',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'fajar.nugroho@gmail.com',
    company_email: 'fajar.nugroho@company.local',
    phone_number: '+62 812-8001-0009',
    photo_data_url: null,
    join_date: '2024-05-10',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PLAT,
    position_id: POS_IDS.SWE_SR,
    job_level_id: LEVEL_IDS.L3,
    direct_manager_id: EMP_IDS.BUDI,
    contract_start_date: '2024-05-10',
    contract_end_date: null,
    probation_end_date: '2024-08-10',
    is_active: true,
    created_at: '2026-01-16T08:00:00Z',
    updated_at: '2026-01-16T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000010',
    user_id: null,
    employee_number: 'EMP-0010',
    full_name: 'Putri Wulandari',
    preferred_name: 'Putri',
    gender: 'FEMALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1997-01-25',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'putri.w@gmail.com',
    company_email: 'putri.wulandari@company.local',
    phone_number: '+62 813-8001-0010',
    photo_data_url: null,
    join_date: '2025-03-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PROD,
    position_id: POS_IDS.SWE,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.BUDI,
    contract_start_date: '2025-03-01',
    contract_end_date: null,
    probation_end_date: '2025-06-01',
    is_active: true,
    created_at: '2026-01-17T08:00:00Z',
    updated_at: '2026-01-17T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000011',
    user_id: null,
    employee_number: 'EMP-0011',
    full_name: 'Rizky Ramadhan',
    preferred_name: 'Rizky',
    gender: 'MALE',
    place_of_birth: 'Bogor',
    date_of_birth: '1999-06-08',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'rizky.r@gmail.com',
    company_email: 'rizky.ramadhan@company.local',
    phone_number: '+62 814-8001-0011',
    photo_data_url: null,
    join_date: '2026-12-05',
    employment_type: 'PROBATION',
    employment_status: 'PROBATION',
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PROD,
    position_id: POS_IDS.SWE,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.BUDI,
    contract_start_date: '2026-12-05',
    contract_end_date: '2027-03-05',
    probation_end_date: '2027-03-05',
    is_active: true,
    created_at: '2026-12-05T08:00:00Z',
    updated_at: '2026-12-05T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000012',
    user_id: null,
    employee_number: 'EMP-0012',
    full_name: 'Larasati Dewi',
    preferred_name: 'Laras',
    gender: 'FEMALE',
    place_of_birth: 'Solo',
    date_of_birth: '1995-04-14',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'laras.dewi@gmail.com',
    company_email: 'larasati.dewi@company.local',
    phone_number: '+62 815-8001-0012',
    photo_data_url: null,
    join_date: '2024-07-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.HR,
    division_id: DIV_IDS.TA,
    position_id: POS_IDS.HR_SPEC,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.NADIA,
    contract_start_date: '2024-07-01',
    contract_end_date: null,
    probation_end_date: '2024-10-01',
    is_active: true,
    created_at: '2026-01-18T08:00:00Z',
    updated_at: '2026-01-18T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000013',
    user_id: null,
    employee_number: 'EMP-0013',
    full_name: 'Bagas Prakoso',
    preferred_name: 'Bagas',
    gender: 'MALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1996-10-02',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'bagas.p@gmail.com',
    company_email: 'bagas.prakoso@company.local',
    phone_number: '+62 816-8001-0013',
    photo_data_url: null,
    join_date: '2025-01-15',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.FIN,
    division_id: DIV_IDS.PAY,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.SITI,
    contract_start_date: '2025-01-15',
    contract_end_date: null,
    probation_end_date: '2025-04-15',
    is_active: true,
    created_at: '2026-01-19T08:00:00Z',
    updated_at: '2026-01-19T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000014',
    user_id: null,
    employee_number: 'EMP-0014',
    full_name: 'Novi Anggraini',
    preferred_name: 'Novi',
    gender: 'FEMALE',
    place_of_birth: 'Malang',
    date_of_birth: '1997-11-19',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'novi.ang@gmail.com',
    company_email: 'novi.anggraini@company.local',
    phone_number: '+62 817-8001-0014',
    photo_data_url: null,
    join_date: '2025-08-01',
    employment_type: 'CONTRACT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.FIN,
    division_id: DIV_IDS.PAY,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: EMP_IDS.SITI,
    contract_start_date: '2025-08-01',
    contract_end_date: '2027-08-01',
    probation_end_date: null,
    is_active: true,
    created_at: '2026-01-20T08:00:00Z',
    updated_at: '2026-01-20T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000015',
    user_id: null,
    employee_number: 'EMP-0015',
    full_name: 'Eko Prasetyo',
    preferred_name: 'Eko',
    gender: 'MALE',
    place_of_birth: 'Surabaya',
    date_of_birth: '1994-06-30',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'eko.p@gmail.com',
    company_email: 'eko.prasetyo@company.local',
    phone_number: '+62 818-8001-0015',
    photo_data_url: null,
    join_date: '2024-04-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.NADIA,
    contract_start_date: '2024-04-01',
    contract_end_date: null,
    probation_end_date: '2024-07-01',
    is_active: true,
    created_at: '2026-01-21T08:00:00Z',
    updated_at: '2026-01-21T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000016',
    user_id: null,
    employee_number: 'EMP-0016',
    full_name: 'Tari Melati',
    preferred_name: 'Tari',
    gender: 'FEMALE',
    place_of_birth: 'Denpasar',
    date_of_birth: '1998-08-17',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'tari.melati@gmail.com',
    company_email: 'tari.melati@company.local',
    phone_number: '+62 819-8001-0016',
    photo_data_url: null,
    join_date: '2026-10-01',
    employment_type: 'INTERNSHIP',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: EMP_IDS.NADIA,
    contract_start_date: '2026-10-01',
    contract_end_date: '2027-04-01',
    probation_end_date: null,
    is_active: true,
    created_at: '2026-10-01T08:00:00Z',
    updated_at: '2026-10-01T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000017',
    user_id: null,
    employee_number: 'EMP-0017',
    full_name: 'Kevin Wijaya',
    preferred_name: 'Kevin',
    gender: 'MALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1990-10-12',
    marital_status: 'MARRIED',
    nationality: 'Indonesia',
    personal_email: 'kevin.wijaya@gmail.com',
    company_email: 'kevin.wijaya@company.local',
    phone_number: '+62 812-8001-0017',
    photo_data_url: null,
    join_date: '2024-03-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.SALES,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L4,
    direct_manager_id: null,
    contract_start_date: '2024-03-01',
    contract_end_date: null,
    probation_end_date: '2024-06-01',
    is_active: true,
    created_at: '2026-01-22T08:00:00Z',
    updated_at: '2026-01-22T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000018',
    user_id: null,
    employee_number: 'EMP-0018',
    full_name: 'Ayu Permata',
    preferred_name: 'Ayu',
    gender: 'FEMALE',
    place_of_birth: 'Bandung',
    date_of_birth: '1996-05-20',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'ayu.permata@gmail.com',
    company_email: 'ayu.permata@company.local',
    phone_number: '+62 813-8001-0018',
    photo_data_url: null,
    join_date: '2025-06-15',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.JKT,
    department_id: DEPT_IDS.SALES,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: '80000000-0000-4000-8000-000000000017',
    contract_start_date: '2025-06-15',
    contract_end_date: null,
    probation_end_date: '2025-09-15',
    is_active: true,
    created_at: '2026-01-23T08:00:00Z',
    updated_at: '2026-01-23T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
  {
    id: '80000000-0000-4000-8000-000000000019',
    user_id: null,
    employee_number: 'EMP-0019',
    full_name: 'Dian Pertiwi',
    preferred_name: 'Dian',
    gender: 'FEMALE',
    place_of_birth: 'Jakarta',
    date_of_birth: '1998-12-09',
    marital_status: 'SINGLE',
    nationality: 'Indonesia',
    personal_email: 'dian.pertiwi@gmail.com',
    company_email: 'dian.pertiwi@company.local',
    phone_number: '+62 815-8001-0019',
    photo_data_url: null,
    join_date: '2026-11-10',
    employment_type: 'CONTRACT',
    employment_status: 'ACTIVE',
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.SALES,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: '80000000-0000-4000-8000-000000000017',
    contract_start_date: '2026-11-10',
    contract_end_date: '2027-11-09',
    probation_end_date: null,
    is_active: true,
    created_at: '2026-11-10T08:00:00Z',
    updated_at: '2026-11-10T08:00:00Z',
    addresses: [],
    contacts: [],
    contracts: [],
  },
];

interface MockHistoryRecord {
  id: string;
  employee_id: string;
  change_type: string;
  effective_date: string;
  apply_status?: EmployeeHistoryApplyStatus;
  previous_values: Record<string, unknown>;
  new_values: Record<string, unknown>;
  branch_id: string | null;
  department_id: string | null;
  division_id: string | null;
  position_id: string | null;
  job_level_id: string | null;
  direct_manager_id: string | null;
  employment_type: EmploymentType | null;
  employment_status: EmploymentStatus | null;
  reason: string | null;
  changed_by: string | null;
  created_at: string;
}

const historiesStore: MockHistoryRecord[] = [
  {
    id: '90000000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.DIMAS,
    change_type: 'HIRE',
    effective_date: '2026-12-01',
    previous_values: {},
    new_values: { employment_type: 'PROBATION', employment_status: 'PROBATION' },
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PLAT,
    position_id: POS_IDS.SWE,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.BUDI,
    employment_type: 'PROBATION',
    employment_status: 'PROBATION',
    reason: 'Initial onboarding (Q4 engineering intake)',
    changed_by: USER_IDS.HR_MGR,
    created_at: '2026-12-01T08:30:00Z',
  },
  {
    id: '90000000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.ANDI,
    change_type: 'HIRE',
    effective_date: '2026-11-25',
    previous_values: {},
    new_values: { employment_type: 'CONTRACT', employment_status: 'ACTIVE' },
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: EMP_IDS.NADIA,
    employment_type: 'CONTRACT',
    employment_status: 'ACTIVE',
    reason: 'Surabaya regional expansion',
    changed_by: USER_IDS.HR_MGR,
    created_at: '2026-11-25T09:00:00Z',
  },
  {
    id: '90000000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.RINA,
    change_type: 'POSITION_CHANGE',
    effective_date: '2026-08-01',
    previous_values: { position_id: POS_IDS.SWE, job_level_id: LEVEL_IDS.L2 },
    new_values: { position_id: POS_IDS.SWE_SR, job_level_id: LEVEL_IDS.L3 },
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PROD,
    position_id: POS_IDS.SWE_SR,
    job_level_id: LEVEL_IDS.L3,
    direct_manager_id: EMP_IDS.BUDI,
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    reason: 'Mid-year merit promotion to Senior Software Engineer',
    changed_by: USER_IDS.ADMIN,
    created_at: '2026-08-01T09:00:00Z',
  },
  {
    id: '90000000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.RINA,
    change_type: 'HIRE',
    effective_date: '2024-02-01',
    previous_values: {},
    new_values: { employment_type: 'PERMANENT', employment_status: 'ACTIVE' },
    branch_id: BRANCH_IDS.BDG,
    department_id: DEPT_IDS.ENG,
    division_id: DIV_IDS.PROD,
    position_id: POS_IDS.SWE,
    job_level_id: LEVEL_IDS.L2,
    direct_manager_id: EMP_IDS.BUDI,
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    reason: 'Initial onboarding',
    changed_by: USER_IDS.HR_MGR,
    created_at: '2024-02-01T08:00:00Z',
  },
  {
    id: '90000000-0000-4000-8000-000000000005',
    employee_id: EMP_IDS.HENDRA,
    change_type: 'STATUS_CHANGE',
    effective_date: '2026-10-31',
    previous_values: { is_active: true, employment_status: 'ACTIVE' },
    new_values: { is_active: false, employment_status: 'RESIGNED' },
    branch_id: BRANCH_IDS.SBY,
    department_id: DEPT_IDS.OPS,
    division_id: null,
    position_id: POS_IDS.OPS_SPEC,
    job_level_id: LEVEL_IDS.L1,
    direct_manager_id: null,
    employment_type: 'CONTRACT',
    employment_status: 'RESIGNED',
    reason: 'Contract completion and voluntary resignation',
    changed_by: USER_IDS.HR_MGR,
    created_at: '2026-10-31T17:00:00Z',
  },
];

const documentsStore: MockDocumentRecord[] = [
  {
    id: '95000000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.RINA,
    document_type: 'CONTRACT',
    title: 'Signed Promotion Addendum 2026',
    file_name: 'rina_wijaya_promotion_2026.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 248320,
    uploaded_by: USER_IDS.HR_MGR,
    uploaded_by_name: 'Nadia Kusuma',
    created_at: '2026-08-01T10:15:00Z',
  },
  {
    id: '95000000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.BUDI,
    document_type: 'CONTRACT',
    title: 'Permanent Employment Agreement',
    file_name: 'budi_santoso_pkwtt.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 312450,
    uploaded_by: USER_IDS.ADMIN,
    uploaded_by_name: 'System Super Admin',
    created_at: '2026-01-05T09:00:00Z',
  },
];

interface MockAttendanceRecord {
  id: string;
  employee_id: string;
  attendance_date: string;
  clock_in: string | null;
  clock_out: string | null;
  original_clock_in?: string | null;
  original_clock_out?: string | null;
  status: AttendanceStatus;
  work_mode: WorkMode;
  source?: AttendanceSource;
  geofence_status?: GeofenceStatus;
  geofence_distance_m?: number | null;
  location_label?: string | null;
  photo_name?: string | null;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

function offsetDateIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function currentTimeHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function calculateWorkHours(clockIn: string | null, clockOut: string | null): number | null {
  if (!clockIn || !clockOut) return null;
  const [h1, m1] = clockIn.split(':').map(Number);
  const [h2, m2] = clockOut.split(':').map(Number);
  if (
    h1 === undefined ||
    m1 === undefined ||
    h2 === undefined ||
    m2 === undefined ||
    Number.isNaN(h1) ||
    Number.isNaN(m1) ||
    Number.isNaN(h2) ||
    Number.isNaN(m2)
  ) {
    return null;
  }
  const diffMinutes = h2 * 60 + m2 - (h1 * 60 + m1);
  if (diffMinutes <= 0) return 0;
  return Math.round((diffMinutes / 60) * 10) / 10;
}

const attendanceStore: MockAttendanceRecord[] = [
  {
    id: '97000000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.BUDI,
    attendance_date: todayIso(),
    clock_in: '08:42',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: 'Engineering architecture sync at HQ',
    updated_by: USER_IDS.DEPT_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.NADIA,
    attendance_date: todayIso(),
    clock_in: '08:55',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: 'HR onboarding review',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.DIMAS,
    attendance_date: todayIso(),
    clock_in: '09:24',
    clock_out: null,
    status: 'LATE',
    work_mode: 'WFH',
    notes: 'Traffic delay before remote setup',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.SITI,
    attendance_date: todayIso(),
    clock_in: '08:50',
    clock_out: '17:15',
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: 'Monthly payroll closing',
    updated_by: USER_IDS.ADMIN,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000005',
    employee_id: EMP_IDS.ANDI,
    attendance_date: todayIso(),
    clock_in: null,
    clock_out: null,
    status: 'ON_LEAVE',
    work_mode: 'FIELD',
    notes: 'Approved annual leave (1 day)',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000009',
    employee_id: '80000000-0000-4000-8000-000000000009',
    attendance_date: todayIso(),
    clock_in: '08:40',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFH',
    notes: 'Platform sprint tasks',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000010',
    employee_id: '80000000-0000-4000-8000-000000000010',
    attendance_date: todayIso(),
    clock_in: '08:51',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: null,
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000011',
    employee_id: '80000000-0000-4000-8000-000000000012',
    attendance_date: todayIso(),
    clock_in: '09:15',
    clock_out: null,
    status: 'LATE',
    work_mode: 'WFO',
    notes: 'Morning commute delay',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000012',
    employee_id: '80000000-0000-4000-8000-000000000013',
    attendance_date: todayIso(),
    clock_in: '08:45',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: null,
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000013',
    employee_id: '80000000-0000-4000-8000-000000000015',
    attendance_date: todayIso(),
    clock_in: '08:49',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: null,
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000014',
    employee_id: '80000000-0000-4000-8000-000000000017',
    attendance_date: todayIso(),
    clock_in: '08:30',
    clock_out: null,
    status: 'PRESENT',
    work_mode: 'FIELD',
    notes: 'Enterprise client pitch',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000015',
    employee_id: '80000000-0000-4000-8000-000000000018',
    attendance_date: todayIso(),
    clock_in: '09:10',
    clock_out: null,
    status: 'LATE',
    work_mode: 'WFO',
    notes: null,
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000006',
    employee_id: EMP_IDS.BUDI,
    attendance_date: offsetDateIso(1),
    clock_in: '08:38',
    clock_out: '17:45',
    status: 'PRESENT',
    work_mode: 'WFO',
    notes: null,
    updated_by: USER_IDS.DEPT_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000007',
    employee_id: EMP_IDS.RINA,
    attendance_date: offsetDateIso(1),
    clock_in: '08:52',
    clock_out: '17:30',
    status: 'PRESENT',
    work_mode: 'WFH',
    notes: 'Frontend sprint release',
    updated_by: USER_IDS.EMP,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '97000000-0000-4000-8000-000000000008',
    employee_id: EMP_IDS.NADIA,
    attendance_date: offsetDateIso(1),
    clock_in: '09:12',
    clock_out: '18:00',
    status: 'LATE',
    work_mode: 'WFO',
    notes: 'External vendor meeting',
    updated_by: USER_IDS.HR_MGR,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
];

function hydrateAttendanceRecord(rec: MockAttendanceRecord): AttendanceRecord {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const branch = branchesStore.find((b) => b.id === emp?.branch_id);
  const pos = positionsStore.find((p) => p.id === emp?.position_id);
  const updater = rec.updated_by ? usersStore.find((u) => u.id === rec.updated_by) : null;
  const shiftStart = '09:00';
  const shiftEnd = '17:00';
  const grace = attendancePolicyStore.default_grace_period_minutes;
  const lateMinutes = calcLateMinutes(rec.clock_in, shiftStart, grace);
  const earlyLeaveMinutes = calcEarlyLeaveMinutes(rec.clock_out, shiftEnd);
  const hasPendingCorrection = attendanceCorrectionsStore.some(
    (c) =>
      c.employee_id === rec.employee_id &&
      c.attendance_date === rec.attendance_date &&
      c.status === 'PENDING'
  );
  const isPeriodLocked = lockedPeriodsStore.some(
    (lp) => lp.period === rec.attendance_date.slice(0, 7)
  );

  return {
    id: rec.id,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    branch_id: emp?.branch_id ?? '',
    branch_name: branch?.branch_name ?? '-',
    position_name: pos?.position_name ?? '-',
    attendance_date: rec.attendance_date,
    shift_name: 'Regular Office (09:00–17:00)',
    shift_start: shiftStart,
    shift_end: shiftEnd,
    grace_period_minutes: grace,
    clock_in: rec.clock_in,
    clock_out: rec.clock_out,
    original_clock_in: rec.original_clock_in ?? null,
    original_clock_out: rec.original_clock_out ?? null,
    work_hours: calculateWorkHours(rec.clock_in, rec.clock_out),
    late_minutes: lateMinutes,
    early_leave_minutes: earlyLeaveMinutes,
    status: rec.status,
    work_mode: rec.work_mode,
    source: rec.source ?? 'WEB_PWA',
    geofence_status: rec.geofence_status ?? (rec.work_mode === 'WFO' ? 'IN_RADIUS' : 'NOT_APPLICABLE'),
    geofence_distance_m: rec.geofence_distance_m ?? (rec.work_mode === 'WFO' ? 35 : null),
    location_label: rec.location_label ?? (rec.work_mode === 'WFO' ? branch?.branch_name ?? 'HQ Jakarta' : rec.work_mode),
    photo_name: rec.photo_name ?? null,
    has_pending_correction: hasPendingCorrection,
    is_period_locked: isPeriodLocked,
    notes: rec.notes,
    updated_by_name: updater?.full_name ?? null,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

interface MockLeaveRecord {
  id: string;
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

function calculateInclusiveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

const leaveRequestsStore: MockLeaveRecord[] = [
  {
    id: '98000000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.ANDI,
    leave_type: 'ANNUAL',
    start_date: todayIso(),
    end_date: todayIso(),
    total_days: 1,
    reason: 'Family administrative errands in Surabaya',
    status: 'APPROVED',
    reviewed_by: USER_IDS.HR_MGR,
    reviewed_at: nowIso(),
    review_notes: 'Approved, handover completed',
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-11T10:15:00Z',
  },
  {
    id: '98000000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.RINA,
    leave_type: 'ANNUAL',
    start_date: offsetDateIso(-5),
    end_date: offsetDateIso(-7),
    total_days: 3,
    reason: 'Year-end family trip to Yogyakarta',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    created_at: '2026-12-14T11:30:00Z',
    updated_at: '2026-12-14T11:30:00Z',
  },
  {
    id: '98000000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.DIMAS,
    leave_type: 'SICK',
    start_date: offsetDateIso(3),
    end_date: offsetDateIso(3),
    total_days: 1,
    reason: 'Seasonal flu and medical rest',
    status: 'APPROVED',
    reviewed_by: USER_IDS.DEPT_MGR,
    reviewed_at: '2026-12-13T08:45:00Z',
    review_notes: 'Get well soon',
    created_at: '2026-12-13T07:30:00Z',
    updated_at: '2026-12-13T08:45:00Z',
  },
  {
    id: '98000000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.SITI,
    leave_type: 'EMERGENCY',
    start_date: offsetDateIso(-2),
    end_date: offsetDateIso(-2),
    total_days: 1,
    reason: 'Urgent home plumbing repair',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    created_at: '2026-12-15T14:20:00Z',
    updated_at: '2026-12-15T14:20:00Z',
  },
  {
    id: '98000000-0000-4000-8000-000000000005',
    employee_id: EMP_IDS.BUDI,
    leave_type: 'ANNUAL',
    start_date: '2026-11-12',
    end_date: '2026-11-13',
    total_days: 2,
    reason: 'Personal break after Q4 release',
    status: 'APPROVED',
    reviewed_by: USER_IDS.ADMIN,
    reviewed_at: '2026-11-10T10:00:00Z',
    review_notes: 'Approved',
    created_at: '2026-11-08T09:00:00Z',
    updated_at: '2026-11-10T10:00:00Z',
  },
];

function hydrateLeaveRequest(rec: MockLeaveRecord): LeaveRequestItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const pos = positionsStore.find((p) => p.id === emp?.position_id);
  const reviewer = rec.reviewed_by ? usersStore.find((u) => u.id === rec.reviewed_by) : null;

  return {
    id: rec.id,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    position_name: pos?.position_name ?? '-',
    leave_type: rec.leave_type,
    start_date: rec.start_date,
    end_date: rec.end_date,
    total_days: rec.total_days,
    reason: rec.reason,
    status: rec.status,
    reviewed_by_name: reviewer?.full_name ?? null,
    reviewed_at: rec.reviewed_at,
    review_notes: rec.review_notes,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

interface MockAssetRecord {
  id: string;
  asset_code: string;
  asset_name: string;
  category: AssetCategory;
  serial_number: string | null;
  brand_model: string | null;
  purchase_date: string | null;
  purchase_value: number;
  condition: AssetCondition;
  status: AssetStatus;
  assigned_to_id: string | null;
  assigned_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const assetsStore: MockAssetRecord[] = [
  {
    id: '99400000-0000-4000-8000-000000000001',
    asset_code: 'AST-LPT-001',
    asset_name: 'MacBook Pro 14" M3',
    category: 'LAPTOP',
    serial_number: 'C02YM2K8JG5H',
    brand_model: 'Apple MacBook Pro 14 M3 16GB/512GB',
    purchase_date: '2024-02-01',
    purchase_value: 28_500_000,
    condition: 'GOOD',
    status: 'ASSIGNED',
    assigned_to_id: EMP_IDS.RINA,
    assigned_date: '2024-02-05',
    notes: 'Primary engineering workstation',
    created_at: '2024-02-01T08:00:00Z',
    updated_at: '2024-02-05T09:00:00Z',
  },
  {
    id: '99400000-0000-4000-8000-000000000002',
    asset_code: 'AST-LPT-002',
    asset_name: 'ThinkPad X1 Carbon Gen 11',
    category: 'LAPTOP',
    serial_number: 'PF3X9K12',
    brand_model: 'Lenovo ThinkPad X1 Carbon',
    purchase_date: '2024-01-15',
    purchase_value: 24_000_000,
    condition: 'GOOD',
    status: 'ASSIGNED',
    assigned_to_id: EMP_IDS.BUDI,
    assigned_date: '2024-01-20',
    notes: 'Engineering Manager laptop',
    created_at: '2024-01-15T08:00:00Z',
    updated_at: '2024-01-20T09:00:00Z',
  },
  {
    id: '99400000-0000-4000-8000-000000000003',
    asset_code: 'AST-MON-001',
    asset_name: 'Dell UltraSharp 27" 4K',
    category: 'MONITOR',
    serial_number: 'CN-0X92M1-74261',
    brand_model: 'Dell U2723QE',
    purchase_date: '2025-05-10',
    purchase_value: 9_200_000,
    condition: 'NEW',
    status: 'AVAILABLE',
    assigned_to_id: null,
    assigned_date: null,
    notes: 'Stored in Jakarta HQ IT rack',
    created_at: '2025-05-10T08:00:00Z',
    updated_at: '2025-05-10T08:00:00Z',
  },
  {
    id: '99400000-0000-4000-8000-000000000004',
    asset_code: 'AST-MOB-001',
    asset_name: 'iPhone 15 Pro (Corporate)',
    category: 'MOBILE',
    serial_number: 'F2LX9821Q1',
    brand_model: 'Apple iPhone 15 Pro 256GB',
    purchase_date: '2025-03-01',
    purchase_value: 19_500_000,
    condition: 'GOOD',
    status: 'ASSIGNED',
    assigned_to_id: '80000000-0000-4000-8000-000000000017',
    assigned_date: '2025-03-05',
    notes: 'Enterprise sales hotline device',
    created_at: '2025-03-01T08:00:00Z',
    updated_at: '2025-03-05T09:00:00Z',
  },
  {
    id: '99400000-0000-4000-8000-000000000005',
    asset_code: 'AST-LPT-003',
    asset_name: 'MacBook Air M2 13"',
    category: 'LAPTOP',
    serial_number: 'C02ZP441MD6R',
    brand_model: 'Apple MacBook Air M2',
    purchase_date: '2023-11-20',
    purchase_value: 17_800_000,
    condition: 'FAIR',
    status: 'MAINTENANCE',
    assigned_to_id: null,
    assigned_date: null,
    notes: 'Battery replacement at authorized service center',
    created_at: '2023-11-20T08:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
  },
  {
    id: '99400000-0000-4000-8000-000000000006',
    asset_code: 'AST-FRN-001',
    asset_name: 'Ergonomic Task Chair',
    category: 'FURNITURE',
    serial_number: 'HM-AER-2024-88',
    brand_model: 'Herman Miller Aeron B',
    purchase_date: '2024-06-01',
    purchase_value: 16_000_000,
    condition: 'GOOD',
    status: 'ASSIGNED',
    assigned_to_id: EMP_IDS.NADIA,
    assigned_date: '2024-06-05',
    notes: 'Jakarta HQ Room 3B',
    created_at: '2024-06-01T08:00:00Z',
    updated_at: '2024-06-05T09:00:00Z',
  },
];

function hydrateAssetItem(rec: MockAssetRecord): AssetItem {
  const emp = rec.assigned_to_id
    ? employeesStore.find((e) => e.id === rec.assigned_to_id)
    : undefined;
  const dept = emp ? departmentsStore.find((d) => d.id === emp.department_id) : undefined;

  return {
    id: rec.id,
    asset_code: rec.asset_code,
    asset_name: rec.asset_name,
    category: rec.category,
    serial_number: rec.serial_number,
    brand_model: rec.brand_model,
    purchase_date: rec.purchase_date,
    purchase_value: rec.purchase_value,
    condition: rec.condition,
    status: rec.status,
    assigned_to_id: rec.assigned_to_id,
    assigned_to_number: emp?.employee_number ?? null,
    assigned_to_name: emp?.full_name ?? null,
    assigned_department_name: dept?.department_name ?? null,
    assigned_date: rec.assigned_date,
    notes: rec.notes,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

function isAssetVisibleToUser(rec: MockAssetRecord, authed: AuthenticatedUser, scope: DataScope): boolean {
  if (scope === 'ALL') return true;
  if (!rec.assigned_to_id) return false;
  const emp = employeesStore.find((e) => e.id === rec.assigned_to_id);
  return emp ? isEmployeeInScope(emp, authed, scope) : false;
}

interface MockTaskRecord {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  department_id: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const tasksStore: MockTaskRecord[] = [
  {
    id: '99500000-0000-4000-8000-000000000001',
    task_code: 'TSK-101',
    title: 'Finalize Q4 Engineering Performance Reviews',
    description: 'Complete calibration notes for platform and product engineers.',
    assignee_id: EMP_IDS.BUDI,
    department_id: DEPT_IDS.ENG,
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    due_date: offsetDateIso(-3),
    created_by: USER_IDS.HR_MGR,
    created_at: '2026-12-10T09:00:00Z',
    updated_at: '2026-12-16T08:00:00Z',
  },
  {
    id: '99500000-0000-4000-8000-000000000002',
    task_code: 'TSK-102',
    title: 'Migrate HRIS Frontend Design System',
    description: 'Apply flat border-first UI and reusable DateRangePicker/SearchableSelect.',
    assignee_id: EMP_IDS.RINA,
    department_id: DEPT_IDS.ENG,
    priority: 'URGENT',
    status: 'IN_REVIEW',
    due_date: todayIso(),
    created_by: USER_IDS.DEPT_MGR,
    created_at: '2026-12-12T08:00:00Z',
    updated_at: nowIso(),
  },
  {
    id: '99500000-0000-4000-8000-000000000003',
    task_code: 'TSK-103',
    title: 'Prepare New Hire Onboarding Kit (Jan 2027)',
    description: 'Coordinate laptops, ID badges, and welcome orientation schedule.',
    assignee_id: EMP_IDS.NADIA,
    department_id: DEPT_IDS.HR,
    priority: 'MEDIUM',
    status: 'TODO',
    due_date: offsetDateIso(-7),
    created_by: USER_IDS.ADMIN,
    created_at: '2026-12-14T10:00:00Z',
    updated_at: '2026-12-14T10:00:00Z',
  },
  {
    id: '99500000-0000-4000-8000-000000000004',
    task_code: 'TSK-104',
    title: 'Verify December PPh21 & BPJS Deductions',
    description: 'Cross-check draft payroll calculations before final disbursement.',
    assignee_id: EMP_IDS.SITI,
    department_id: DEPT_IDS.FIN,
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    due_date: offsetDateIso(-2),
    created_by: USER_IDS.ADMIN,
    created_at: '2026-12-15T09:00:00Z',
    updated_at: '2026-12-16T09:00:00Z',
  },
  {
    id: '99500000-0000-4000-8000-000000000005',
    task_code: 'TSK-105',
    title: 'Enterprise Client Q1 Sales Pipeline Deck',
    description: 'Compile regional targets for Jakarta and Bandung accounts.',
    assignee_id: '80000000-0000-4000-8000-000000000017',
    department_id: DEPT_IDS.SALES,
    priority: 'MEDIUM',
    status: 'DONE',
    due_date: offsetDateIso(2),
    created_by: USER_IDS.ADMIN,
    created_at: '2026-12-05T08:00:00Z',
    updated_at: '2026-12-14T16:00:00Z',
  },
  {
    id: '99500000-0000-4000-8000-000000000006',
    task_code: 'TSK-106',
    title: 'Complete Security & Compliance Onboarding Quiz',
    description: 'Mandatory 30-day probation security training.',
    assignee_id: EMP_IDS.DIMAS,
    department_id: DEPT_IDS.ENG,
    priority: 'LOW',
    status: 'TODO',
    due_date: offsetDateIso(-5),
    created_by: USER_IDS.DEPT_MGR,
    created_at: '2026-12-11T09:00:00Z',
    updated_at: '2026-12-11T09:00:00Z',
  },
];

function hydrateTaskItem(rec: MockTaskRecord): TaskItem {
  const emp = rec.assignee_id ? employeesStore.find((e) => e.id === rec.assignee_id) : undefined;
  const dept = departmentsStore.find((d) => d.id === rec.department_id);
  const creator = rec.created_by ? usersStore.find((u) => u.id === rec.created_by) : undefined;

  return {
    id: rec.id,
    task_code: rec.task_code,
    title: rec.title,
    description: rec.description,
    assignee_id: rec.assignee_id,
    assignee_number: emp?.employee_number ?? null,
    assignee_name: emp?.full_name ?? null,
    department_id: rec.department_id,
    department_name: dept?.department_name ?? '-',
    priority: rec.priority,
    status: rec.status,
    due_date: rec.due_date,
    created_by_name: creator?.full_name ?? null,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

function isTaskVisibleToUser(rec: MockTaskRecord, authed: AuthenticatedUser, scope: DataScope): boolean {
  if (scope === 'ALL') return true;
  if (scope === 'DEPARTMENT') {
    return Boolean(authed.department_id && rec.department_id === authed.department_id);
  }
  if (scope === 'OWN') {
    return Boolean(authed.employee_id && rec.assignee_id === authed.employee_id);
  }
  return false;
}

interface MockCareerMovementRecord {
  id: string;
  movement_code: string;
  employee_id: string;
  movement_type: CareerMovementType;
  effective_date: string;
  status: CareerMovementStatus;
  previous_department_id: string;
  new_department_id: string;
  previous_position_id: string;
  new_position_id: string;
  previous_job_level_id: string;
  new_job_level_id: string;
  previous_branch_id: string | null;
  new_branch_id: string | null;
  reason: string | null;
  notes: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

const careerMovementsStore: MockCareerMovementRecord[] = [
  {
    id: '95000000-0000-4000-8000-000000000001',
    movement_code: 'CAR-2026-001',
    employee_id: EMP_IDS.DIMAS,
    movement_type: 'PROMOTION',
    effective_date: '2026-10-01',
    status: 'EFFECTIVE',
    previous_department_id: DEPT_IDS.ENG,
    new_department_id: DEPT_IDS.ENG,
    previous_position_id: POS_IDS.SWE,
    new_position_id: POS_IDS.SWE_SR,
    previous_job_level_id: LEVEL_IDS.L2,
    new_job_level_id: LEVEL_IDS.L3,
    previous_branch_id: BRANCH_IDS.JKT,
    new_branch_id: BRANCH_IDS.JKT,
    reason: 'Exceeded Q3 engineering delivery targets and mentored junior engineers.',
    notes: 'Approved in Q3 Talent Review cycle.',
    approved_by: USER_IDS.HR_MGR,
    created_at: '2026-09-20T08:00:00Z',
    updated_at: '2026-10-01T02:00:00Z',
  },
  {
    id: '95000000-0000-4000-8000-000000000002',
    movement_code: 'CAR-2026-002',
    employee_id: EMP_IDS.SITI,
    movement_type: 'CONFIRMATION',
    effective_date: '2026-11-01',
    status: 'EFFECTIVE',
    previous_department_id: DEPT_IDS.OPS,
    new_department_id: DEPT_IDS.OPS,
    previous_position_id: POS_IDS.OPS_SPEC,
    new_position_id: POS_IDS.OPS_SPEC,
    previous_job_level_id: LEVEL_IDS.L1,
    new_job_level_id: LEVEL_IDS.L2,
    previous_branch_id: BRANCH_IDS.JKT,
    new_branch_id: BRANCH_IDS.BDG,
    reason: 'Passed 6-month probation with strong operational SLA scores.',
    notes: 'Relocated to Bandung Tech Hub upon confirmation.',
    approved_by: USER_IDS.HR_MGR,
    created_at: '2026-10-22T09:30:00Z',
    updated_at: '2026-11-01T01:00:00Z',
  },
  {
    id: '95000000-0000-4000-8000-000000000003',
    movement_code: 'CAR-2026-003',
    employee_id: EMP_IDS.RINA,
    movement_type: 'JOB_LEVEL_CHANGE',
    effective_date: '2026-12-01',
    status: 'EFFECTIVE',
    previous_department_id: DEPT_IDS.ENG,
    new_department_id: DEPT_IDS.ENG,
    previous_position_id: POS_IDS.SWE,
    new_position_id: POS_IDS.SWE_SR,
    previous_job_level_id: LEVEL_IDS.L2,
    new_job_level_id: LEVEL_IDS.L3,
    previous_branch_id: BRANCH_IDS.JKT,
    new_branch_id: BRANCH_IDS.JKT,
    reason: 'Mid-year competency band upgrade following architecture certification.',
    notes: 'Updated compensation grade in December payroll cycle.',
    approved_by: USER_IDS.ADMIN,
    created_at: '2026-11-18T10:15:00Z',
    updated_at: '2026-12-01T03:00:00Z',
  },
  {
    id: '95000000-0000-4000-8000-000000000004',
    movement_code: 'CAR-2026-004',
    employee_id: EMP_IDS.ANDI,
    movement_type: 'TRANSFER',
    effective_date: '2026-12-28',
    status: 'PLANNED',
    previous_department_id: DEPT_IDS.ENG,
    new_department_id: DEPT_IDS.OPS,
    previous_position_id: POS_IDS.SWE,
    new_position_id: POS_IDS.OPS_SPEC,
    previous_job_level_id: LEVEL_IDS.L2,
    new_job_level_id: LEVEL_IDS.L2,
    previous_branch_id: BRANCH_IDS.JKT,
    new_branch_id: BRANCH_IDS.SBY,
    reason: 'Cross-functional rotation to lead Surabaya operations automation.',
    notes: 'Pending handover of sprint backlog.',
    approved_by: USER_IDS.HR_MGR,
    created_at: '2026-12-10T07:45:00Z',
    updated_at: '2026-12-10T07:45:00Z',
  },
  {
    id: '95000000-0000-4000-8000-000000000005',
    movement_code: 'CAR-2026-005',
    employee_id: EMP_IDS.MAYA,
    movement_type: 'PROMOTION',
    effective_date: '2027-01-05',
    status: 'PLANNED',
    previous_department_id: DEPT_IDS.HR,
    new_department_id: DEPT_IDS.HR,
    previous_position_id: POS_IDS.HR_SPEC,
    new_position_id: POS_IDS.HR_MGR,
    previous_job_level_id: LEVEL_IDS.L2,
    new_job_level_id: LEVEL_IDS.L4,
    previous_branch_id: BRANCH_IDS.JKT,
    new_branch_id: BRANCH_IDS.JKT,
    reason: 'Succession plan progression into People Operations lead.',
    notes: 'Scheduled for Q1 organizational announcement.',
    approved_by: USER_IDS.ADMIN,
    created_at: '2026-12-14T11:20:00Z',
    updated_at: '2026-12-14T11:20:00Z',
  },
];

function hydrateCareerMovement(rec: MockCareerMovementRecord): CareerMovementItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const prevDept = departmentsStore.find((d) => d.id === rec.previous_department_id);
  const newDept = departmentsStore.find((d) => d.id === rec.new_department_id);
  const prevPos = positionsStore.find((p) => p.id === rec.previous_position_id);
  const newPos = positionsStore.find((p) => p.id === rec.new_position_id);
  const prevLvl = jobLevelsStore.find((l) => l.id === rec.previous_job_level_id);
  const newLvl = jobLevelsStore.find((l) => l.id === rec.new_job_level_id);
  const prevBranch = rec.previous_branch_id ? branchesStore.find((b) => b.id === rec.previous_branch_id) : undefined;
  const newBranch = rec.new_branch_id ? branchesStore.find((b) => b.id === rec.new_branch_id) : undefined;
  const approver = rec.approved_by ? usersStore.find((u) => u.id === rec.approved_by) : undefined;

  return {
    id: rec.id,
    movement_code: rec.movement_code,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    movement_type: rec.movement_type,
    effective_date: rec.effective_date,
    status: rec.status,
    previous_department_id: rec.previous_department_id,
    previous_department_name: prevDept?.department_name ?? '-',
    new_department_id: rec.new_department_id,
    new_department_name: newDept?.department_name ?? '-',
    previous_position_id: rec.previous_position_id,
    previous_position_name: prevPos?.position_name ?? '-',
    new_position_id: rec.new_position_id,
    new_position_name: newPos?.position_name ?? '-',
    previous_job_level_id: rec.previous_job_level_id,
    previous_job_level_name: prevLvl ? `${prevLvl.level_code} · ${prevLvl.level_name}` : '-',
    new_job_level_id: rec.new_job_level_id,
    new_job_level_name: newLvl ? `${newLvl.level_code} · ${newLvl.level_name}` : '-',
    previous_branch_id: rec.previous_branch_id,
    previous_branch_name: prevBranch?.branch_name ?? null,
    new_branch_id: rec.new_branch_id,
    new_branch_name: newBranch?.branch_name ?? null,
    reason: rec.reason,
    notes: rec.notes,
    approved_by_name: approver?.full_name ?? null,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

function isCareerMovementVisibleToUser(
  rec: MockCareerMovementRecord,
  authed: AuthenticatedUser,
  scope: DataScope
): boolean {
  if (scope === 'ALL') return true;
  if (scope === 'DEPARTMENT') {
    return Boolean(
      authed.department_id &&
        (rec.previous_department_id === authed.department_id ||
          rec.new_department_id === authed.department_id)
    );
  }
  if (scope === 'OWN') {
    return Boolean(authed.employee_id && rec.employee_id === authed.employee_id);
  }
  return false;
}

interface MockJobPostingRecord {
  id: string;
  job_code: string;
  title: string;
  department_id: string;
  position_id: string;
  branch_id: string | null;
  employment_type: EmploymentType;
  work_mode: WorkMode;
  headcount: number;
  status: RecruitmentJobStatus;
  closing_date: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface MockApplicantRecord {
  id: string;
  applicant_code: string;
  job_posting_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  source: string;
  stage: RecruitmentCandidateStage;
  applied_date: string;
  expected_salary: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const JOB_IDS = {
  SWE_BACKEND: '96000000-0000-4000-8000-000000000001',
  SALES_EXEC: '96000000-0000-4000-8000-000000000002',
  OPS_COORD: '96000000-0000-4000-8000-000000000003',
  HR_GENERALIST: '96000000-0000-4000-8000-000000000004',
};

const jobPostingsStore: MockJobPostingRecord[] = [
  {
    id: JOB_IDS.SWE_BACKEND,
    job_code: 'REQ-2026-001',
    title: 'Senior Backend Engineer (NestJS / PostgreSQL)',
    department_id: DEPT_IDS.ENG,
    position_id: POS_IDS.SWE_SR,
    branch_id: BRANCH_IDS.JKT,
    employment_type: 'PERMANENT',
    work_mode: 'WFH',
    headcount: 2,
    status: 'OPEN',
    closing_date: '2027-01-31',
    description: 'Build scalable HRIS and payroll microservices with NestJS and PostgreSQL.',
    created_at: '2026-11-15T08:00:00Z',
    updated_at: '2026-12-10T09:00:00Z',
  },
  {
    id: JOB_IDS.SALES_EXEC,
    job_code: 'REQ-2026-002',
    title: 'B2B Enterprise Account Executive',
    department_id: DEPT_IDS.SALES,
    position_id: POS_IDS.OPS_SPEC,
    branch_id: BRANCH_IDS.JKT,
    employment_type: 'PERMANENT',
    work_mode: 'WFO',
    headcount: 2,
    status: 'OPEN',
    closing_date: '2027-01-20',
    description: 'Drive enterprise SaaS sales across Jabodetabek and key accounts.',
    created_at: '2026-11-25T09:30:00Z',
    updated_at: '2026-12-12T10:15:00Z',
  },
  {
    id: JOB_IDS.OPS_COORD,
    job_code: 'REQ-2026-003',
    title: 'Regional Operations Coordinator',
    department_id: DEPT_IDS.OPS,
    position_id: POS_IDS.OPS_SPEC,
    branch_id: BRANCH_IDS.BDG,
    employment_type: 'CONTRACT',
    work_mode: 'WFO',
    headcount: 1,
    status: 'OPEN',
    closing_date: '2026-12-31',
    description: 'Coordinate daily branch logistics, vendor SLA, and facility operations.',
    created_at: '2026-12-01T07:00:00Z',
    updated_at: '2026-12-14T11:00:00Z',
  },
  {
    id: JOB_IDS.HR_GENERALIST,
    job_code: 'REQ-2026-004',
    title: 'People Operations Specialist',
    department_id: DEPT_IDS.HR,
    position_id: POS_IDS.HR_SPEC,
    branch_id: BRANCH_IDS.JKT,
    employment_type: 'PERMANENT',
    work_mode: 'WFH',
    headcount: 1,
    status: 'CLOSED',
    closing_date: '2026-12-10',
    description: 'Handle onboarding, employee relations, and HRIS data governance.',
    created_at: '2026-10-20T08:00:00Z',
    updated_at: '2026-12-11T16:00:00Z',
  },
];

const applicantsStore: MockApplicantRecord[] = [
  {
    id: '97000000-0000-4000-8000-000000000001',
    applicant_code: 'APP-2026-001',
    job_posting_id: JOB_IDS.SWE_BACKEND,
    full_name: 'Bagas Prakoso',
    email: 'bagas.prakoso@mail.com',
    phone: '+62 812-8800-1122',
    source: 'LinkedIn',
    stage: 'INTERVIEW',
    applied_date: '2026-12-03',
    expected_salary: 22000000,
    notes: 'Strong system design and PostgreSQL indexing experience.',
    created_at: '2026-12-03T08:30:00Z',
    updated_at: '2026-12-15T10:00:00Z',
  },
  {
    id: '97000000-0000-4000-8000-000000000002',
    applicant_code: 'APP-2026-002',
    job_posting_id: JOB_IDS.SWE_BACKEND,
    full_name: 'Nadia Kusuma',
    email: 'nadia.kusuma@mail.com',
    phone: '+62 813-7700-3344',
    source: 'Referral',
    stage: 'OFFER',
    applied_date: '2026-11-28',
    expected_salary: 24000000,
    notes: 'Passed technical panel; compensation offer sent.',
    created_at: '2026-11-28T09:00:00Z',
    updated_at: '2026-12-16T14:20:00Z',
  },
  {
    id: '97000000-0000-4000-8000-000000000003',
    applicant_code: 'APP-2026-003',
    job_posting_id: JOB_IDS.SALES_EXEC,
    full_name: 'Rizky Ramadhan',
    email: 'rizky.ramadhan@mail.com',
    phone: '+62 811-5544-9988',
    source: 'Job Portal',
    stage: 'SCREENING',
    applied_date: '2026-12-10',
    expected_salary: 14000000,
    notes: '5 years B2B SaaS quota attainment.',
    created_at: '2026-12-10T11:00:00Z',
    updated_at: '2026-12-12T09:10:00Z',
  },
  {
    id: '97000000-0000-4000-8000-000000000004',
    applicant_code: 'APP-2026-004',
    job_posting_id: JOB_IDS.OPS_COORD,
    full_name: 'Citra Dewi',
    email: 'citra.dewi@mail.com',
    phone: '+62 815-2233-4455',
    source: 'Career Site',
    stage: 'APPLIED',
    applied_date: '2026-12-15',
    expected_salary: 9500000,
    notes: 'Experience in Bandung warehouse & vendor coordination.',
    created_at: '2026-12-15T07:45:00Z',
    updated_at: '2026-12-15T07:45:00Z',
  },
  {
    id: '97000000-0000-4000-8000-000000000005',
    applicant_code: 'APP-2026-005',
    job_posting_id: JOB_IDS.HR_GENERALIST,
    full_name: 'Tania Putri',
    email: 'tania.putri@mail.com',
    phone: '+62 812-9911-2200',
    source: 'LinkedIn',
    stage: 'HIRED',
    applied_date: '2026-11-05',
    expected_salary: 12000000,
    notes: 'Accepted offer, joining January 2027.',
    created_at: '2026-11-05T10:00:00Z',
    updated_at: '2026-12-11T16:00:00Z',
  },
];

function hydrateJobPosting(rec: MockJobPostingRecord): JobPostingItem {
  const dept = departmentsStore.find((d) => d.id === rec.department_id);
  const pos = positionsStore.find((p) => p.id === rec.position_id);
  const branch = rec.branch_id ? branchesStore.find((b) => b.id === rec.branch_id) : undefined;
  const relatedApplicants = applicantsStore.filter((a) => a.job_posting_id === rec.id);

  return {
    id: rec.id,
    job_code: rec.job_code,
    title: rec.title,
    department_id: rec.department_id,
    department_name: dept?.department_name ?? '-',
    position_id: rec.position_id,
    position_name: pos?.position_name ?? '-',
    branch_id: rec.branch_id,
    branch_name: branch?.branch_name ?? null,
    employment_type: rec.employment_type,
    work_mode: rec.work_mode,
    headcount: rec.headcount,
    hired_count: relatedApplicants.filter((a) => a.stage === 'HIRED').length,
    applicant_count: relatedApplicants.length,
    status: rec.status,
    closing_date: rec.closing_date,
    description: rec.description,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

function hydrateApplicant(rec: MockApplicantRecord): RecruitmentApplicantItem {
  const job = jobPostingsStore.find((j) => j.id === rec.job_posting_id);
  const dept = job ? departmentsStore.find((d) => d.id === job.department_id) : undefined;
  return {
    id: rec.id,
    applicant_code: rec.applicant_code,
    job_posting_id: rec.job_posting_id,
    job_code: job?.job_code ?? '-',
    job_title: job?.title ?? 'Unknown Position',
    department_id: job?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    full_name: rec.full_name,
    email: rec.email,
    phone: rec.phone,
    source: rec.source,
    stage: rec.stage,
    applied_date: rec.applied_date,
    expected_salary: rec.expected_salary,
    notes: rec.notes,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

function isJobVisibleToUser(rec: MockJobPostingRecord, authed: AuthenticatedUser, scope: DataScope): boolean {
  if (scope === 'ALL') return true;
  if (scope === 'DEPARTMENT') {
    return Boolean(authed.department_id && rec.department_id === authed.department_id);
  }
  return false;
}

function computeLeaveBalances(employeeId: string | null): LeaveBalanceItem[] {
  const entitlements: Array<{ leave_type: LeaveType; label: string; entitled_days: number }> = [
    { leave_type: 'ANNUAL', label: 'Annual Leave', entitled_days: 12 },
    { leave_type: 'SICK', label: 'Sick Leave', entitled_days: 10 },
    { leave_type: 'EMERGENCY', label: 'Emergency Leave', entitled_days: 3 },
  ];
  const mine = employeeId
    ? leaveRequestsStore.filter((r) => r.employee_id === employeeId)
    : [];
  return entitlements.map((ent) => {
    const used = mine
      .filter((r) => r.leave_type === ent.leave_type && r.status === 'APPROVED')
      .reduce((acc, r) => acc + r.total_days, 0);
    const pending = mine
      .filter((r) => r.leave_type === ent.leave_type && r.status === 'PENDING')
      .reduce((acc, r) => acc + r.total_days, 0);
    return {
      leave_type: ent.leave_type,
      label: ent.label,
      entitled_days: ent.entitled_days,
      used_days: used,
      pending_days: pending,
      remaining_days: Math.max(0, ent.entitled_days - used),
    };
  });
}

interface MockPayrollRecord {
  id: string;
  period: string;
  employee_id: string;
  base_salary: number;
  allowances: number;
  overtime_pay: number;
  deductions: number;
  tax_pph21: number;
  status: PayrollStatus;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const DEFAULT_BASE_BY_LEVEL: Record<string, number> = {
  [LEVEL_IDS.L1]: 7_500_000,
  [LEVEL_IDS.L2]: 12_000_000,
  [LEVEL_IDS.L3]: 18_500_000,
  [LEVEL_IDS.L4]: 26_000_000,
  [LEVEL_IDS.L5]: 38_000_000,
};

const payrollStore: MockPayrollRecord[] = [
  {
    id: '99100000-0000-4000-8000-000000000001',
    period: '2026-12',
    employee_id: EMP_IDS.BUDI,
    base_salary: 26_000_000,
    allowances: 3_500_000,
    overtime_pay: 0,
    deductions: 650_000,
    tax_pph21: 2_450_000,
    status: 'APPROVED',
    paid_at: null,
    notes: 'December 2026 monthly payroll',
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-16T09:00:00Z',
  },
  {
    id: '99100000-0000-4000-8000-000000000002',
    period: '2026-12',
    employee_id: EMP_IDS.NADIA,
    base_salary: 26_000_000,
    allowances: 3_200_000,
    overtime_pay: 0,
    deductions: 650_000,
    tax_pph21: 2_400_000,
    status: 'PAID',
    paid_at: '2026-12-16T10:00:00Z',
    notes: 'December 2026 monthly payroll',
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-16T10:00:00Z',
  },
  {
    id: '99100000-0000-4000-8000-000000000003',
    period: '2026-12',
    employee_id: EMP_IDS.RINA,
    base_salary: 18_500_000,
    allowances: 2_000_000,
    overtime_pay: 750_000,
    deductions: 450_000,
    tax_pph21: 1_350_000,
    status: 'DRAFT',
    paid_at: null,
    notes: 'Includes sprint release overtime',
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-15T08:00:00Z',
  },
  {
    id: '99100000-0000-4000-8000-000000000004',
    period: '2026-12',
    employee_id: EMP_IDS.DIMAS,
    base_salary: 12_000_000,
    allowances: 1_200_000,
    overtime_pay: 0,
    deductions: 300_000,
    tax_pph21: 650_000,
    status: 'DRAFT',
    paid_at: null,
    notes: 'Probation period base compensation',
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-15T08:00:00Z',
  },
  {
    id: '99100000-0000-4000-8000-000000000005',
    period: '2026-12',
    employee_id: EMP_IDS.SITI,
    base_salary: 26_000_000,
    allowances: 3_000_000,
    overtime_pay: 0,
    deductions: 650_000,
    tax_pph21: 2_380_000,
    status: 'APPROVED',
    paid_at: null,
    notes: null,
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-16T09:15:00Z',
  },
  {
    id: '99100000-0000-4000-8000-000000000006',
    period: '2026-11',
    employee_id: EMP_IDS.RINA,
    base_salary: 18_500_000,
    allowances: 2_000_000,
    overtime_pay: 0,
    deductions: 450_000,
    tax_pph21: 1_250_000,
    status: 'PAID',
    paid_at: '2026-11-25T10:00:00Z',
    notes: 'November 2026 payroll',
    created_at: '2026-11-20T08:00:00Z',
    updated_at: '2026-11-25T10:00:00Z',
  },
];

function hydratePayrollItem(rec: MockPayrollRecord): PayrollItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const pos = positionsStore.find((p) => p.id === emp?.position_id);
  const net =
    rec.base_salary + rec.allowances + rec.overtime_pay - rec.deductions - rec.tax_pph21;
  return {
    id: rec.id,
    period: rec.period,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    position_name: pos?.position_name ?? '-',
    base_salary: rec.base_salary,
    allowances: rec.allowances,
    overtime_pay: rec.overtime_pay,
    deductions: rec.deductions,
    tax_pph21: rec.tax_pph21,
    net_salary: Math.max(0, net),
    status: rec.status,
    paid_at: rec.paid_at,
    notes: rec.notes,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

interface MockReimbursementRecord {
  id: string;
  employee_id: string;
  title: string;
  category: ReimbursementCategory;
  expense_date: string;
  amount: number;
  description: string | null;
  receipt_name: string | null;
  status: ReimbursementStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

const reimbursementStore: MockReimbursementRecord[] = [
  {
    id: '99200000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.RINA,
    title: 'Client Workshop Travel (Bandung - Jakarta)',
    category: 'TRAVEL',
    expense_date: '2026-12-12',
    amount: 485_000,
    description: 'Whoosh high-speed train round-trip ticket & local transport',
    receipt_name: 'whoosh_ticket_dec12.pdf',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    paid_at: null,
    created_at: '2026-12-13T09:10:00Z',
    updated_at: '2026-12-13T09:10:00Z',
  },
  {
    id: '99200000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.BUDI,
    title: 'Mechanical Keyboard & Ergonomic Mouse',
    category: 'EQUIPMENT',
    expense_date: '2026-12-08',
    amount: 1_650_000,
    description: 'WFH workstation peripheral allowance',
    receipt_name: 'tokopedia_invoice_8812.pdf',
    status: 'APPROVED',
    reviewed_by: USER_IDS.HR_MGR,
    reviewed_at: '2026-12-10T11:00:00Z',
    review_notes: 'Within annual equipment budget',
    paid_at: null,
    created_at: '2026-12-09T10:00:00Z',
    updated_at: '2026-12-10T11:00:00Z',
  },
  {
    id: '99200000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.NADIA,
    title: 'Annual Dental Checkup & Scaling',
    category: 'MEDICAL',
    expense_date: '2026-12-03',
    amount: 720_000,
    description: 'Outpatient medical reimbursement claim',
    receipt_name: 'dental_clinic_receipt.jpg',
    status: 'PAID',
    reviewed_by: USER_IDS.ADMIN,
    reviewed_at: '2026-12-05T14:00:00Z',
    review_notes: 'Approved & transferred',
    paid_at: '2026-12-06T16:30:00Z',
    created_at: '2026-12-04T08:30:00Z',
    updated_at: '2026-12-06T16:30:00Z',
  },
  {
    id: '99200000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.DIMAS,
    title: 'Late-Night Sprint Deployment Dinner',
    category: 'MEAL',
    expense_date: '2026-12-14',
    amount: 145_000,
    description: 'Overtime meal allowance during release window',
    receipt_name: 'gofood_receipt.png',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    paid_at: null,
    created_at: '2026-12-15T09:00:00Z',
    updated_at: '2026-12-15T09:00:00Z',
  },
];

function hydrateReimbursementItem(rec: MockReimbursementRecord): ReimbursementItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const pos = positionsStore.find((p) => p.id === emp?.position_id);
  const reviewer = rec.reviewed_by ? usersStore.find((u) => u.id === rec.reviewed_by) : null;

  return {
    id: rec.id,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    position_name: pos?.position_name ?? '-',
    title: rec.title,
    category: rec.category,
    expense_date: rec.expense_date,
    amount: rec.amount,
    description: rec.description,
    receipt_name: rec.receipt_name,
    status: rec.status,
    reviewed_by_name: reviewer?.full_name ?? null,
    reviewed_at: rec.reviewed_at,
    review_notes: rec.review_notes,
    paid_at: rec.paid_at,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

interface MockOvertimeRecord {
  id: string;
  employee_id: string;
  overtime_date: string;
  start_time: string;
  end_time: string;
  rate_type: OvertimeRateType;
  reason: string;
  status: OvertimeStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

const RATE_MULTIPLIER: Record<OvertimeRateType, number> = {
  WEEKDAY: 1.5,
  WEEKEND: 2.0,
  HOLIDAY: 3.0,
};

function computeOvertimeHours(start: string, end: string): number {
  const hrs = calculateWorkHours(start, end);
  return hrs !== null && hrs > 0 ? hrs : 0;
}

const overtimeStore: MockOvertimeRecord[] = [
  {
    id: '99300000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.RINA,
    overtime_date: offsetDateIso(1),
    start_time: '18:00',
    end_time: '21:00',
    rate_type: 'WEEKDAY',
    reason: 'Production frontend release verification & hotfix monitoring',
    status: 'APPROVED',
    reviewed_by: USER_IDS.DEPT_MGR,
    reviewed_at: nowIso(),
    review_notes: 'Approved for Q4 release',
    created_at: '2026-12-15T10:00:00Z',
    updated_at: '2026-12-15T14:00:00Z',
  },
  {
    id: '99300000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.DIMAS,
    overtime_date: todayIso(),
    start_time: '18:00',
    end_time: '20:30',
    rate_type: 'WEEKDAY',
    reason: 'Database migration script dry-run',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  },
  {
    id: '99300000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.SITI,
    overtime_date: '2026-12-13',
    start_time: '09:00',
    end_time: '14:00',
    rate_type: 'WEEKEND',
    reason: 'Year-end tax PPh21 reconciliation audit',
    status: 'APPROVED',
    reviewed_by: USER_IDS.ADMIN,
    reviewed_at: '2026-12-14T09:00:00Z',
    review_notes: 'Approved weekend audit',
    created_at: '2026-12-12T16:00:00Z',
    updated_at: '2026-12-14T09:00:00Z',
  },
  {
    id: '99300000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.BUDI,
    overtime_date: '2026-12-11',
    start_time: '18:30',
    end_time: '21:30',
    rate_type: 'WEEKDAY',
    reason: 'Security incident response & server patching',
    status: 'PENDING',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    created_at: '2026-12-12T08:30:00Z',
    updated_at: '2026-12-12T08:30:00Z',
  },
];

function hydrateOvertimeItem(rec: MockOvertimeRecord): OvertimeItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const pos = positionsStore.find((p) => p.id === emp?.position_id);
  const reviewer = rec.reviewed_by ? usersStore.find((u) => u.id === rec.reviewed_by) : null;

  const totalHours = computeOvertimeHours(rec.start_time, rec.end_time);
  const baseSalary = (emp ? DEFAULT_BASE_BY_LEVEL[emp.job_level_id] : undefined) ?? 10_000_000;
  const hourlyRate = baseSalary / 173;
  const estimatedPay = Math.round(hourlyRate * totalHours * RATE_MULTIPLIER[rec.rate_type]);

  return {
    id: rec.id,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    position_name: pos?.position_name ?? '-',
    overtime_date: rec.overtime_date,
    start_time: rec.start_time,
    end_time: rec.end_time,
    total_hours: totalHours,
    rate_type: rec.rate_type,
    estimated_pay: estimatedPay,
    reason: rec.reason,
    status: rec.status,
    reviewed_by_name: reviewer?.full_name ?? null,
    reviewed_at: rec.reviewed_at,
    review_notes: rec.review_notes,
    created_at: rec.created_at,
    updated_at: rec.updated_at,
  };
}

const sessionsStore: Array<SessionInfo & { user_id: string }> = [
  {
    id: '99000000-0000-4000-8000-000000000001',
    user_id: USER_IDS.ADMIN,
    ip_address: '127.0.0.1',
    user_agent: 'Current Browser Session (Demo Mode)',
    created_at: '2026-12-16T08:00:00Z',
    expires_at: '2026-12-16T16:00:00Z',
    is_current: true,
  },
  {
    id: '99000000-0000-4000-8000-000000000002',
    user_id: USER_IDS.ADMIN,
    ip_address: '192.168.1.44',
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/131.0',
    created_at: '2026-12-15T11:30:00Z',
    expires_at: '2026-12-16T11:30:00Z',
    is_current: false,
  },
];

const auditLogsStore: AuditLogItem[] = [
  {
    id: '98000000-0000-4000-8000-000000000001',
    user_id: USER_IDS.HR_MGR,
    user_email: 'hr.manager@company.local',
    user_name: 'Nadia Kusuma',
    action: 'CREATE_EMPLOYEE',
    module: 'employees',
    entity_type: 'employee',
    entity_id: EMP_IDS.DIMAS,
    previous_value: null,
    new_value: { employee_number: 'EMP-0004', full_name: 'Dimas Pratama' },
    ip_address: '10.0.0.14',
    user_agent: 'Chrome/131.0',
    request_id: 'demo-req-001',
    created_at: '2026-12-01T08:30:00Z',
  },
  {
    id: '98000000-0000-4000-8000-000000000002',
    user_id: USER_IDS.ADMIN,
    user_email: 'admin@company.local',
    user_name: 'System Super Admin',
    action: 'UPDATE_EMPLOYEE',
    module: 'employees',
    entity_type: 'employee',
    entity_id: EMP_IDS.RINA,
    previous_value: { position_id: POS_IDS.SWE },
    new_value: { position_id: POS_IDS.SWE_SR },
    ip_address: '10.0.0.5',
    user_agent: 'Chrome/131.0',
    request_id: 'demo-req-002',
    created_at: '2026-08-01T09:00:00Z',
  },
];

// ============================================================================
// HELPERS
// ============================================================================

function getCurrentUserId(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem(DEMO_SESSION_KEY);
}

function setCurrentUserId(uid: string | null) {
  if (typeof sessionStorage === 'undefined') return;
  if (uid) {
    sessionStorage.setItem(DEMO_SESSION_KEY, uid);
  } else {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
  }
}

export function syncMockAuthUser(
  user: {
    id: string;
    email: string;
    full_name: string;
    is_active: boolean;
    roles?: Array<{ id: string; code: string }>;
  } | null
) {
  if (!user) {
    setCurrentUserId(null);
    return;
  }
  const normalizedEmail = user.email.trim().toLowerCase();
  let matched = usersStore.find(
    (u) => u.id === user.id || u.email.toLowerCase() === normalizedEmail
  );
  if (!matched) {
    const roleIds = (user.roles ?? [])
      .map((r) => rolesStore.find((mr) => mr.id === r.id || mr.code === r.code)?.id)
      .filter((id): id is string => Boolean(id));
    const created: MockUserRecord = {
      id: user.id,
      email: normalizedEmail,
      full_name: user.full_name,
      password: '',
      is_active: user.is_active,
      role_ids: roleIds.length > 0 ? roleIds : [ROLE_IDS.EMPLOYEE],
      last_login_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    usersStore.push(created);
    matched = created;
  }
  setCurrentUserId(matched.id);
}

function buildAuthenticatedUser(user: MockUserRecord): AuthenticatedUser {
  const activeRoles = rolesStore.filter((r) => user.role_ids.includes(r.id) && r.is_active);
  const roleSummaries: RoleSummary[] = activeRoles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
  }));

  const scopeMap = new Map<string, DataScope>();
  for (const role of activeRoles) {
    for (const grant of role.permissions) {
      const perm = PERMISSIONS.find((p) => p.id === grant.permission_id);
      if (!perm) continue;
      const existing = scopeMap.get(perm.code);
      if (!existing || SCOPE_RANK[grant.data_scope] > SCOPE_RANK[existing]) {
        scopeMap.set(perm.code, grant.data_scope);
      }
    }
  }

  const permissions: PermissionGrant[] = Array.from(scopeMap.entries())
    .map(([code, data_scope]) => ({ code, data_scope }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const linkedEmp = employeesStore.find((e) => e.user_id === user.id);

  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    is_active: user.is_active,
    employee_id: linkedEmp?.id ?? null,
    department_id: linkedEmp?.department_id ?? null,
    roles: roleSummaries,
    permissions,
  };
}

function requireAuth(): AuthenticatedUser {
  const uid = getCurrentUserId();
  if (!uid) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const user = usersStore.find((u) => u.id === uid);
  if (!user || !user.is_active) {
    setCurrentUserId(null);
    throw new ApiError(401, 'UNAUTHORIZED', 'Session expired or account inactive');
  }
  return buildAuthenticatedUser(user);
}

function requirePermission(user: AuthenticatedUser, code: string): DataScope {
  const grant = user.permissions.find((p) => p.code.toLowerCase() === code.toLowerCase());
  if (!grant) {
    throw new ApiError(403, 'FORBIDDEN', `Missing required permission: ${code}`);
  }
  return grant.data_scope;
}

function pushAudit(
  actor: AuthenticatedUser | null,
  action: string,
  module: string,
  entity_type: string,
  entity_id: string | null,
  previous_value: unknown = null,
  new_value: unknown = null
) {
  auditLogsStore.unshift({
    id: makeUuid('98000000'),
    user_id: actor?.id ?? null,
    user_email: actor?.email ?? null,
    user_name: actor?.full_name ?? 'System',
    action,
    module,
    entity_type,
    entity_id,
    previous_value,
    new_value,
    ip_address: '127.0.0.1',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 120) : 'Demo',
    request_id: `demo-${Date.now()}`,
    created_at: nowIso(),
  });
}

function paginate<T>(items: T[], sp: URLSearchParams): { data: T[]; meta: PaginationMeta } {
  const page = Math.max(1, Number(sp.get('page') ?? 1) || 1);
  const perPage = Math.min(100, Math.max(1, Number(sp.get('per_page') ?? 20) || 20));
  const total = items.length;
  const total_pages = total === 0 ? 0 : Math.ceil(total / perPage);
  const start = (page - 1) * perPage;
  return {
    data: items.slice(start, start + perPage),
    meta: { page, per_page: perPage, total, total_pages },
  };
}

function sortRecords<T>(items: T[], sortKey: string | null, sortDir: string | null, getter: (item: T, key: string) => string | number | boolean): T[] {
  if (!sortKey) return items;
  const dir = sortDir?.toLowerCase() === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const va = getter(a, sortKey);
    const vb = getter(b, sortKey);
    if (va < vb) return -1 * dir;
    if (va > vb) return 1 * dir;
    return 0;
  });
}

function hydrateDepartment(d: MockDeptRecord): DepartmentItem {
  const head = d.head_of_department_id
    ? employeesStore.find((e) => e.id === d.head_of_department_id)
    : undefined;
  return {
    ...d,
    head_of_department_name: head?.full_name ?? null,
  };
}

function hydrateDivision(dv: MockDivRecord): DivisionItem {
  const dept = departmentsStore.find((d) => d.id === dv.department_id);
  return {
    ...dv,
    department_code: dept?.department_code ?? '-',
    department_name: dept?.department_name ?? '-',
  };
}

function hydratePosition(p: MockPosRecord): PositionItem {
  const lvl = jobLevelsStore.find((l) => l.id === p.job_level_id);
  return {
    ...p,
    level_code: lvl?.level_code ?? '-',
    level_name: lvl?.level_name ?? '-',
  };
}

function hydrateEmployeeListItem(e: MockEmployeeRecord): EmployeeListItem {
  const branch = branchesStore.find((b) => b.id === e.branch_id);
  const dept = departmentsStore.find((d) => d.id === e.department_id);
  const div = e.division_id ? divisionsStore.find((dv) => dv.id === e.division_id) : undefined;
  const pos = positionsStore.find((p) => p.id === e.position_id);
  const lvl = jobLevelsStore.find((l) => l.id === e.job_level_id);
  const mgr = e.direct_manager_id ? employeesStore.find((m) => m.id === e.direct_manager_id) : undefined;

  return {
    id: e.id,
    user_id: e.user_id,
    employee_number: e.employee_number,
    full_name: e.full_name,
    preferred_name: e.preferred_name,
    company_email: e.company_email,
    phone_number: e.phone_number,
    join_date: e.join_date,
    employment_type: e.employment_type,
    employment_status: e.employment_status,
    branch_id: e.branch_id,
    branch_name: branch?.branch_name ?? '-',
    department_id: e.department_id,
    department_name: dept?.department_name ?? '-',
    division_id: e.division_id,
    division_name: div?.division_name ?? null,
    position_id: e.position_id,
    position_name: pos?.position_name ?? '-',
    job_level_id: e.job_level_id,
    job_level_name: lvl?.level_name ?? '-',
    direct_manager_id: e.direct_manager_id,
    direct_manager_name: mgr?.full_name ?? null,
    is_active: e.is_active,
    created_at: e.created_at,
    updated_at: e.updated_at,
  };
}

function deriveEmployeeNik(empNo: string): string {
  const digits = empNo.replace(/\D/g, '').padStart(4, '0').slice(-4);
  return `317101010190${digits}`;
}

function getEffectiveNik(e: MockEmployeeRecord): string | null {
  if (e.nik !== undefined) return e.nik;
  return deriveEmployeeNik(e.employee_number);
}

const SENSITIVE_FIELD_LABELS: Record<SensitiveEmployeeField, string> = {
  nik: 'NIK (KTP)',
  npwp: 'NPWP',
  bank_account: 'Rekening Bank',
  marital_status: 'Status Perkawinan',
  dependents_count: 'Jumlah Tanggungan',
  residential_address: 'Alamat Domisili',
};

// TODO: hapus fallback setelah HRS-77 selesai
const employeeChangeRequestsStore: EmployeeChangeRequestItem[] = [
  {
    id: '91000000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.DIMAS,
    employee_number: 'EMP-0006',
    employee_name: 'Dimas Pratama',
    field_name: 'bank_account',
    field_label: 'Rekening Bank',
    old_value: 'BCA · 1230004567 · Dimas Pratama',
    new_value: 'Mandiri · 1300099887766 · Dimas Pratama',
    effective_date: '2026-12-25',
    apply_status: 'PENDING_APPROVAL',
    status: 'PENDING',
    reason: 'Penggantian rekening payroll utama ke Bank Mandiri',
    requested_by: USER_IDS.EMP,
    requested_by_name: 'Dimas Pratama',
    reviewed_by: null,
    reviewed_by_name: null,
    reviewed_at: null,
    review_notes: null,
    created_at: '2026-12-22T09:15:00Z',
  },
  {
    id: '91000000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.DIMAS,
    employee_number: 'EMP-0006',
    employee_name: 'Dimas Pratama',
    field_name: 'marital_status',
    field_label: 'Status Perkawinan',
    old_value: 'SINGLE',
    new_value: 'MARRIED',
    effective_date: '2027-01-01',
    apply_status: 'SCHEDULED',
    status: 'APPROVED',
    reason: 'Pembaruan status PTKP pasca pernikahan',
    requested_by: USER_IDS.EMP,
    requested_by_name: 'Dimas Pratama',
    reviewed_by: USER_IDS.HR_MGR,
    reviewed_by_name: 'Siti Rahmawati',
    reviewed_at: '2026-12-21T11:00:00Z',
    review_notes: 'Disetujui sesuai akta nikah; berlaku efektif awal tahun pajak.',
    created_at: '2026-12-20T14:20:00Z',
  },
];

function hydrateEmployeeDetail(e: MockEmployeeRecord): EmployeeDetail {
  const defaultNik = getEffectiveNik(e);
  const digits = e.employee_number.replace(/\D/g, '').padStart(4, '0').slice(-4);
  return {
    ...hydrateEmployeeListItem(e),
    gender: e.gender,
    place_of_birth: e.place_of_birth,
    date_of_birth: e.date_of_birth,
    marital_status: e.marital_status,
    nationality: e.nationality,
    personal_email: e.personal_email,
    has_profile_photo: Boolean(e.photo_data_url),
    contract_start_date: e.contract_start_date,
    contract_end_date: e.contract_end_date,
    probation_end_date: e.probation_end_date,
    nik: defaultNik,
    npwp: e.npwp !== undefined ? e.npwp : `09.254.294.3-001.${digits.slice(-3)}`,
    bpjs_kesehatan_number:
      e.bpjs_kesehatan_number !== undefined ? e.bpjs_kesehatan_number : `000123456${digits}`,
    bpjs_ketenagakerjaan_number:
      e.bpjs_ketenagakerjaan_number !== undefined
        ? e.bpjs_ketenagakerjaan_number
        : `21009876${digits}`,
    dependents_count: e.dependents_count ?? (e.family_members?.filter((f) => f.is_dependent).length ?? 0),
    family_members: e.family_members ?? [],
    bank_account:
      e.bank_account !== undefined
        ? e.bank_account
        : {
            bank_name: 'BCA',
            account_number: `123000${digits}`,
            account_holder_name: e.full_name,
            branch_name: 'KCU Jakarta Sudirman',
          },
    addresses: e.addresses,
    contacts: e.contacts,
    contracts: e.contracts,
  };
}

function hydrateHistory(h: MockHistoryRecord): EmployeeHistoryItem {
  const branch = h.branch_id ? branchesStore.find((b) => b.id === h.branch_id) : undefined;
  const dept = h.department_id ? departmentsStore.find((d) => d.id === h.department_id) : undefined;
  const div = h.division_id ? divisionsStore.find((dv) => dv.id === h.division_id) : undefined;
  const pos = h.position_id ? positionsStore.find((p) => p.id === h.position_id) : undefined;
  const lvl = h.job_level_id ? jobLevelsStore.find((l) => l.id === h.job_level_id) : undefined;
  const mgr = h.direct_manager_id ? employeesStore.find((m) => m.id === h.direct_manager_id) : undefined;
  const actor = h.changed_by ? usersStore.find((u) => u.id === h.changed_by) : undefined;

  return {
    ...h,
    apply_status: h.apply_status ?? (h.effective_date > todayIso() ? 'SCHEDULED' : 'APPLIED'),
    branch_name: branch?.branch_name ?? null,
    department_name: dept?.department_name ?? null,
    division_name: div?.division_name ?? null,
    position_name: pos?.position_name ?? null,
    job_level_name: lvl?.level_name ?? null,
    direct_manager_name: mgr?.full_name ?? null,
    changed_by_name: actor?.full_name ?? null,
  };
}

function isEmployeeInScope(emp: MockEmployeeRecord, user: AuthenticatedUser, scope: DataScope): boolean {
  if (scope === 'ALL') return true;
  if (emp.user_id === user.id) return true;
  if (scope === 'OWN') return false;

  if (scope === 'DEPARTMENT') {
    if (user.department_id && emp.department_id === user.department_id) return true;
    if (
      user.employee_id &&
      departmentsStore.some(
        (d) => d.id === emp.department_id && d.head_of_department_id === user.employee_id
      )
    ) {
      return true;
    }
    return false;
  }

  if (scope === 'ASSIGNED') {
    if (user.employee_id && emp.direct_manager_id === user.employee_id) return true;
    if (
      user.employee_id &&
      departmentsStore.some(
        (d) => d.id === emp.department_id && d.head_of_department_id === user.employee_id
      )
    ) {
      return true;
    }
    return false;
  }

  // TEAM (reporting subtree)
  if (user.employee_id) {
    let cur: string | null = emp.direct_manager_id;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      if (cur === user.employee_id) return true;
      seen.add(cur);
      cur = employeesStore.find((x) => x.id === cur)?.direct_manager_id ?? null;
    }
  }
  return false;
}

function hasReportingCycle(employeeId: string, candidateManagerId: string): boolean {
  if (employeeId === candidateManagerId) return true;
  let cur: string | null = candidateManagerId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    if (cur === employeeId) return true;
    seen.add(cur);
    cur = employeesStore.find((e) => e.id === cur)?.direct_manager_id ?? null;
  }
  return false;
}

function hydrateRole(r: MockRoleRecord): RoleDetail {
  const user_count = usersStore.filter((u) => u.role_ids.includes(r.id)).length;
  const permissions: RolePermissionItem[] = r.permissions
    .map((rp) => {
      const p = PERMISSIONS.find((x) => x.id === rp.permission_id);
      if (!p) return null;
      return {
        permission_id: p.id,
        code: p.code,
        module: p.module,
        action: p.action,
        description: p.description,
        data_scope: rp.data_scope,
      };
    })
    .filter((x): x is RolePermissionItem => x !== null);

  return {
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    is_system: r.is_system,
    is_active: r.is_active,
    user_count,
    permission_count: permissions.length,
    created_at: r.created_at,
    updated_at: r.updated_at,
    permissions,
  };
}

function hydrateUser(u: MockUserRecord): UserListItem {
  const roles = rolesStore
    .filter((r) => u.role_ids.includes(r.id))
    .map((r) => ({ id: r.id, code: r.code, name: r.name }));
  const linkedEmp = employeesStore.find((e) => e.user_id === u.id);
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    is_active: u.is_active,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
    updated_at: u.updated_at,
    roles,
    employee_id: linkedEmp?.id ?? null,
    employee_number: linkedEmp?.employee_number ?? null,
  };
}

export function getMockEmployeePhotoUrl(employeeId: string): string | null {
  return employeesStore.find((e) => e.id === employeeId)?.photo_data_url ?? null;
}

// ============================================================================
// MAIN MOCK ROUTER
// ============================================================================

export async function handleMockRequest<T>(
  rawPath: string,
  method: string,
  body?: unknown
): Promise<ApiResponse<T>> {
  // Brief realistic tick
  await new Promise((r) => setTimeout(r, 60));

  const [pathname = '', qs = ''] = rawPath.split('?');
  const sp = new URLSearchParams(qs);
  const m = method.toUpperCase();

  // ---- AUTH ----
  if (pathname === '/auth/login' && m === 'POST') {
    const payload = (body ?? {}) as { email?: string; password?: string };
    const email = (payload.email ?? '').trim().toLowerCase();
    const user = usersStore.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password !== payload.password) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }
    if (!user.is_active) {
      throw new ApiError(403, 'FORBIDDEN', 'User account is inactive. Contact your administrator.');
    }
    user.last_login_at = nowIso();
    setCurrentUserId(user.id);
    const authed = buildAuthenticatedUser(user);
    pushAudit(authed, 'LOGIN_SUCCESS', 'auth', 'user_session', null, null, { email: user.email });
    return {
      success: true,
      data: { user: authed, csrf_token: 'demo-csrf-token' } as AuthSessionResponse as T,
    };
  }

  if (pathname === '/auth/me' && m === 'GET') {
    const authed = requireAuth();
    return {
      success: true,
      data: { user: authed, csrf_token: 'demo-csrf-token' } as AuthSessionResponse as T,
    };
  }

  if (pathname === '/auth/logout' && m === 'POST') {
    const authed = requireAuth();
    pushAudit(authed, 'LOGOUT', 'auth', 'user_session', null);
    setCurrentUserId(null);
    return { success: true, data: { logged_out: true } as T };
  }

  if (pathname === '/auth/change-password' && m === 'POST') {
    const authed = requireAuth();
    const payload = (body ?? {}) as { current_password: string; new_password: string };
    const user = usersStore.find((u) => u.id === authed.id)!;
    if (user.password !== payload.current_password) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Current password is incorrect');
    }
    user.password = payload.new_password;
    user.updated_at = nowIso();
    for (let i = sessionsStore.length - 1; i >= 0; i--) {
      if (sessionsStore[i]?.user_id === authed.id && !sessionsStore[i]?.is_current) {
        sessionsStore.splice(i, 1);
      }
    }
    pushAudit(authed, 'PASSWORD_CHANGED', 'auth', 'user', authed.id);
    return { success: true, data: { password_changed: true } as T };
  }

  if (pathname === '/auth/sessions' && m === 'GET') {
    const authed = requireAuth();
    const mine = sessionsStore.filter((s) => s.user_id === authed.id);
    const result: SessionInfo[] =
      mine.length > 0
        ? mine
        : [
            {
              id: makeUuid('99000000'),
              ip_address: '127.0.0.1',
              user_agent: 'Current Browser Session (Demo Mode)',
              created_at: nowIso(),
              expires_at: new Date(Date.now() + 8 * 3600_000).toISOString(),
              is_current: true,
            },
          ];
    return { success: true, data: result as T };
  }

  const revokeSessionMatch = pathname.match(/^\/auth\/sessions\/([^/]+)$/);
  if (revokeSessionMatch && m === 'DELETE') {
    const authed = requireAuth();
    const sid = revokeSessionMatch[1]!;
    const idx = sessionsStore.findIndex((s) => s.id === sid && s.user_id === authed.id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Session not found');
    sessionsStore.splice(idx, 1);
    pushAudit(authed, 'SESSION_REVOKED', 'auth', 'user_session', sid);
    return { success: true, data: { revoked: true } as T };
  }

  // ---- DASHBOARD ----
  if (pathname === '/dashboard/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'dashboard.read');
    const scoped = employeesStore.filter((e) => isEmployeeInScope(e, authed, scope));

    const cutoff = Date.now() - 30 * 24 * 3600_000;
    const total_employees = scoped.length;
    const active_employees = scoped.filter((e) => e.is_active).length;
    const inactive_employees = total_employees - active_employees;
    const new_hires_30d = scoped.filter((e) => new Date(e.join_date).getTime() >= cutoff).length;

    const deptCounts = new Map<string, number>();
    const statusCounts = new Map<string, number>();
    for (const e of scoped) {
      deptCounts.set(e.department_id, (deptCounts.get(e.department_id) ?? 0) + 1);
      statusCounts.set(e.employment_status, (statusCounts.get(e.employment_status) ?? 0) + 1);
    }

    const by_department = Array.from(deptCounts.entries())
      .map(([department_id, count]) => ({
        department_id,
        department_name:
          departmentsStore.find((d) => d.id === department_id)?.department_name ?? 'Unknown',
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const by_employment_status = Array.from(statusCounts.entries())
      .map(([employment_status, count]) => ({ employment_status, count }))
      .sort((a, b) => b.count - a.count);

    const scopedIds = new Set(scoped.map((e) => e.id));
    const recent_activities = historiesStore
      .filter((h) => scopedIds.has(h.employee_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10)
      .map((h) => {
        const emp = employeesStore.find((e) => e.id === h.employee_id)!;
        const actor = h.changed_by ? usersStore.find((u) => u.id === h.changed_by) : undefined;
        return {
          id: h.id,
          employee_id: emp.id,
          employee_number: emp.employee_number,
          employee_name: emp.full_name,
          change_type: h.change_type,
          effective_date: h.effective_date,
          reason: h.reason,
          changed_by_name: actor?.full_name ?? null,
          created_at: h.created_at,
        };
      });

    const pending_approvals = {
      leave: leaveRequestsStore.filter(
        (r) => r.status === 'PENDING' && scopedIds.has(r.employee_id)
      ).length,
      overtime: overtimeStore.filter(
        (r) => r.status === 'PENDING' && scopedIds.has(r.employee_id)
      ).length,
      reimbursement: reimbursementStore.filter(
        (r) => r.status === 'PENDING' && scopedIds.has(r.employee_id)
      ).length,
      payroll_draft: payrollStore.filter(
        (r) => r.status === 'DRAFT' && scopedIds.has(r.employee_id)
      ).length,
    };

    const today = todayIso();
    const todayAttRecs = attendanceStore.filter(
      (r) => r.attendance_date === today && scopedIds.has(r.employee_id)
    );
    const attendance_today_by_department = by_department.map((dept) => {
      const deptEmpIds = new Set(
        scoped.filter((e) => e.department_id === dept.department_id && e.is_active).map((e) => e.id)
      );
      const recs = todayAttRecs.filter((r) => deptEmpIds.has(r.employee_id));
      return {
        department_name: dept.department_name,
        present: recs.filter((r) => r.status === 'PRESENT').length,
        late: recs.filter((r) => r.status === 'LATE').length,
        leave_or_absent: recs.filter(
          (r) => r.status === 'ON_LEAVE' || r.status === 'ABSENT'
        ).length,
        total_employees: deptEmpIds.size,
      };
    });

    const currentDecPayroll = payrollStore
      .filter((r) => r.period === '2026-12' && scopedIds.has(r.employee_id))
      .map(hydratePayrollItem)
      .reduce((sum, i) => sum + i.net_salary, 0);
    const currentDecOtReimb =
      overtimeStore
        .filter((r) => r.status === 'APPROVED' && scopedIds.has(r.employee_id))
        .map(hydrateOvertimeItem)
        .reduce((sum, i) => sum + i.estimated_pay, 0) +
      reimbursementStore
        .filter(
          (r) =>
            (r.status === 'APPROVED' || r.status === 'PAID') &&
            scopedIds.has(r.employee_id)
        )
        .reduce((sum, i) => sum + i.amount, 0);

    const basePayroll = currentDecPayroll || 95_000_000;
    const compensation_trend_6m = [
      { month: 'Jul', payroll_net: Math.round(basePayroll * 0.91), overtime_and_reimb: 3_400_000 },
      { month: 'Aug', payroll_net: Math.round(basePayroll * 0.93), overtime_and_reimb: 4_150_000 },
      { month: 'Sep', payroll_net: Math.round(basePayroll * 0.94), overtime_and_reimb: 3_800_000 },
      { month: 'Oct', payroll_net: Math.round(basePayroll * 0.96), overtime_and_reimb: 4_650_000 },
      { month: 'Nov', payroll_net: Math.round(basePayroll * 0.98), overtime_and_reimb: 3_950_000 },
      { month: 'Dec', payroll_net: basePayroll, overtime_and_reimb: currentDecOtReimb || 4_350_000 },
    ];

    const otDeptMap = new Map<string, { hours: number; estimated_pay: number }>();
    for (const item of overtimeStore
      .filter((r) => r.status === 'APPROVED' && scopedIds.has(r.employee_id))
      .map(hydrateOvertimeItem)) {
      const prev = otDeptMap.get(item.department_name) ?? { hours: 0, estimated_pay: 0 };
      otDeptMap.set(item.department_name, {
        hours: Math.round((prev.hours + item.total_hours) * 10) / 10,
        estimated_pay: prev.estimated_pay + item.estimated_pay,
      });
    }
    const overtime_by_department = Array.from(otDeptMap.entries())
      .map(([department_name, v]) => ({ department_name, ...v }))
      .sort((a, b) => b.hours - a.hours);

    const kpi_ranking = scoped
      .filter((e) => e.is_active)
      .map((e, idx) => {
        const deptName =
          departmentsStore.find((d) => d.id === e.department_id)?.department_name ?? 'General';
        const posName =
          positionsStore.find((p) => p.id === e.position_id)?.position_name ?? 'Staff';
        const empTasks = tasksStore.filter((t) => t.assignee_id === e.id);
        const doneTasks = empTasks.filter((t) => t.status === 'DONE').length;
        const task_completion_rate =
          empTasks.length > 0
            ? Math.round((doneTasks / empTasks.length) * 100)
            : Math.max(82, 96 - (idx % 6) * 2);
        const empAtt = attendanceStore.filter((a) => a.employee_id === e.id);
        const presentAtt = empAtt.filter((a) => a.status === 'PRESENT').length;
        const attendance_score =
          empAtt.length > 0
            ? Math.round((presentAtt / empAtt.length) * 100)
            : Math.max(85, 98 - (idx % 5) * 2);
        const kpi_score = Number(
          (attendance_score * 0.45 + task_completion_rate * 0.55).toFixed(1)
        );
        return {
          employee_id: e.id,
          employee_number: e.employee_number,
          employee_name: e.full_name,
          department_name: deptName,
          position_name: posName,
          kpi_score,
          attendance_score,
          task_completion_rate,
        };
      })
      .sort((a, b) => b.kpi_score - a.kpi_score)
      .slice(0, 5)
      .map((item, idx) => ({ rank: idx + 1, ...item }));

    const overview: DashboardOverview = {
      metrics: { total_employees, active_employees, inactive_employees, new_hires_30d },
      by_department,
      by_employment_status,
      recent_activities,
      pending_approvals,
      attendance_today_by_department,
      compensation_trend_6m,
      overtime_by_department,
      kpi_ranking,
    };
    return { success: true, data: overview as T };
  }

  // ---- USERS ----
  if (pathname === '/users' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'user.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    let list = usersStore.map(hydrateUser);
    if (q) {
      list = list.filter(
        (u) => u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
    }
    if (isActive === 'true' || isActive === 'false') {
      list = list.filter((u) => u.is_active === (isActive === 'true'));
    }
    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (u, k) => {
      if (k === 'full_name') return u.full_name.toLowerCase();
      if (k === 'email') return u.email.toLowerCase();
      if (k === 'is_active') return u.is_active ? 1 : 0;
      return u.created_at;
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/users' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'user.create');
    const p = body as { email: string; full_name: string; password: string; role_ids: string[] };
    const email = p.email.trim().toLowerCase();
    if (usersStore.some((u) => u.email.toLowerCase() === email)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'A user with this email already exists');
    }
    const created: MockUserRecord = {
      id: makeUuid('30000000'),
      email,
      password: p.password,
      full_name: p.full_name.trim(),
      is_active: true,
      last_login_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
      role_ids: p.role_ids,
    };
    usersStore.unshift(created);
    pushAudit(authed, 'CREATE_USER', 'users', 'user', created.id, null, { email, full_name: created.full_name });
    return { success: true, data: hydrateUser(created) as T };
  }

  const userStatusMatch = pathname.match(/^\/users\/([^/]+)\/status$/);
  if (userStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'user.update');
    const uid = userStatusMatch[1]!;
    const p = body as { is_active: boolean };
    if (uid === authed.id && !p.is_active) {
      throw new ApiError(409, 'CONFLICT', 'You cannot deactivate your own account');
    }
    const user = usersStore.find((u) => u.id === uid);
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
    const prev = user.is_active;
    user.is_active = p.is_active;
    user.updated_at = nowIso();
    pushAudit(authed, p.is_active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER', 'users', 'user', uid, { is_active: prev }, { is_active: p.is_active });
    return { success: true, data: hydrateUser(user) as T };
  }

  const userIdMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userIdMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'user.update');
    const uid = userIdMatch[1]!;
    const user = usersStore.find((u) => u.id === uid);
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
    const p = body as { email: string; full_name: string; role_ids: string[] };
    const email = p.email.trim().toLowerCase();
    if (usersStore.some((u) => u.id !== uid && u.email.toLowerCase() === email)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'A user with this email already exists');
    }
    user.email = email;
    user.full_name = p.full_name.trim();
    user.role_ids = p.role_ids;
    user.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_USER', 'users', 'user', uid, null, { email, full_name: user.full_name });
    return { success: true, data: hydrateUser(user) as T };
  }

  // ---- ROLES & PERMISSIONS ----
  if (pathname === '/permissions' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'permission.read');
    return { success: true, data: PERMISSIONS as T };
  }

  if (pathname === '/roles' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'role.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    let list = rolesStore.map(hydrateRole);
    if (q) {
      list = list.filter(
        (r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
      );
    }
    if (isActive === 'true' || isActive === 'false') {
      list = list.filter((r) => r.is_active === (isActive === 'true'));
    }
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/roles' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'role.create');
    const p = body as { code: string; name: string; description?: string };
    const code = p.code.trim().toUpperCase().replace(/\s+/g, '_');
    if (rolesStore.some((r) => r.code.toLowerCase() === code.toLowerCase())) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Role code already exists');
    }
    const created: MockRoleRecord = {
      id: makeUuid('20000000'),
      code,
      name: p.name.trim(),
      description: p.description?.trim() || null,
      is_system: false,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
      permissions: [],
    };
    rolesStore.push(created);
    pushAudit(authed, 'CREATE_ROLE', 'roles', 'role', created.id, null, { code, name: created.name });
    return { success: true, data: hydrateRole(created) as T };
  }

  const rolePermsMatch = pathname.match(/^\/roles\/([^/]+)\/permissions$/);
  if (rolePermsMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'permission.assign');
    const rid = rolePermsMatch[1]!;
    const role = rolesStore.find((r) => r.id === rid);
    if (!role) throw new ApiError(404, 'NOT_FOUND', 'Role not found');
    const p = body as { permissions: Array<{ permission_id: string; data_scope: DataScope }> };
    role.permissions = p.permissions;
    role.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_ROLE_PERMISSIONS', 'roles', 'role', rid, null, { count: p.permissions.length });
    return { success: true, data: hydrateRole(role) as T };
  }

  const roleIdMatch = pathname.match(/^\/roles\/([^/]+)$/);
  if (roleIdMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const rid = roleIdMatch[1]!;
    const role = rolesStore.find((r) => r.id === rid);
    if (!role) throw new ApiError(404, 'NOT_FOUND', 'Role not found');
    const p = body as { name: string; description?: string; is_active: boolean };
    if (role.code === 'SUPER_ADMIN' && !p.is_active) {
      throw new ApiError(409, 'CONFLICT', 'Super Admin system role cannot be deactivated');
    }
    role.name = p.name.trim();
    role.description = p.description?.trim() || null;
    role.is_active = p.is_active;
    role.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_ROLE', 'roles', 'role', rid, null, { name: role.name, is_active: role.is_active });
    return { success: true, data: hydrateRole(role) as T };
  }

  // ---- ORGANIZATION: BRANCHES ----
  if (pathname === '/branches' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    let list = [...branchesStore];
    if (q) list = list.filter((b) => b.branch_code.toLowerCase().includes(q) || b.branch_name.toLowerCase().includes(q) || (b.city ?? '').toLowerCase().includes(q));
    if (isActive === 'true' || isActive === 'false') list = list.filter((b) => b.is_active === (isActive === 'true'));
    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (b, k) => {
      if (k === 'branch_code') return b.branch_code;
      if (k === 'city') return b.city ?? '';
      if (k === 'is_active') return b.is_active ? 1 : 0;
      return b.branch_name.toLowerCase();
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/branches' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.create');
    const p = body as { branch_code: string; branch_name: string; address?: string; city?: string; province?: string };
    const code = p.branch_code.trim().toUpperCase();
    if (branchesStore.some((b) => b.branch_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Branch code already exists');
    }
    const item: BranchItem = {
      id: makeUuid('40000000'),
      branch_code: code,
      branch_name: p.branch_name.trim(),
      address: p.address?.trim() || null,
      city: p.city?.trim() || null,
      province: p.province?.trim() || null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    branchesStore.push(item);
    pushAudit(authed, 'CREATE_BRANCH', 'organization', 'branch', item.id, null, { branch_code: code });
    return { success: true, data: item as T };
  }

  const branchStatusMatch = pathname.match(/^\/branches\/([^/]+)\/status$/);
  if (branchStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.update');
    const item = branchesStore.find((b) => b.id === branchStatusMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Branch not found');
    item.is_active = (body as { is_active: boolean }).is_active;
    item.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_BRANCH_STATUS', 'organization', 'branch', item.id, null, { is_active: item.is_active });
    return { success: true, data: item as T };
  }

  const branchIdMatch = pathname.match(/^\/branches\/([^/]+)$/);
  if (branchIdMatch) {
    const authed = requireAuth();
    const id = branchIdMatch[1]!;
    const idx = branchesStore.findIndex((b) => b.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Branch not found');
    if (m === 'PUT') {
      requirePermission(authed, 'organization.update');
      const p = body as { branch_code: string; branch_name: string; address?: string; city?: string; province?: string };
      const code = p.branch_code.trim().toUpperCase();
      if (branchesStore.some((b) => b.id !== id && b.branch_code.toUpperCase() === code)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Branch code already exists');
      }
      const item = branchesStore[idx]!;
      item.branch_code = code;
      item.branch_name = p.branch_name.trim();
      item.address = p.address?.trim() || null;
      item.city = p.city?.trim() || null;
      item.province = p.province?.trim() || null;
      item.updated_at = nowIso();
      pushAudit(authed, 'UPDATE_BRANCH', 'organization', 'branch', id);
      return { success: true, data: item as T };
    }
    if (m === 'DELETE') {
      requirePermission(authed, 'organization.delete');
      if (employeesStore.some((e) => e.branch_id === id)) {
        throw new ApiError(409, 'REFERENTIAL_INTEGRITY_VIOLATION', 'Cannot delete branch referenced by employee records. Deactivate it instead.');
      }
      branchesStore.splice(idx, 1);
      pushAudit(authed, 'DELETE_BRANCH', 'organization', 'branch', id);
      return { success: true, data: undefined as T };
    }
  }

  // ---- ORGANIZATION: DEPARTMENTS ----
  if (pathname === '/departments' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    let list = departmentsStore.map(hydrateDepartment);
    if (q) list = list.filter((d) => d.department_code.toLowerCase().includes(q) || d.department_name.toLowerCase().includes(q));
    if (isActive === 'true' || isActive === 'false') list = list.filter((d) => d.is_active === (isActive === 'true'));
    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (d, k) => {
      if (k === 'department_code') return d.department_code;
      if (k === 'is_active') return d.is_active ? 1 : 0;
      return d.department_name.toLowerCase();
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/departments' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.create');
    const p = body as { department_code: string; department_name: string; description?: string; head_of_department_id?: string | null };
    const code = p.department_code.trim().toUpperCase();
    if (departmentsStore.some((d) => d.department_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Department code already exists');
    }
    const item: MockDeptRecord = {
      id: makeUuid('50000000'),
      department_code: code,
      department_name: p.department_name.trim(),
      description: p.description?.trim() || null,
      head_of_department_id: p.head_of_department_id || null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    departmentsStore.push(item);
    pushAudit(authed, 'CREATE_DEPARTMENT', 'organization', 'department', item.id);
    return { success: true, data: hydrateDepartment(item) as T };
  }

  const deptStatusMatch = pathname.match(/^\/departments\/([^/]+)\/status$/);
  if (deptStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.update');
    const item = departmentsStore.find((d) => d.id === deptStatusMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Department not found');
    item.is_active = (body as { is_active: boolean }).is_active;
    item.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_DEPARTMENT_STATUS', 'organization', 'department', item.id);
    return { success: true, data: hydrateDepartment(item) as T };
  }

  const deptIdMatch = pathname.match(/^\/departments\/([^/]+)$/);
  if (deptIdMatch) {
    const authed = requireAuth();
    const id = deptIdMatch[1]!;
    const idx = departmentsStore.findIndex((d) => d.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Department not found');
    if (m === 'PUT') {
      requirePermission(authed, 'organization.update');
      const p = body as { department_code: string; department_name: string; description?: string; head_of_department_id?: string | null };
      const code = p.department_code.trim().toUpperCase();
      if (departmentsStore.some((d) => d.id !== id && d.department_code.toUpperCase() === code)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Department code already exists');
      }
      const item = departmentsStore[idx]!;
      item.department_code = code;
      item.department_name = p.department_name.trim();
      item.description = p.description?.trim() || null;
      item.head_of_department_id = p.head_of_department_id || null;
      item.updated_at = nowIso();
      pushAudit(authed, 'UPDATE_DEPARTMENT', 'organization', 'department', id);
      return { success: true, data: hydrateDepartment(item) as T };
    }
    if (m === 'DELETE') {
      requirePermission(authed, 'organization.delete');
      if (employeesStore.some((e) => e.department_id === id) || divisionsStore.some((dv) => dv.department_id === id)) {
        throw new ApiError(409, 'REFERENTIAL_INTEGRITY_VIOLATION', 'Cannot delete department referenced by divisions or employees. Deactivate it instead.');
      }
      departmentsStore.splice(idx, 1);
      pushAudit(authed, 'DELETE_DEPARTMENT', 'organization', 'department', id);
      return { success: true, data: undefined as T };
    }
  }

  // ---- ORGANIZATION: DIVISIONS ----
  if (pathname === '/divisions' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    const deptId = sp.get('department_id');
    let list = divisionsStore.map(hydrateDivision);
    if (q) list = list.filter((d) => d.division_code.toLowerCase().includes(q) || d.division_name.toLowerCase().includes(q));
    if (isActive === 'true' || isActive === 'false') list = list.filter((d) => d.is_active === (isActive === 'true'));
    if (deptId) list = list.filter((d) => d.department_id === deptId);
    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (d, k) => {
      if (k === 'division_code') return d.division_code;
      if (k === 'department_name') return d.department_name.toLowerCase();
      if (k === 'is_active') return d.is_active ? 1 : 0;
      return d.division_name.toLowerCase();
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/divisions' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.create');
    const p = body as { department_id: string; division_code: string; division_name: string; description?: string };
    const code = p.division_code.trim().toUpperCase();
    if (divisionsStore.some((d) => d.division_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Division code already exists');
    }
    const item: MockDivRecord = {
      id: makeUuid('60000000'),
      department_id: p.department_id,
      division_code: code,
      division_name: p.division_name.trim(),
      description: p.description?.trim() || null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    divisionsStore.push(item);
    pushAudit(authed, 'CREATE_DIVISION', 'organization', 'division', item.id);
    return { success: true, data: hydrateDivision(item) as T };
  }

  const divStatusMatch = pathname.match(/^\/divisions\/([^/]+)\/status$/);
  if (divStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.update');
    const item = divisionsStore.find((d) => d.id === divStatusMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Division not found');
    item.is_active = (body as { is_active: boolean }).is_active;
    item.updated_at = nowIso();
    return { success: true, data: hydrateDivision(item) as T };
  }

  const divIdMatch = pathname.match(/^\/divisions\/([^/]+)$/);
  if (divIdMatch) {
    const authed = requireAuth();
    const id = divIdMatch[1]!;
    const idx = divisionsStore.findIndex((d) => d.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Division not found');
    if (m === 'PUT') {
      requirePermission(authed, 'organization.update');
      const p = body as { department_id: string; division_code: string; division_name: string; description?: string };
      const code = p.division_code.trim().toUpperCase();
      if (divisionsStore.some((d) => d.id !== id && d.division_code.toUpperCase() === code)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Division code already exists');
      }
      const item = divisionsStore[idx]!;
      item.department_id = p.department_id;
      item.division_code = code;
      item.division_name = p.division_name.trim();
      item.description = p.description?.trim() || null;
      item.updated_at = nowIso();
      return { success: true, data: hydrateDivision(item) as T };
    }
    if (m === 'DELETE') {
      requirePermission(authed, 'organization.delete');
      if (employeesStore.some((e) => e.division_id === id)) {
        throw new ApiError(409, 'REFERENTIAL_INTEGRITY_VIOLATION', 'Cannot delete division referenced by employee records. Deactivate it instead.');
      }
      divisionsStore.splice(idx, 1);
      return { success: true, data: undefined as T };
    }
  }

  // ---- ORGANIZATION: JOB LEVELS ----
  if (pathname === '/job-levels' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    let list = [...jobLevelsStore];
    if (q) list = list.filter((l) => l.level_code.toLowerCase().includes(q) || l.level_name.toLowerCase().includes(q));
    if (isActive === 'true' || isActive === 'false') list = list.filter((l) => l.is_active === (isActive === 'true'));
    list = sortRecords(list, sp.get('sort_by') ?? 'sort_order', sp.get('sort_dir'), (l, k) => {
      if (k === 'level_code') return l.level_code;
      if (k === 'level_name') return l.level_name.toLowerCase();
      if (k === 'is_active') return l.is_active ? 1 : 0;
      return l.sort_order;
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/job-levels' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.create');
    const p = body as { level_code: string; level_name: string; description?: string; sort_order: number };
    const code = p.level_code.trim().toUpperCase();
    if (jobLevelsStore.some((l) => l.level_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Job level code already exists');
    }
    const item: JobLevelItem = {
      id: makeUuid('70000000'),
      level_code: code,
      level_name: p.level_name.trim(),
      description: p.description?.trim() || null,
      sort_order: Number(p.sort_order) || 0,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    jobLevelsStore.push(item);
    return { success: true, data: item as T };
  }

  const lvlStatusMatch = pathname.match(/^\/job-levels\/([^/]+)\/status$/);
  if (lvlStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.update');
    const item = jobLevelsStore.find((l) => l.id === lvlStatusMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Job level not found');
    item.is_active = (body as { is_active: boolean }).is_active;
    item.updated_at = nowIso();
    return { success: true, data: item as T };
  }

  const lvlIdMatch = pathname.match(/^\/job-levels\/([^/]+)$/);
  if (lvlIdMatch) {
    const authed = requireAuth();
    const id = lvlIdMatch[1]!;
    const idx = jobLevelsStore.findIndex((l) => l.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Job level not found');
    if (m === 'PUT') {
      requirePermission(authed, 'organization.update');
      const p = body as { level_code: string; level_name: string; description?: string; sort_order: number };
      const code = p.level_code.trim().toUpperCase();
      if (jobLevelsStore.some((l) => l.id !== id && l.level_code.toUpperCase() === code)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Job level code already exists');
      }
      const item = jobLevelsStore[idx]!;
      item.level_code = code;
      item.level_name = p.level_name.trim();
      item.description = p.description?.trim() || null;
      item.sort_order = Number(p.sort_order) || 0;
      item.updated_at = nowIso();
      return { success: true, data: item as T };
    }
    if (m === 'DELETE') {
      requirePermission(authed, 'organization.delete');
      if (positionsStore.some((p) => p.job_level_id === id) || employeesStore.some((e) => e.job_level_id === id)) {
        throw new ApiError(409, 'REFERENTIAL_INTEGRITY_VIOLATION', 'Cannot delete job level referenced by positions or employees. Deactivate it instead.');
      }
      jobLevelsStore.splice(idx, 1);
      return { success: true, data: undefined as T };
    }
  }

  // ---- ORGANIZATION: POSITIONS ----
  if (pathname === '/positions' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const isActive = sp.get('is_active');
    const lvlId = sp.get('job_level_id');
    let list = positionsStore.map(hydratePosition);
    if (q) list = list.filter((p) => p.position_code.toLowerCase().includes(q) || p.position_name.toLowerCase().includes(q));
    if (isActive === 'true' || isActive === 'false') list = list.filter((p) => p.is_active === (isActive === 'true'));
    if (lvlId) list = list.filter((p) => p.job_level_id === lvlId);
    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (p, k) => {
      if (k === 'position_code') return p.position_code;
      if (k === 'level_name') return p.level_name.toLowerCase();
      if (k === 'is_active') return p.is_active ? 1 : 0;
      return p.position_name.toLowerCase();
    });
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/positions' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.create');
    const p = body as { position_code: string; position_name: string; job_level_id: string; description?: string };
    const code = p.position_code.trim().toUpperCase();
    if (positionsStore.some((x) => x.position_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Position code already exists');
    }
    const item: MockPosRecord = {
      id: makeUuid('75000000'),
      position_code: code,
      position_name: p.position_name.trim(),
      job_level_id: p.job_level_id,
      description: p.description?.trim() || null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    positionsStore.push(item);
    return { success: true, data: hydratePosition(item) as T };
  }

  const posStatusMatch = pathname.match(/^\/positions\/([^/]+)\/status$/);
  if (posStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'organization.update');
    const item = positionsStore.find((p) => p.id === posStatusMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Position not found');
    item.is_active = (body as { is_active: boolean }).is_active;
    item.updated_at = nowIso();
    return { success: true, data: hydratePosition(item) as T };
  }

  const posIdMatch = pathname.match(/^\/positions\/([^/]+)$/);
  if (posIdMatch) {
    const authed = requireAuth();
    const id = posIdMatch[1]!;
    const idx = positionsStore.findIndex((p) => p.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Position not found');
    if (m === 'PUT') {
      requirePermission(authed, 'organization.update');
      const p = body as { position_code: string; position_name: string; job_level_id: string; description?: string };
      const code = p.position_code.trim().toUpperCase();
      if (positionsStore.some((x) => x.id !== id && x.position_code.toUpperCase() === code)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Position code already exists');
      }
      const item = positionsStore[idx]!;
      item.position_code = code;
      item.position_name = p.position_name.trim();
      item.job_level_id = p.job_level_id;
      item.description = p.description?.trim() || null;
      item.updated_at = nowIso();
      return { success: true, data: hydratePosition(item) as T };
    }
    if (m === 'DELETE') {
      requirePermission(authed, 'organization.delete');
      if (employeesStore.some((e) => e.position_id === id)) {
        throw new ApiError(409, 'REFERENTIAL_INTEGRITY_VIOLATION', 'Cannot delete position referenced by employee records. Deactivate it instead.');
      }
      positionsStore.splice(idx, 1);
      return { success: true, data: undefined as T };
    }
  }

  // ---- EMPLOYEES ----
  if (pathname === '/employees' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let list = employeesStore
      .filter((e) => isEmployeeInScope(e, authed, scope))
      .map(hydrateEmployeeListItem);

    if (q) {
      list = list.filter(
        (e) =>
          e.employee_number.toLowerCase().includes(q) ||
          e.full_name.toLowerCase().includes(q) ||
          (e.company_email ?? '').toLowerCase().includes(q)
      );
    }
    if (sp.get('branch_id')) list = list.filter((e) => e.branch_id === sp.get('branch_id'));
    if (sp.get('department_id')) list = list.filter((e) => e.department_id === sp.get('department_id'));
    if (sp.get('employment_type')) list = list.filter((e) => e.employment_type === sp.get('employment_type'));
    if (sp.get('employment_status')) list = list.filter((e) => e.employment_status === sp.get('employment_status'));
    if (sp.get('is_active') === 'true' || sp.get('is_active') === 'false') {
      list = list.filter((e) => e.is_active === (sp.get('is_active') === 'true'));
    }

    list = sortRecords(list, sp.get('sort_by'), sp.get('sort_dir'), (e, k) => {
      if (k === 'employee_number') return e.employee_number;
      if (k === 'full_name') return e.full_name.toLowerCase();
      if (k === 'join_date') return e.join_date;
      if (k === 'department_name') return e.department_name.toLowerCase();
      if (k === 'employment_status') return e.employment_status;
      return e.created_at;
    });

    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/employees' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.create');
    const p = body as Record<string, unknown>;
    const empNo = String(p.employee_number ?? '').trim().toUpperCase();
    if (employeesStore.some((e) => e.employee_number.toUpperCase() === empNo)) {
      throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Employee number already exists');
    }
    const nikVal = typeof p.nik === 'string' ? p.nik.trim() : '';
    if (nikVal) {
      const existingByNik = employeesStore.find((e) => getEffectiveNik(e) === nikVal);
      if (existingByNik) {
        throw new ApiError(
          409,
          'DUPLICATE_NIK',
          `NIK ${nikVal} sudah terdaftar pada ${existingByNik.full_name} (${existingByNik.employee_number}).`,
          {
            existing_employee: {
              id: existingByNik.id,
              employee_number: existingByNik.employee_number,
              full_name: existingByNik.full_name,
            },
          }
        );
      }
    }
    if (p.division_id) {
      const div = divisionsStore.find((d) => d.id === p.division_id);
      if (div && div.department_id !== p.department_id) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Selected division does not belong to the selected department');
      }
    }

    const newEmp: MockEmployeeRecord = {
      id: makeUuid('80000000'),
      user_id: (p.user_id as string | null) || null,
      employee_number: empNo,
      full_name: String(p.full_name ?? '').trim(),
      preferred_name: (p.preferred_name as string | null) || null,
      gender: (p.gender as Gender | null) || null,
      place_of_birth: (p.place_of_birth as string | null) || null,
      date_of_birth: (p.date_of_birth as string | null) || null,
      marital_status: (p.marital_status as MaritalStatus | null) || null,
      nationality: (p.nationality as string | null) || null,
      personal_email: (p.personal_email as string | null) || null,
      company_email: (p.company_email as string | null) || null,
      phone_number: (p.phone_number as string | null) || null,
      photo_data_url: null,
      join_date: String(p.join_date),
      employment_type: p.employment_type as EmploymentType,
      employment_status: (p.employment_status as EmploymentStatus) ?? 'ACTIVE',
      branch_id: String(p.branch_id),
      department_id: String(p.department_id),
      division_id: (p.division_id as string | null) || null,
      position_id: String(p.position_id),
      job_level_id: String(p.job_level_id),
      direct_manager_id: (p.direct_manager_id as string | null) || null,
      contract_start_date: (p.contract_start_date as string | null) || null,
      contract_end_date: (p.contract_end_date as string | null) || null,
      probation_end_date: (p.probation_end_date as string | null) || null,
      nik: nikVal || null,
      npwp: (p.npwp as string | null) || null,
      bpjs_kesehatan_number: (p.bpjs_kesehatan_number as string | null) || null,
      bpjs_ketenagakerjaan_number: (p.bpjs_ketenagakerjaan_number as string | null) || null,
      dependents_count: typeof p.dependents_count === 'number' ? p.dependents_count : 0,
      family_members: Array.isArray(p.family_members) ? (p.family_members as EmployeeFamilyMemberDto[]) : [],
      bank_account: (p.bank_account as EmployeeBankAccountDto | null) ?? null,
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
      addresses: p.residential_address ? [p.residential_address as EmployeeAddressDto] : [],
      contacts: p.emergency_contact ? [p.emergency_contact as EmployeeContactDto] : [],
      contracts: p.contract_start_date
        ? [
            {
              id: makeUuid('88000000'),
              contract_number: null,
              employment_type: p.employment_type as EmploymentType,
              start_date: String(p.contract_start_date),
              end_date: (p.contract_end_date as string | null) || null,
              probation_end_date: (p.probation_end_date as string | null) || null,
              status: 'ACTIVE',
              notes: null,
              created_at: nowIso(),
            },
          ]
        : [],
    };
    employeesStore.unshift(newEmp);

    historiesStore.unshift({
      id: makeUuid('90000000'),
      employee_id: newEmp.id,
      change_type: 'HIRE',
      effective_date: (p.effective_date as string | null) || newEmp.join_date,
      previous_values: {},
      new_values: {
        employee_number: newEmp.employee_number,
        employment_type: newEmp.employment_type,
        employment_status: newEmp.employment_status,
      },
      branch_id: newEmp.branch_id,
      department_id: newEmp.department_id,
      division_id: newEmp.division_id,
      position_id: newEmp.position_id,
      job_level_id: newEmp.job_level_id,
      direct_manager_id: newEmp.direct_manager_id,
      employment_type: newEmp.employment_type,
      employment_status: newEmp.employment_status,
      reason: (p.change_reason as string | null) || 'Initial onboarding',
      changed_by: authed.id,
      created_at: nowIso(),
    });

    pushAudit(authed, 'CREATE_EMPLOYEE', 'employees', 'employee', newEmp.id, null, {
      employee_number: newEmp.employee_number,
      full_name: newEmp.full_name,
    });
    return { success: true, data: hydrateEmployeeDetail(newEmp) as T };
  }

  const empHistoryMatch = pathname.match(/^\/employees\/([^/]+)\/history$/);
  if (empHistoryMatch && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.read');
    const emp = employeesStore.find((e) => e.id === empHistoryMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this employee record');
    }
    const items = historiesStore
      .filter((h) => h.employee_id === emp.id)
      .sort((a, b) => b.effective_date.localeCompare(a.effective_date) || b.created_at.localeCompare(a.created_at))
      .map(hydrateHistory);
    return { success: true, data: items as T };
  }

  const empDocDeleteMatch = pathname.match(/^\/employees\/([^/]+)\/documents\/([^/]+)$/);
  if (empDocDeleteMatch && m === 'DELETE') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee_document.delete');
    const emp = employeesStore.find((e) => e.id === empDocDeleteMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    const idx = documentsStore.findIndex((d) => d.id === empDocDeleteMatch[2] && d.employee_id === emp.id && !d.deleted_at);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    // TODO: hapus fallback setelah HRS-83 selesai — BL-04-05 soft delete mengikuti retensi
    documentsStore[idx]!.deleted_at = nowIso();
    documentsStore[idx]!.deleted_by = authed.full_name;
    documentsStore[idx]!.retention_until = shiftIsoDate(todayIso(), 365 * 5);
    pushAudit(authed, 'SOFT_DELETE_EMPLOYEE_DOCUMENT', 'documents', 'employee_document', empDocDeleteMatch[2]!);
    return { success: true, data: undefined as T };
  }

  const empDocsMatch = pathname.match(/^\/employees\/([^/]+)\/documents$/);
  if (empDocsMatch) {
    const authed = requireAuth();
    const emp = employeesStore.find((e) => e.id === empDocsMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (m === 'GET') {
      const scope = requirePermission(authed, 'employee_document.read');
      if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
      const docs = documentsStore.filter((d) => d.employee_id === emp.id && !d.deleted_at).map(({ blob: _, ...rest }) => rest);
      return { success: true, data: docs as T };
    }
    if (m === 'POST') {
      const scope = requirePermission(authed, 'employee_document.create');
      if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
      const form = body as FormData;
      const docType = String(form.get('document_type') ?? 'OTHER').toUpperCase();
      const title = String(form.get('title') ?? '').trim();
      const file = form.get('file') as File | null;
      if (!title || !file) throw new ApiError(422, 'VALIDATION_ERROR', 'Title and file are required');
      const created: MockDocumentRecord = {
        id: makeUuid('95000000'),
        employee_id: emp.id,
        document_type: docType,
        title,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size || 1024,
        uploaded_by: authed.id,
        uploaded_by_name: authed.full_name,
        created_at: nowIso(),
        blob: file,
      };
      documentsStore.unshift(created);
      pushAudit(authed, 'UPLOAD_EMPLOYEE_DOCUMENT', 'employees', 'employee_document', created.id, null, { title, file_name: file.name });
      const { blob: _, ...dto } = created;
      return { success: true, data: dto as T };
    }
  }

  const empPhotoMatch = pathname.match(/^\/employees\/([^/]+)\/photo$/);
  if (empPhotoMatch && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.update');
    const emp = employeesStore.find((e) => e.id === empPhotoMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    const form = body as FormData;
    const file = form.get('file') as File | null;
    if (!file) throw new ApiError(422, 'VALIDATION_ERROR', 'Photo file is required');
    emp.photo_data_url = URL.createObjectURL(file);
    pushAudit(authed, 'UPDATE_EMPLOYEE_PHOTO', 'employees', 'employee', emp.id);
    return { success: true, data: { photo_updated: true } as T };
  }

  const empStatusMatch = pathname.match(/^\/employees\/([^/]+)\/status$/);
  if (empStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.update');
    const emp = employeesStore.find((e) => e.id === empStatusMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    const p = body as { is_active: boolean; employment_status?: EmploymentStatus; effective_date?: string; reason?: string };
    const prevActive = emp.is_active;
    const prevStatus = emp.employment_status;
    emp.is_active = p.is_active;
    emp.employment_status =
      p.employment_status ??
      (p.is_active ? (prevStatus === 'INACTIVE' ? 'ACTIVE' : prevStatus) : 'INACTIVE');
    emp.updated_at = nowIso();

    historiesStore.unshift({
      id: makeUuid('90000000'),
      employee_id: emp.id,
      change_type: 'STATUS_CHANGE',
      effective_date: p.effective_date || todayIso(),
      previous_values: { is_active: prevActive, employment_status: prevStatus },
      new_values: { is_active: emp.is_active, employment_status: emp.employment_status },
      branch_id: emp.branch_id,
      department_id: emp.department_id,
      division_id: emp.division_id,
      position_id: emp.position_id,
      job_level_id: emp.job_level_id,
      direct_manager_id: emp.direct_manager_id,
      employment_type: emp.employment_type,
      employment_status: emp.employment_status,
      reason: p.reason || null,
      changed_by: authed.id,
      created_at: nowIso(),
    });
    pushAudit(authed, p.is_active ? 'ACTIVATE_EMPLOYEE' : 'DEACTIVATE_EMPLOYEE', 'employees', 'employee', emp.id);
    return { success: true, data: hydrateEmployeeDetail(emp) as T };
  }

  // TODO: hapus fallback setelah HRS-76 & HRS-77 selesai
  const empPlacementMatch = pathname.match(/^\/employees\/([^/]+)\/placement$/);
  if (empPlacementMatch && m === 'PATCH') {
    const authed = requireAuth();
    const hasOrgUpdate = authed.permissions.some((perm) => perm.code === 'organization.update');
    const hasEmpUpdate = authed.permissions.some((perm) => perm.code === 'employee.update');
    if (!hasOrgUpdate && !hasEmpUpdate) {
      throw new ApiError(403, 'FORBIDDEN', 'Missing permission: organization.update or employee.update');
    }
    const emp = employeesStore.find((e) => e.id === empPlacementMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    const p = body as {
      branch_id: string;
      department_id: string;
      division_id?: string | null;
      position_id: string;
      job_level_id: string;
      direct_manager_id?: string | null;
      effective_date?: string | null;
      reason?: string | null;
    };

    if (p.division_id) {
      const div = divisionsStore.find((d) => d.id === p.division_id);
      if (div && div.department_id !== p.department_id) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Selected division does not belong to the selected department');
      }
    }
    if (p.direct_manager_id && (p.direct_manager_id === emp.id || hasReportingCycle(emp.id, p.direct_manager_id))) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid direct manager: assignment would create an organizational reporting cycle');
    }

    const prevVals: Record<string, unknown> = {};
    const newVals: Record<string, unknown> = {};
    const track = (key: string, oldV: unknown, newV: unknown) => {
      if (oldV !== newV) {
        prevVals[key] = oldV;
        newVals[key] = newV;
      }
    };
    track('branch_id', emp.branch_id, p.branch_id);
    track('department_id', emp.department_id, p.department_id);
    track('division_id', emp.division_id, p.division_id || null);
    track('position_id', emp.position_id, p.position_id);
    track('job_level_id', emp.job_level_id, p.job_level_id);
    track('direct_manager_id', emp.direct_manager_id, p.direct_manager_id || null);

    emp.branch_id = p.branch_id;
    emp.department_id = p.department_id;
    emp.division_id = p.division_id || null;
    emp.position_id = p.position_id;
    emp.job_level_id = p.job_level_id;
    emp.direct_manager_id = p.direct_manager_id || null;
    emp.updated_at = nowIso();

    if (Object.keys(newVals).length > 0) {
      const changeType =
        'position_id' in newVals || 'job_level_id' in newVals
          ? 'POSITION_CHANGE'
          : 'department_id' in newVals || 'branch_id' in newVals
            ? 'TRANSFER'
            : 'MANAGER_CHANGE';

      historiesStore.unshift({
        id: makeUuid('90000000'),
        employee_id: emp.id,
        change_type: changeType,
        effective_date: p.effective_date || todayIso(),
        previous_values: prevVals,
        new_values: newVals,
        branch_id: emp.branch_id,
        department_id: emp.department_id,
        division_id: emp.division_id,
        position_id: emp.position_id,
        job_level_id: emp.job_level_id,
        direct_manager_id: emp.direct_manager_id,
        employment_type: emp.employment_type,
        employment_status: emp.employment_status,
        reason: p.reason || null,
        changed_by: authed.id,
        created_at: nowIso(),
      });
    }

    pushAudit(authed, 'UPDATE_EMPLOYEE_PLACEMENT', 'organization', 'employee', emp.id, prevVals, newVals);
    return { success: true, data: hydrateEmployeeDetail(emp) as T };
  }

  // TODO: hapus fallback setelah HRS-77 selesai
  if (pathname === '/employees/change-requests' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.read');
    const statusFilter = sp.get('status') as EmployeeChangeRequestStatus | null;
    const empFilter = sp.get('employee_id');
    const q = (sp.get('search') ?? '').trim().toLowerCase();

    let list = employeeChangeRequestsStore.filter((item) => {
      const emp = employeesStore.find((e) => e.id === item.employee_id);
      if (!emp) return scope === 'ALL';
      return isEmployeeInScope(emp, authed, scope);
    });
    if (statusFilter) list = list.filter((i) => i.status === statusFilter);
    if (empFilter) list = list.filter((i) => i.employee_id === empFilter);
    if (q) {
      list = list.filter(
        (i) =>
          i.employee_name.toLowerCase().includes(q) ||
          i.employee_number.toLowerCase().includes(q) ||
          (i.field_label ?? '').toLowerCase().includes(q) ||
          (i.reason ?? '').toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { success: true, data: list as T };
  }

  // TODO: hapus fallback setelah HRS-77 selesai
  if (pathname === '/employees/change-requests' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee.read');
    const p = body as {
      employee_id: string;
      field_name: SensitiveEmployeeField;
      new_value: string;
      effective_date?: string;
      reason: string;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this employee record');
    }
    const newVal = String(p.new_value ?? '').trim();
    const reason = String(p.reason ?? '').trim();
    if (!newVal || !reason) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Nilai baru dan alasan perubahan wajib diisi');
    }
    if (p.field_name === 'nik') {
      const dup = employeesStore.find((e) => e.id !== emp.id && getEffectiveNik(e) === newVal);
      if (dup) {
        throw new ApiError(
          409,
          'DUPLICATE_NIK',
          `NIK ${newVal} sudah terdaftar pada ${dup.full_name} (${dup.employee_number}).`,
          {
            existing_employee: {
              id: dup.id,
              employee_number: dup.employee_number,
              full_name: dup.full_name,
            },
          }
        );
      }
    }

    const detail = hydrateEmployeeDetail(emp);
    const oldValMap: Record<SensitiveEmployeeField, string> = {
      nik: detail.nik ?? '-',
      npwp: detail.npwp ?? '-',
      bank_account: detail.bank_account
        ? `${detail.bank_account.bank_name} · ${detail.bank_account.account_number} · ${detail.bank_account.account_holder_name}`
        : '-',
      marital_status: detail.marital_status ?? '-',
      dependents_count: String(detail.dependents_count ?? 0),
      residential_address: detail.addresses[0]?.street_address ?? '-',
    };

    const created: EmployeeChangeRequestItem = {
      id: makeUuid('91000000'),
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      field_name: p.field_name,
      field_label: SENSITIVE_FIELD_LABELS[p.field_name] ?? p.field_name,
      old_value: oldValMap[p.field_name] ?? '-',
      new_value: newVal,
      effective_date: p.effective_date || todayIso(),
      apply_status: 'PENDING_APPROVAL',
      status: 'PENDING',
      reason,
      requested_by: authed.id,
      requested_by_name: authed.full_name,
      reviewed_by: null,
      reviewed_by_name: null,
      reviewed_at: null,
      review_notes: null,
      created_at: nowIso(),
    };
    employeeChangeRequestsStore.unshift(created);
    pushAudit(authed, 'REQUEST_SENSITIVE_DATA_CHANGE', 'employees', 'employee_change_request', created.id, { [p.field_name]: created.old_value }, { [p.field_name]: newVal });
    return { success: true, data: created as T };
  }

  // TODO: hapus fallback setelah HRS-77 selesai
  const changeReqDecisionMatch = pathname.match(/^\/employees\/change-requests\/([^/]+)\/decision$/);
  if (changeReqDecisionMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.update');
    const reqItem = employeeChangeRequestsStore.find((r) => r.id === changeReqDecisionMatch[1]);
    if (!reqItem) throw new ApiError(404, 'NOT_FOUND', 'Change request not found');
    if (reqItem.status !== 'PENDING') {
      throw new ApiError(422, 'ALREADY_PROCESSED', 'Change request has already been processed');
    }
    const p = body as { decision: 'APPROVED' | 'REJECTED'; review_notes?: string };
    reqItem.status = p.decision;
    reqItem.reviewed_by = authed.id;
    reqItem.reviewed_by_name = authed.full_name;
    reqItem.reviewed_at = nowIso();
    reqItem.review_notes = p.review_notes?.trim() || null;

    const isFuture = reqItem.effective_date > todayIso();
    reqItem.apply_status = p.decision === 'REJECTED' ? 'REJECTED' : isFuture ? 'SCHEDULED' : 'APPLIED';

    if (p.decision === 'APPROVED') {
      const emp = employeesStore.find((e) => e.id === reqItem.employee_id);
      if (emp) {
        const nextVal = reqItem.new_value ?? '';
        const fieldKey = reqItem.field_name ?? 'profile';
        if (!isFuture) {
          if (reqItem.field_name === 'nik') emp.nik = nextVal;
          if (reqItem.field_name === 'npwp') emp.npwp = nextVal;
          if (reqItem.field_name === 'marital_status') emp.marital_status = nextVal as MaritalStatus;
          if (reqItem.field_name === 'dependents_count') emp.dependents_count = Number(nextVal) || 0;
          if (reqItem.field_name === 'residential_address') {
            emp.addresses = [
              {
                address_type: 'RESIDENTIAL',
                street_address: nextVal,
                is_primary: true,
              },
            ];
          }
          if (reqItem.field_name === 'bank_account') {
            const parts = nextVal.split('·').map((s) => s.trim());
            emp.bank_account = {
              bank_name: parts[0] || 'Bank',
              account_number: parts[1] || nextVal,
              account_holder_name: parts[2] || emp.full_name,
            };
          }
          emp.updated_at = nowIso();
        }
        historiesStore.unshift({
          id: makeUuid('90000000'),
          employee_id: emp.id,
          change_type: 'SENSITIVE_DATA_CHANGE',
          effective_date: reqItem.effective_date,
          apply_status: isFuture ? 'SCHEDULED' : 'APPLIED',
          previous_values: { [fieldKey]: reqItem.old_value ?? '' },
          new_values: { [fieldKey]: nextVal },
          branch_id: emp.branch_id,
          department_id: emp.department_id,
          division_id: emp.division_id,
          position_id: emp.position_id,
          job_level_id: emp.job_level_id,
          direct_manager_id: emp.direct_manager_id,
          employment_type: emp.employment_type,
          employment_status: emp.employment_status,
          reason: `${reqItem.reason}${reqItem.review_notes ? ` (HR: ${reqItem.review_notes})` : ''}`,
          changed_by: authed.id,
          created_at: nowIso(),
        });
      }
    }
    pushAudit(authed, `SENSITIVE_CHANGE_${p.decision}`, 'employees', 'employee_change_request', reqItem.id, { status: 'PENDING' }, { status: p.decision, apply_status: reqItem.apply_status });
    return { success: true, data: reqItem as T };
  }

  // TODO: hapus fallback setelah HRS-77 selesai
  if (pathname === '/employees/import/validate' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.create');
    const p = body as { rows: Array<Record<string, string>> };
    const inputRows = Array.isArray(p.rows) ? p.rows : [];
    const seenEmpNo = new Set<string>();
    const seenNik = new Set<string>();

    const validated: EmployeeImportRowValidation[] = inputRows.map((row, idx) => {
      const empNo = String(row.employee_number ?? '').trim().toUpperCase();
      const fullName = String(row.full_name ?? '').trim();
      const nik = String(row.nik ?? '').trim();
      const email = String(row.company_email ?? '').trim();
      const branchCode = String(row.branch_code ?? '').trim().toUpperCase();
      const deptCode = String(row.department_code ?? '').trim().toUpperCase();
      const posCode = String(row.position_code ?? '').trim().toUpperCase();
      const joinDate = String(row.join_date ?? '').trim();
      const empType = String(row.employment_type ?? 'PERMANENT').trim().toUpperCase();

      const errs: string[] = [];
      if (!empNo) errs.push('Employee number wajib diisi');
      else if (
        employeesStore.some((e) => e.employee_number.toUpperCase() === empNo) ||
        seenEmpNo.has(empNo)
      ) {
        errs.push(`Employee number ${empNo} sudah terdaftar/ganda`);
      }
      if (!fullName || fullName.length < 2) errs.push('Nama lengkap minimal 2 karakter');
      if (nik) {
        if (!/^\d{16}$/.test(nik)) errs.push('NIK harus terdiri dari 16 digit angka');
        else if (
          employeesStore.some((e) => getEffectiveNik(e) === nik) ||
          seenNik.has(nik)
        ) {
          errs.push(`NIK ${nik} sudah terdaftar (BL-01-01)`);
        }
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('Format email tidak valid');
      if (!branchesStore.some((b) => b.branch_code.toUpperCase() === branchCode)) {
        errs.push(`Kode cabang "${branchCode || '-'}" tidak ditemukan`);
      }
      if (!departmentsStore.some((d) => d.department_code.toUpperCase() === deptCode)) {
        errs.push(`Kode departemen "${deptCode || '-'}" tidak ditemukan`);
      }
      if (!positionsStore.some((pos) => pos.position_code.toUpperCase() === posCode)) {
        errs.push(`Kode jabatan "${posCode || '-'}" tidak ditemukan`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(joinDate)) errs.push('Tanggal bergabung harus format YYYY-MM-DD');

      if (empNo) seenEmpNo.add(empNo);
      if (nik) seenNik.add(nik);

      return {
        row_number: idx + 1,
        employee_number: empNo,
        full_name: fullName,
        nik,
        company_email: email,
        branch_code: branchCode,
        department_code: deptCode,
        position_code: posCode,
        join_date: joinDate,
        employment_type: empType,
        is_valid: errs.length === 0,
        errors: errs,
      };
    });

    const validRows = validated.filter((r) => r.is_valid).length;
    const errorRows = validated.length - validRows;
    const result: EmployeeImportValidationResult = {
      total_rows: validated.length,
      valid_rows: validRows,
      error_rows: errorRows,
      can_apply_all: validated.length > 0 && errorRows === 0,
      rows: validated,
    };
    return { success: true, data: result as T };
  }

  // TODO: hapus fallback setelah HRS-77 selesai
  if (pathname === '/employees/import/apply' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.create');
    const p = body as {
      rows: EmployeeImportRowValidation[];
      apply_valid_only?: boolean;
    };
    const rows = Array.isArray(p.rows) ? p.rows : [];
    const errorRows = rows.filter((r) => !r.is_valid);
    if (errorRows.length > 0 && !p.apply_valid_only) {
      throw new ApiError(
        422,
        'IMPORT_HAS_ERRORS',
        `Terdapat ${errorRows.length} baris tidak valid. Perbaiki kesalahan atau pilih opsi "Terapkan baris valid" (BL-01-04).`
      );
    }
    const validRows = rows.filter((r) => r.is_valid);
    const createdNumbers: string[] = [];
    for (const r of validRows) {
      const branch = branchesStore.find((b) => b.branch_code.toUpperCase() === r.branch_code);
      const dept = departmentsStore.find((d) => d.department_code.toUpperCase() === r.department_code);
      const pos = positionsStore.find((posItem) => posItem.position_code.toUpperCase() === r.position_code);
      if (!branch || !dept || !pos) continue;
      const newEmp: MockEmployeeRecord = {
        id: makeUuid('80000000'),
        user_id: null,
        employee_number: r.employee_number,
        full_name: r.full_name,
        preferred_name: null,
        gender: null,
        place_of_birth: null,
        date_of_birth: null,
        marital_status: null,
        nationality: 'Indonesia',
        personal_email: null,
        company_email: r.company_email || null,
        phone_number: null,
        photo_data_url: null,
        join_date: r.join_date,
        employment_type: (r.employment_type as EmploymentType) || 'PERMANENT',
        employment_status: 'ACTIVE',
        branch_id: branch.id,
        department_id: dept.id,
        division_id: null,
        position_id: pos.id,
        job_level_id: pos.job_level_id,
        direct_manager_id: null,
        contract_start_date: null,
        contract_end_date: null,
        probation_end_date: null,
        nik: r.nik || null,
        is_active: true,
        created_at: nowIso(),
        updated_at: nowIso(),
        addresses: [],
        contacts: [],
        contracts: [],
      };
      employeesStore.unshift(newEmp);
      createdNumbers.push(newEmp.employee_number);
    }
    pushAudit(authed, 'IMPORT_EMPLOYEES', 'employees', 'employee', null, null, {
      imported_count: createdNumbers.length,
      skipped_count: errorRows.length,
      apply_valid_only: Boolean(p.apply_valid_only),
    });
    const res: EmployeeImportApplyResult = {
      imported_count: createdNumbers.length,
      skipped_count: errorRows.length,
      apply_valid_only: Boolean(p.apply_valid_only),
      created_employee_numbers: createdNumbers,
    };
    return { success: true, data: res as T };
  }

  const empIdMatch = pathname.match(/^\/employees\/([^/]+)$/);
  if (empIdMatch) {
    const authed = requireAuth();
    const emp = employeesStore.find((e) => e.id === empIdMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    if (m === 'GET') {
      const scope = requirePermission(authed, 'employee.read');
      if (!isEmployeeInScope(emp, authed, scope)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this employee record');
      }
      return { success: true, data: hydrateEmployeeDetail(emp) as T };
    }

    if (m === 'PUT') {
      const scope = requirePermission(authed, 'employee.update');
      if (!isEmployeeInScope(emp, authed, scope)) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this employee record');
      }
      const p = body as Record<string, unknown>;
      const empNo = String(p.employee_number ?? '').trim().toUpperCase();
      if (employeesStore.some((e) => e.id !== emp.id && e.employee_number.toUpperCase() === empNo)) {
        throw new ApiError(409, 'DUPLICATE_RESOURCE', 'Employee number already exists');
      }
      const nikVal = typeof p.nik === 'string' ? p.nik.trim() : '';
      if (nikVal) {
        const existingByNik = employeesStore.find((e) => e.id !== emp.id && getEffectiveNik(e) === nikVal);
        if (existingByNik) {
          throw new ApiError(
            409,
            'DUPLICATE_NIK',
            `NIK ${nikVal} sudah terdaftar pada ${existingByNik.full_name} (${existingByNik.employee_number}).`,
            {
              existing_employee: {
                id: existingByNik.id,
                employee_number: existingByNik.employee_number,
                full_name: existingByNik.full_name,
              },
            }
          );
        }
      }
      if (p.division_id) {
        const div = divisionsStore.find((d) => d.id === p.division_id);
        if (div && div.department_id !== p.department_id) {
          throw new ApiError(422, 'VALIDATION_ERROR', 'Selected division does not belong to the selected department');
        }
      }
      if (p.direct_manager_id && hasReportingCycle(emp.id, String(p.direct_manager_id))) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid direct manager: assignment would create an organizational reporting cycle');
      }

      const prevVals: Record<string, unknown> = {};
      const newVals: Record<string, unknown> = {};
      const track = (key: string, oldV: unknown, newV: unknown) => {
        if (oldV !== newV) {
          prevVals[key] = oldV;
          newVals[key] = newV;
        }
      };
      track('branch_id', emp.branch_id, p.branch_id);
      track('department_id', emp.department_id, p.department_id);
      track('division_id', emp.division_id, p.division_id || null);
      track('position_id', emp.position_id, p.position_id);
      track('job_level_id', emp.job_level_id, p.job_level_id);
      track('direct_manager_id', emp.direct_manager_id, p.direct_manager_id || null);
      track('employment_type', emp.employment_type, p.employment_type);
      track('employment_status', emp.employment_status, p.employment_status);

      emp.user_id = (p.user_id as string | null) || null;
      emp.employee_number = empNo;
      emp.full_name = String(p.full_name ?? '').trim();
      emp.preferred_name = (p.preferred_name as string | null) || null;
      emp.gender = (p.gender as Gender | null) || null;
      emp.place_of_birth = (p.place_of_birth as string | null) || null;
      emp.date_of_birth = (p.date_of_birth as string | null) || null;
      emp.marital_status = (p.marital_status as MaritalStatus | null) || null;
      emp.nationality = (p.nationality as string | null) || null;
      emp.personal_email = (p.personal_email as string | null) || null;
      emp.company_email = (p.company_email as string | null) || null;
      emp.phone_number = (p.phone_number as string | null) || null;
      emp.join_date = String(p.join_date);
      emp.employment_type = p.employment_type as EmploymentType;
      emp.employment_status = p.employment_status as EmploymentStatus;
      emp.branch_id = String(p.branch_id);
      emp.department_id = String(p.department_id);
      emp.division_id = (p.division_id as string | null) || null;
      emp.position_id = String(p.position_id);
      emp.job_level_id = String(p.job_level_id);
      emp.direct_manager_id = (p.direct_manager_id as string | null) || null;
      emp.contract_start_date = (p.contract_start_date as string | null) || null;
      emp.contract_end_date = (p.contract_end_date as string | null) || null;
      emp.probation_end_date = (p.probation_end_date as string | null) || null;
      if (p.nik !== undefined) emp.nik = (p.nik as string | null) || null;
      if (p.npwp !== undefined) emp.npwp = (p.npwp as string | null) || null;
      if (p.bpjs_kesehatan_number !== undefined) {
        emp.bpjs_kesehatan_number = (p.bpjs_kesehatan_number as string | null) || null;
      }
      if (p.bpjs_ketenagakerjaan_number !== undefined) {
        emp.bpjs_ketenagakerjaan_number = (p.bpjs_ketenagakerjaan_number as string | null) || null;
      }
      if (typeof p.dependents_count === 'number') emp.dependents_count = p.dependents_count;
      if (Array.isArray(p.family_members)) {
        emp.family_members = p.family_members as EmployeeFamilyMemberDto[];
      }
      if (p.bank_account !== undefined) {
        emp.bank_account = (p.bank_account as EmployeeBankAccountDto | null) ?? null;
      }
      if (p.residential_address) emp.addresses = [p.residential_address as EmployeeAddressDto];
      if (p.emergency_contact) emp.contacts = [p.emergency_contact as EmployeeContactDto];
      emp.updated_at = nowIso();

      const effectiveDate = (p.effective_date as string | null) || todayIso();
      if (Object.keys(newVals).length > 0) {
        const changeType =
          'position_id' in newVals || 'job_level_id' in newVals
            ? 'POSITION_CHANGE'
            : 'department_id' in newVals || 'branch_id' in newVals
              ? 'TRANSFER'
              : 'direct_manager_id' in newVals
                ? 'MANAGER_CHANGE'
                : 'EMPLOYMENT_UPDATE';

        historiesStore.unshift({
          id: makeUuid('90000000'),
          employee_id: emp.id,
          change_type: changeType,
          effective_date: effectiveDate,
          apply_status: effectiveDate > todayIso() ? 'SCHEDULED' : 'APPLIED',
          previous_values: prevVals,
          new_values: newVals,
          branch_id: emp.branch_id,
          department_id: emp.department_id,
          division_id: emp.division_id,
          position_id: emp.position_id,
          job_level_id: emp.job_level_id,
          direct_manager_id: emp.direct_manager_id,
          employment_type: emp.employment_type,
          employment_status: emp.employment_status,
          reason: (p.change_reason as string | null) || null,
          changed_by: authed.id,
          created_at: nowIso(),
        });
      }

      pushAudit(authed, 'UPDATE_EMPLOYEE', 'employees', 'employee', emp.id, prevVals, newVals);
      return { success: true, data: hydrateEmployeeDetail(emp) as T };
    }
  }

  // ---- ATTENDANCE ----
  if (pathname === '/attendance/summary' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    const targetDate = (sp.get('date') ?? '').trim() || todayIso();

    const scopedEmployees = employeesStore.filter((e) => isEmployeeInScope(e, authed, scope));
    const scopedIds = new Set(scopedEmployees.map((e) => e.id));

    const dateRecords = attendanceStore.filter(
      (r) => r.attendance_date === targetDate && scopedIds.has(r.employee_id)
    );
    const presentCount = dateRecords.filter((r) => r.status === 'PRESENT').length;
    const lateCount = dateRecords.filter((r) => r.status === 'LATE').length;
    const absentOrLeaveCount = dateRecords.filter(
      (r) => r.status === 'ON_LEAVE' || r.status === 'ABSENT'
    ).length;

    const completedHours = dateRecords
      .map((r) => calculateWorkHours(r.clock_in, r.clock_out))
      .filter((h): h is number => h !== null && h > 0);
    const avgWorkHours =
      completedHours.length > 0
        ? Math.round((completedHours.reduce((a, b) => a + b, 0) / completedHours.length) * 10) /
          10
        : 0;

    const myTodayRec = authed.employee_id
      ? attendanceStore.find(
          (r) => r.employee_id === authed.employee_id && r.attendance_date === todayIso()
        )
      : undefined;

    const summary: AttendanceSummary = {
      date: targetDate,
      total_tracked: dateRecords.length,
      present_count: presentCount,
      late_count: lateCount,
      absent_or_leave_count: absentOrLeaveCount,
      avg_work_hours: avgWorkHours,
      my_today: myTodayRec ? hydrateAttendanceRecord(myTodayRec) : null,
    };
    return { success: true, data: summary as T };
  }

  if (pathname === '/attendance' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const dateFilter = (sp.get('date') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();
    const modeFilter = (sp.get('work_mode') ?? '').trim();

    let rows = attendanceStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateAttendanceRecord);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    if (monthFilter) rows = rows.filter((r) => r.attendance_date.startsWith(monthFilter));
    if (dateFilter) rows = rows.filter((r) => r.attendance_date === dateFilter);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);
    if (modeFilter) rows = rows.filter((r) => r.work_mode === modeFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'attendance_date',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'clock_in':
            return r.clock_in ?? '';
          case 'status':
            return r.status;
          default:
            return r.attendance_date;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/attendance/clock-in' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      work_mode?: WorkMode;
      notes?: string;
      source?: AttendanceSource;
      distance_m?: number | null;
      location_label?: string | null;
      photo_name?: string | null;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Your user account is not linked to an employee profile');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot clock in for this employee');
    }

    const today = todayIso();
    const source: AttendanceSource = p.source ?? 'WEB_PWA';
    const timeHm = currentTimeHm();

    // BL-09-01: duplicate punch check within configured window
    const recentDup = attendancePunchLogStore.find(
      (log) =>
        log.employee_id === targetEmpId &&
        log.date === today &&
        log.type === 'CLOCK_IN' &&
        log.source === source &&
        Date.now() - log.timestamp_ms <= attendancePolicyStore.duplicate_window_minutes * 60_000
    );
    if (recentDup) {
      attendancePunchLogStore.unshift({
        id: makeUuid('97100000'),
        employee_id: targetEmpId,
        date: today,
        type: 'CLOCK_IN',
        punched_at: `${today}T${timeHm}:00Z`,
        timestamp_ms: Date.now(),
        source,
        geofence_status: 'NOT_APPLICABLE',
        distance_m: p.distance_m ?? null,
        status: 'REJECTED_DUPLICATE',
        message: `Catatan ganda ditolak dalam jendela ${attendancePolicyStore.duplicate_window_minutes} menit (BL-09-01).`,
      });
      throw new ApiError(
        409,
        'DUPLICATE_PUNCH',
        `Catatan masuk ganda terdeteksi dalam jendela ${attendancePolicyStore.duplicate_window_minutes} menit (BL-09-01).`
      );
    }

    const existing = attendanceStore.find(
      (r) => r.employee_id === targetEmpId && r.attendance_date === today
    );
    if (existing?.clock_in) {
      throw new ApiError(409, 'ALREADY_CLOCKED_IN', 'Employee has already clocked in today');
    }

    // BL-09-03: geofence radius validation
    const workMode: WorkMode = p.work_mode ?? 'WFO';
    let geofenceStatus: GeofenceStatus = 'NOT_APPLICABLE';
    const distanceM = p.distance_m ?? (workMode === 'WFO' ? 35 : null);
    if (attendancePolicyStore.geofence_enabled && workMode === 'WFO' && distanceM !== null) {
      if (distanceM > attendancePolicyStore.geofence_radius_meters) {
        geofenceStatus = 'OUT_OF_RADIUS';
        if (attendancePolicyStore.geofence_enforcement === 'REJECT') {
          attendancePunchLogStore.unshift({
            id: makeUuid('97100000'),
            employee_id: targetEmpId,
            date: today,
            type: 'CLOCK_IN',
            punched_at: `${today}T${timeHm}:00Z`,
            timestamp_ms: Date.now(),
            source,
            geofence_status: 'OUT_OF_RADIUS',
            distance_m: distanceM,
            status: 'REJECTED_GEOFENCE',
            message: `Lokasi ${distanceM}m di luar radius geofence ${attendancePolicyStore.geofence_radius_meters}m (BL-09-03).`,
          });
          throw new ApiError(
            422,
            'GEOFENCE_OUT_OF_RANGE',
            `Lokasi Anda (${distanceM}m) berada di luar radius geofence kantor (${attendancePolicyStore.geofence_radius_meters}m).`
          );
        }
      } else {
        geofenceStatus = 'IN_RADIUS';
      }
    }

    // BL-09-02: lateness against active shift start + grace period
    const lateMins = calcLateMinutes(
      timeHm,
      '09:00',
      attendancePolicyStore.default_grace_period_minutes
    );
    const status: AttendanceStatus = lateMins > 0 ? 'LATE' : 'PRESENT';

    attendancePunchLogStore.unshift({
      id: makeUuid('97100000'),
      employee_id: targetEmpId,
      date: today,
      type: 'CLOCK_IN',
      punched_at: `${today}T${timeHm}:00Z`,
      timestamp_ms: Date.now(),
      source,
      geofence_status: geofenceStatus,
      distance_m: distanceM,
      status: 'ACCEPTED',
      message:
        geofenceStatus === 'OUT_OF_RADIUS'
          ? `Clock in tercatat dengan flag di luar radius (${distanceM}m).`
          : 'Clock in berhasil dicatat.',
    });

    if (existing) {
      existing.clock_in = timeHm;
      existing.status = status;
      existing.work_mode = workMode;
      existing.source = source;
      existing.geofence_status = geofenceStatus;
      existing.geofence_distance_m = distanceM;
      existing.location_label = p.location_label?.trim() || existing.location_label || workMode;
      existing.photo_name = p.photo_name?.trim() || existing.photo_name || null;
      existing.notes = p.notes?.trim() || existing.notes;
      existing.updated_by = authed.id;
      existing.updated_at = nowIso();
      pushAudit(authed, 'CLOCK_IN', 'attendance', 'attendance', existing.id, null, {
        employee_number: emp.employee_number,
        clock_in: timeHm,
        work_mode: existing.work_mode,
        geofence_status: geofenceStatus,
      });
      return { success: true, data: hydrateAttendanceRecord(existing) as T };
    }

    const created: MockAttendanceRecord = {
      id: makeUuid('97000000'),
      employee_id: targetEmpId,
      attendance_date: today,
      clock_in: timeHm,
      clock_out: null,
      status,
      work_mode: workMode,
      source,
      geofence_status: geofenceStatus,
      geofence_distance_m: distanceM,
      location_label: p.location_label?.trim() || (workMode === 'WFO' ? 'HQ Jakarta' : workMode),
      photo_name: p.photo_name?.trim() || null,
      notes: p.notes?.trim() || null,
      updated_by: authed.id,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    attendanceStore.unshift(created);
    pushAudit(authed, 'CLOCK_IN', 'attendance', 'attendance', created.id, null, {
      employee_number: emp.employee_number,
      clock_in: timeHm,
      work_mode: created.work_mode,
      geofence_status: geofenceStatus,
    });
    return { success: true, data: hydrateAttendanceRecord(created) as T };
  }

  if (pathname === '/attendance/clock-out' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      notes?: string;
      source?: AttendanceSource;
      distance_m?: number | null;
      photo_name?: string | null;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Your user account is not linked to an employee profile');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot clock out for this employee');
    }

    const today = todayIso();
    const source: AttendanceSource = p.source ?? 'WEB_PWA';
    const timeHm = currentTimeHm();

    const recentDup = attendancePunchLogStore.find(
      (log) =>
        log.employee_id === targetEmpId &&
        log.date === today &&
        log.type === 'CLOCK_OUT' &&
        log.source === source &&
        Date.now() - log.timestamp_ms <= attendancePolicyStore.duplicate_window_minutes * 60_000
    );
    if (recentDup) {
      throw new ApiError(
        409,
        'DUPLICATE_PUNCH',
        `Catatan pulang ganda terdeteksi dalam jendela ${attendancePolicyStore.duplicate_window_minutes} menit (BL-09-01).`
      );
    }

    const existing = attendanceStore.find(
      (r) => r.employee_id === targetEmpId && r.attendance_date === today
    );
    if (!existing || !existing.clock_in) {
      throw new ApiError(409, 'NOT_CLOCKED_IN', 'No active clock-in found for today');
    }
    if (existing.clock_out) {
      throw new ApiError(409, 'ALREADY_CLOCKED_OUT', 'Employee has already clocked out today');
    }

    existing.clock_out = timeHm;
    if (p.notes?.trim()) existing.notes = p.notes.trim();
    if (p.photo_name?.trim()) existing.photo_name = p.photo_name.trim();
    existing.updated_by = authed.id;
    existing.updated_at = nowIso();
    attendancePunchLogStore.unshift({
      id: makeUuid('97100000'),
      employee_id: targetEmpId,
      date: today,
      type: 'CLOCK_OUT',
      punched_at: `${today}T${timeHm}:00Z`,
      timestamp_ms: Date.now(),
      source,
      geofence_status: existing.geofence_status ?? 'NOT_APPLICABLE',
      distance_m: p.distance_m ?? existing.geofence_distance_m ?? null,
      status: 'ACCEPTED',
      message: 'Clock out berhasil dicatat.',
    });
    pushAudit(authed, 'CLOCK_OUT', 'attendance', 'attendance', existing.id, null, {
      employee_number: emp.employee_number,
      clock_out: timeHm,
    });
    return { success: true, data: hydrateAttendanceRecord(existing) as T };
  }

  if (pathname === '/attendance' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.create');
    const p = (body ?? {}) as {
      employee_id: string;
      attendance_date: string;
      clock_in?: string | null;
      clock_out?: string | null;
      status: AttendanceStatus;
      work_mode: WorkMode;
      notes?: string | null;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot record attendance for this employee');
    }
    const dup = attendanceStore.find(
      (r) => r.employee_id === p.employee_id && r.attendance_date === p.attendance_date
    );
    if (dup) {
      throw new ApiError(
        409,
        'DUPLICATE_ATTENDANCE',
        `Attendance for ${emp.full_name} on ${p.attendance_date} already exists`
      );
    }

    const created: MockAttendanceRecord = {
      id: makeUuid('97000000'),
      employee_id: p.employee_id,
      attendance_date: p.attendance_date,
      clock_in: p.clock_in || null,
      clock_out: p.clock_out || null,
      status: p.status,
      work_mode: p.work_mode,
      notes: p.notes?.trim() || null,
      updated_by: authed.id,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    attendanceStore.unshift(created);
    pushAudit(authed, 'CREATE_ATTENDANCE', 'attendance', 'attendance', created.id, null, {
      employee_number: emp.employee_number,
      attendance_date: created.attendance_date,
      status: created.status,
    });
    return { success: true, data: hydrateAttendanceRecord(created) as T };
  }

  const attendanceIdMatch = pathname.match(/^\/attendance\/([^/]+)$/);
  if (attendanceIdMatch && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    const rec = attendanceStore.find((r) => r.id === attendanceIdMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Attendance record not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp || !isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot edit this attendance record');
    }

    const p = (body ?? {}) as {
      clock_in?: string | null;
      clock_out?: string | null;
      status?: AttendanceStatus;
      work_mode?: WorkMode;
      notes?: string | null;
    };
    const prev = {
      clock_in: rec.clock_in,
      clock_out: rec.clock_out,
      status: rec.status,
      work_mode: rec.work_mode,
    };
    rec.clock_in = p.clock_in !== undefined ? p.clock_in || null : rec.clock_in;
    rec.clock_out = p.clock_out !== undefined ? p.clock_out || null : rec.clock_out;
    rec.status = p.status ?? rec.status;
    rec.work_mode = p.work_mode ?? rec.work_mode;
    rec.notes = p.notes !== undefined ? p.notes?.trim() || null : rec.notes;
    rec.updated_by = authed.id;
    rec.updated_at = nowIso();

    pushAudit(authed, 'UPDATE_ATTENDANCE', 'attendance', 'attendance', rec.id, prev, {
      clock_in: rec.clock_in,
      clock_out: rec.clock_out,
      status: rec.status,
      work_mode: rec.work_mode,
    });
    return { success: true, data: hydrateAttendanceRecord(rec) as T };
  }

  // ---- LEAVE MANAGEMENT ----
  if (pathname === '/leave/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'leave.read');
    const scopedEmployees = employeesStore.filter((e) => isEmployeeInScope(e, authed, scope));
    const scopedIds = new Set(scopedEmployees.map((e) => e.id));
    const scopedLeaves = leaveRequestsStore.filter((r) => scopedIds.has(r.employee_id));
    const today = todayIso();
    const monthPrefix = today.slice(0, 7);

    const overview: LeaveOverview = {
      pending_count: scopedLeaves.filter((r) => r.status === 'PENDING').length,
      approved_this_month: scopedLeaves.filter(
        (r) => r.status === 'APPROVED' && r.start_date.startsWith(monthPrefix)
      ).length,
      on_leave_today: scopedLeaves.filter(
        (r) => r.status === 'APPROVED' && r.start_date <= today && r.end_date >= today
      ).length,
      total_requests: scopedLeaves.length,
      my_balances: computeLeaveBalances(authed.employee_id),
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/leave' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'leave.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const typeFilter = (sp.get('leave_type') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = leaveRequestsStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateLeaveRequest);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
      );
    }
    if (monthFilter) {
      rows = rows.filter(
        (r) => r.start_date.startsWith(monthFilter) || r.end_date.startsWith(monthFilter)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (typeFilter) rows = rows.filter((r) => r.leave_type === typeFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'created_at',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'start_date':
            return r.start_date;
          case 'status':
            return r.status;
          default:
            return r.created_at;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/leave' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'leave.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      leave_type: LeaveType;
      start_date: string;
      end_date: string;
      reason: string;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Select an employee or link your account to an employee');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot submit leave for this employee');
    }
    const totalDays = calculateInclusiveDays(p.start_date, p.end_date);
    if (totalDays <= 0) {
      throw new ApiError(422, 'INVALID_DATE_RANGE', 'End date must be on or after start date');
    }
    const created: MockLeaveRecord = {
      id: makeUuid('98000000'),
      employee_id: targetEmpId,
      leave_type: p.leave_type,
      start_date: p.start_date,
      end_date: p.end_date,
      total_days: totalDays,
      reason: p.reason.trim(),
      status: 'PENDING',
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    leaveRequestsStore.unshift(created);
    pushAudit(authed, 'SUBMIT_LEAVE', 'leave', 'leave_request', created.id, null, {
      employee_number: emp.employee_number,
      leave_type: created.leave_type,
      total_days: totalDays,
    });
    return { success: true, data: hydrateLeaveRequest(created) as T };
  }

  const leaveActionMatch = pathname.match(/^\/leave\/([^/]+)\/(approve|reject|cancel)$/);
  if (leaveActionMatch && m === 'POST') {
    const authed = requireAuth();
    const [, leaveId, action] = leaveActionMatch;
    const rec = leaveRequestsStore.find((r) => r.id === leaveId);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Leave request not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    if (action === 'cancel') {
      const scope = requirePermission(authed, 'leave.create');
      if (!isEmployeeInScope(emp, authed, scope)) {
        throw new ApiError(403, 'FORBIDDEN', 'You cannot cancel this leave request');
      }
      if (rec.status !== 'PENDING') {
        throw new ApiError(409, 'INVALID_STATUS', 'Only pending leave requests can be cancelled');
      }
      rec.status = 'CANCELLED';
      rec.updated_at = nowIso();
      pushAudit(authed, 'CANCEL_LEAVE', 'leave', 'leave_request', rec.id, { status: 'PENDING' }, { status: 'CANCELLED' });
      return { success: true, data: hydrateLeaveRequest(rec) as T };
    }

    const scope = requirePermission(authed, 'leave.approve');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot review leave requests outside your scope');
    }
    if (rec.status !== 'PENDING') {
      throw new ApiError(409, 'INVALID_STATUS', 'Only pending leave requests can be reviewed');
    }
    const p = (body ?? {}) as { review_notes?: string };
    rec.status = action === 'approve' ? 'APPROVED' : 'REJECTED';
    rec.reviewed_by = authed.id;
    rec.reviewed_at = nowIso();
    rec.review_notes = p.review_notes?.trim() || null;
    rec.updated_at = nowIso();

    pushAudit(
      authed,
      action === 'approve' ? 'APPROVE_LEAVE' : 'REJECT_LEAVE',
      'leave',
      'leave_request',
      rec.id,
      { status: 'PENDING' },
      { status: rec.status, review_notes: rec.review_notes }
    );
    return { success: true, data: hydrateLeaveRequest(rec) as T };
  }

  // ---- PAYROLL ----
  if (pathname === '/payroll/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'payroll.read');
    const period = (sp.get('period') ?? '').trim() || '2026-12';
    const scopedIds = new Set(
      employeesStore.filter((e) => isEmployeeInScope(e, authed, scope)).map((e) => e.id)
    );
    const items = payrollStore
      .filter((r) => r.period === period && scopedIds.has(r.employee_id))
      .map(hydratePayrollItem);

    const totalGross = items.reduce(
      (sum, i) => sum + i.base_salary + i.allowances + i.overtime_pay,
      0
    );
    const totalDeductions = items.reduce((sum, i) => sum + i.deductions + i.tax_pph21, 0);
    const totalNet = items.reduce((sum, i) => sum + i.net_salary, 0);

    const overview: PayrollOverview = {
      period,
      total_gross: totalGross,
      total_deductions: totalDeductions,
      total_net: totalNet,
      employee_count: items.length,
      draft_count: items.filter((i) => i.status === 'DRAFT').length,
      approved_count: items.filter((i) => i.status === 'APPROVED').length,
      paid_count: items.filter((i) => i.status === 'PAID').length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/payroll' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'payroll.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const period = (sp.get('period') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = payrollStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydratePayrollItem);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    if (period) rows = rows.filter((r) => r.period === period);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'employee_number',
      sp.get('sort_dir') ?? 'asc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'net_salary':
            return r.net_salary;
          case 'status':
            return r.status;
          default:
            return r.employee_number;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/payroll/generate' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'payroll.create');
    const p = (body ?? {}) as { period?: string };
    const period = (p.period ?? '').trim() || '2026-12';

    const activeEmps = employeesStore.filter(
      (e) => e.is_active && isEmployeeInScope(e, authed, scope)
    );
    let generated = 0;
    for (const emp of activeEmps) {
      const exists = payrollStore.some(
        (r) => r.employee_id === emp.id && r.period === period
      );
      if (!exists) {
        const base = DEFAULT_BASE_BY_LEVEL[emp.job_level_id] ?? 10_000_000;
        const allowances = Math.round(base * 0.12);
        const deductions = Math.round(base * 0.025);
        const tax = Math.round(base * 0.075);
        payrollStore.unshift({
          id: makeUuid('99100000'),
          period,
          employee_id: emp.id,
          base_salary: base,
          allowances,
          overtime_pay: 0,
          deductions,
          tax_pph21: tax,
          status: 'DRAFT',
          paid_at: null,
          notes: `Generated payroll for ${period}`,
          created_at: nowIso(),
          updated_at: nowIso(),
        });
        generated++;
      }
    }
    pushAudit(authed, 'GENERATE_PAYROLL', 'payroll', 'payroll_run', null, null, {
      period,
      generated_count: generated,
    });
    return { success: true, data: { period, generated_count: generated } as T };
  }

  const payrollEditMatch = pathname.match(/^\/payroll\/([^/]+)$/);
  if (payrollEditMatch && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'payroll.create');
    const rec = payrollStore.find((r) => r.id === payrollEditMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Payroll record not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp || !isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    }
    if (rec.status !== 'DRAFT') {
      throw new ApiError(409, 'INVALID_STATUS', 'Only DRAFT payroll entries can be adjusted');
    }
    const p = (body ?? {}) as {
      allowances?: number;
      overtime_pay?: number;
      deductions?: number;
      tax_pph21?: number;
      notes?: string | null;
    };
    rec.allowances = p.allowances ?? rec.allowances;
    rec.overtime_pay = p.overtime_pay ?? rec.overtime_pay;
    rec.deductions = p.deductions ?? rec.deductions;
    rec.tax_pph21 = p.tax_pph21 ?? rec.tax_pph21;
    rec.notes = p.notes !== undefined ? p.notes?.trim() || null : rec.notes;
    rec.updated_at = nowIso();
    pushAudit(authed, 'ADJUST_PAYROLL', 'payroll', 'payroll_item', rec.id, null, {
      period: rec.period,
      employee_number: emp.employee_number,
    });
    return { success: true, data: hydratePayrollItem(rec) as T };
  }

  const payrollActionMatch = pathname.match(/^\/payroll\/([^/]+)\/(approve|mark-paid)$/);
  if (payrollActionMatch && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'payroll.approve');
    const [, payrollId, action] = payrollActionMatch;
    const rec = payrollStore.find((r) => r.id === payrollId);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Payroll record not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp || !isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    }
    if (action === 'approve') {
      if (rec.status !== 'DRAFT') {
        throw new ApiError(409, 'INVALID_STATUS', 'Only DRAFT entries can be approved');
      }
      rec.status = 'APPROVED';
      rec.updated_at = nowIso();
      pushAudit(authed, 'APPROVE_PAYROLL', 'payroll', 'payroll_item', rec.id, { status: 'DRAFT' }, { status: 'APPROVED' });
      return { success: true, data: hydratePayrollItem(rec) as T };
    }
    if (rec.status !== 'APPROVED') {
      throw new ApiError(409, 'INVALID_STATUS', 'Only APPROVED entries can be marked as paid');
    }
    rec.status = 'PAID';
    rec.paid_at = nowIso();
    rec.updated_at = nowIso();
    pushAudit(authed, 'PAY_PAYROLL', 'payroll', 'payroll_item', rec.id, { status: 'APPROVED' }, { status: 'PAID' });
    return { success: true, data: hydratePayrollItem(rec) as T };
  }

  // ---- REIMBURSEMENTS ----
  if (pathname === '/reimbursements/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'reimbursement.read');
    const scopedIds = new Set(
      employeesStore.filter((e) => isEmployeeInScope(e, authed, scope)).map((e) => e.id)
    );
    const items = reimbursementStore.filter((r) => scopedIds.has(r.employee_id));

    const overview: ReimbursementOverview = {
      pending_count: items.filter((i) => i.status === 'PENDING').length,
      pending_amount: items
        .filter((i) => i.status === 'PENDING')
        .reduce((sum, i) => sum + i.amount, 0),
      approved_amount: items
        .filter((i) => i.status === 'APPROVED')
        .reduce((sum, i) => sum + i.amount, 0),
      paid_amount: items
        .filter((i) => i.status === 'PAID')
        .reduce((sum, i) => sum + i.amount, 0),
      total_claims: items.length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/reimbursements' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'reimbursement.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const catFilter = (sp.get('category') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = reimbursementStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateReimbursementItem);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q)
      );
    }
    if (monthFilter) rows = rows.filter((r) => r.expense_date.startsWith(monthFilter));
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (catFilter) rows = rows.filter((r) => r.category === catFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'expense_date',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'amount':
            return r.amount;
          case 'status':
            return r.status;
          default:
            return r.expense_date;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/reimbursements' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'reimbursement.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      title: string;
      category: ReimbursementCategory;
      expense_date: string;
      amount: number;
      description?: string | null;
      receipt_name?: string | null;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Select an employee or link your account to an employee');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot submit claims for this employee');
    }
    const created: MockReimbursementRecord = {
      id: makeUuid('99200000'),
      employee_id: targetEmpId,
      title: p.title.trim(),
      category: p.category,
      expense_date: p.expense_date,
      amount: Number(p.amount),
      description: p.description?.trim() || null,
      receipt_name: p.receipt_name?.trim() || null,
      status: 'PENDING',
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      paid_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    reimbursementStore.unshift(created);
    pushAudit(authed, 'SUBMIT_REIMBURSEMENT', 'reimbursement', 'reimbursement', created.id, null, {
      employee_number: emp.employee_number,
      category: created.category,
      amount: created.amount,
    });
    return { success: true, data: hydrateReimbursementItem(created) as T };
  }

  const reimbActionMatch = pathname.match(/^\/reimbursements\/([^/]+)\/(approve|reject|mark-paid)$/);
  if (reimbActionMatch && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'reimbursement.approve');
    const [, claimId, action] = reimbActionMatch;
    const rec = reimbursementStore.find((r) => r.id === claimId);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Reimbursement claim not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp || !isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    }

    const p = (body ?? {}) as { review_notes?: string };
    if (action === 'mark-paid') {
      if (rec.status !== 'APPROVED') {
        throw new ApiError(409, 'INVALID_STATUS', 'Only APPROVED claims can be marked as paid');
      }
      rec.status = 'PAID';
      rec.paid_at = nowIso();
      rec.updated_at = nowIso();
      pushAudit(authed, 'PAY_REIMBURSEMENT', 'reimbursement', 'reimbursement', rec.id, { status: 'APPROVED' }, { status: 'PAID' });
      return { success: true, data: hydrateReimbursementItem(rec) as T };
    }

    if (rec.status !== 'PENDING') {
      throw new ApiError(409, 'INVALID_STATUS', 'Only PENDING claims can be reviewed');
    }
    rec.status = action === 'approve' ? 'APPROVED' : 'REJECTED';
    rec.reviewed_by = authed.id;
    rec.reviewed_at = nowIso();
    rec.review_notes = p.review_notes?.trim() || null;
    rec.updated_at = nowIso();
    pushAudit(
      authed,
      action === 'approve' ? 'APPROVE_REIMBURSEMENT' : 'REJECT_REIMBURSEMENT',
      'reimbursement',
      'reimbursement',
      rec.id,
      { status: 'PENDING' },
      { status: rec.status, review_notes: rec.review_notes }
    );
    return { success: true, data: hydrateReimbursementItem(rec) as T };
  }

  // ---- OVERTIME ----
  if (pathname === '/overtime/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'overtime.read');
    const scopedIds = new Set(
      employeesStore.filter((e) => isEmployeeInScope(e, authed, scope)).map((e) => e.id)
    );
    const items = overtimeStore
      .filter((r) => scopedIds.has(r.employee_id))
      .map(hydrateOvertimeItem);
    const monthPrefix = todayIso().slice(0, 7);

    const overview: OvertimeOverview = {
      pending_count: items.filter((i) => i.status === 'PENDING').length,
      approved_hours_month:
        Math.round(
          items
            .filter((i) => i.status === 'APPROVED' && i.overtime_date.startsWith(monthPrefix))
            .reduce((sum, i) => sum + i.total_hours, 0) * 10
        ) / 10,
      total_estimated_pay: items
        .filter((i) => i.status === 'APPROVED')
        .reduce((sum, i) => sum + i.estimated_pay, 0),
      total_requests: items.length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/overtime' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'overtime.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const rateFilter = (sp.get('rate_type') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = overtimeStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateOvertimeItem);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
      );
    }
    if (monthFilter) rows = rows.filter((r) => r.overtime_date.startsWith(monthFilter));
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (rateFilter) rows = rows.filter((r) => r.rate_type === rateFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'overtime_date',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'total_hours':
            return r.total_hours;
          case 'status':
            return r.status;
          default:
            return r.overtime_date;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/overtime' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'overtime.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      overtime_date: string;
      start_time: string;
      end_time: string;
      rate_type: OvertimeRateType;
      reason: string;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Select an employee or link your account to an employee');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot submit overtime for this employee');
    }
    if (computeOvertimeHours(p.start_time, p.end_time) <= 0) {
      throw new ApiError(422, 'INVALID_TIME_RANGE', 'End time must be after start time');
    }

    const created: MockOvertimeRecord = {
      id: makeUuid('99300000'),
      employee_id: targetEmpId,
      overtime_date: p.overtime_date,
      start_time: p.start_time,
      end_time: p.end_time,
      rate_type: p.rate_type,
      reason: p.reason.trim(),
      status: 'PENDING',
      reviewed_by: null,
      reviewed_at: null,
      review_notes: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    overtimeStore.unshift(created);
    pushAudit(authed, 'SUBMIT_OVERTIME', 'overtime', 'overtime', created.id, null, {
      employee_number: emp.employee_number,
      overtime_date: created.overtime_date,
      hours: computeOvertimeHours(created.start_time, created.end_time),
    });
    return { success: true, data: hydrateOvertimeItem(created) as T };
  }

  const otActionMatch = pathname.match(/^\/overtime\/([^/]+)\/(approve|reject|cancel)$/);
  if (otActionMatch && m === 'POST') {
    const authed = requireAuth();
    const [, otId, action] = otActionMatch;
    const rec = overtimeStore.find((r) => r.id === otId);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Overtime request not found');
    const emp = employeesStore.find((e) => e.id === rec.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    if (action === 'cancel') {
      const scope = requirePermission(authed, 'overtime.create');
      if (!isEmployeeInScope(emp, authed, scope)) {
        throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
      }
      if (rec.status !== 'PENDING') {
        throw new ApiError(409, 'INVALID_STATUS', 'Only PENDING overtime requests can be cancelled');
      }
      rec.status = 'CANCELLED';
      rec.updated_at = nowIso();
      pushAudit(authed, 'CANCEL_OVERTIME', 'overtime', 'overtime', rec.id, { status: 'PENDING' }, { status: 'CANCELLED' });
      return { success: true, data: hydrateOvertimeItem(rec) as T };
    }

    const scope = requirePermission(authed, 'overtime.approve');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    }
    if (rec.status !== 'PENDING') {
      throw new ApiError(409, 'INVALID_STATUS', 'Only PENDING overtime requests can be reviewed');
    }
    const p = (body ?? {}) as { review_notes?: string };
    rec.status = action === 'approve' ? 'APPROVED' : 'REJECTED';
    rec.reviewed_by = authed.id;
    rec.reviewed_at = nowIso();
    rec.review_notes = p.review_notes?.trim() || null;
    rec.updated_at = nowIso();
    pushAudit(
      authed,
      action === 'approve' ? 'APPROVE_OVERTIME' : 'REJECT_OVERTIME',
      'overtime',
      'overtime',
      rec.id,
      { status: 'PENDING' },
      { status: rec.status, review_notes: rec.review_notes }
    );
    return { success: true, data: hydrateOvertimeItem(rec) as T };
  }

  // ---- ASSETS / INVENTORY ----
  if (pathname === '/assets/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'asset.read');
    const visible = assetsStore.filter((a) => isAssetVisibleToUser(a, authed, scope));

    const overview: AssetOverview = {
      total_assets: visible.length,
      assigned_count: visible.filter((a) => a.status === 'ASSIGNED').length,
      available_count: visible.filter((a) => a.status === 'AVAILABLE').length,
      maintenance_count: visible.filter((a) => a.status === 'MAINTENANCE').length,
      total_value: visible.reduce((sum, a) => sum + a.purchase_value, 0),
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/assets' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'asset.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const statusFilter = (sp.get('status') ?? '').trim();
    const categoryFilter = (sp.get('category') ?? '').trim();

    let rows = assetsStore
      .filter((a) => isAssetVisibleToUser(a, authed, scope))
      .map(hydrateAssetItem);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.asset_code.toLowerCase().includes(q) ||
          r.asset_name.toLowerCase().includes(q) ||
          (r.serial_number ?? '').toLowerCase().includes(q) ||
          (r.assigned_to_name ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (categoryFilter) rows = rows.filter((r) => r.category === categoryFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'asset_code',
      sp.get('sort_dir') ?? 'asc',
      (r, key) => {
        switch (key) {
          case 'asset_name':
            return r.asset_name;
          case 'purchase_value':
            return r.purchase_value;
          case 'status':
            return r.status;
          default:
            return r.asset_code;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/assets' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'asset.create');
    const p = (body ?? {}) as {
      asset_code: string;
      asset_name: string;
      category: AssetCategory;
      serial_number?: string | null;
      brand_model?: string | null;
      purchase_date?: string | null;
      purchase_value: number;
      condition: AssetCondition;
      notes?: string | null;
    };
    const code = p.asset_code.trim().toUpperCase();
    if (assetsStore.some((a) => a.asset_code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_CODE', `Asset code "${code}" already exists`);
    }
    const created: MockAssetRecord = {
      id: makeUuid('99400000'),
      asset_code: code,
      asset_name: p.asset_name.trim(),
      category: p.category,
      serial_number: p.serial_number?.trim() || null,
      brand_model: p.brand_model?.trim() || null,
      purchase_date: p.purchase_date || todayIso(),
      purchase_value: Number(p.purchase_value) || 0,
      condition: p.condition,
      status: 'AVAILABLE',
      assigned_to_id: null,
      assigned_date: null,
      notes: p.notes?.trim() || null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    assetsStore.unshift(created);
    pushAudit(authed, 'CREATE_ASSET', 'asset', 'asset', created.id, null, {
      asset_code: created.asset_code,
      asset_name: created.asset_name,
    });
    return { success: true, data: hydrateAssetItem(created) as T };
  }

  const assetEditMatch = pathname.match(/^\/assets\/([^/]+)$/);
  if (assetEditMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'asset.update');
    const rec = assetsStore.find((a) => a.id === assetEditMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Asset not found');
    const p = (body ?? {}) as {
      asset_name?: string;
      category?: AssetCategory;
      serial_number?: string | null;
      brand_model?: string | null;
      purchase_value?: number;
      condition?: AssetCondition;
      status?: AssetStatus;
      notes?: string | null;
    };
    rec.asset_name = p.asset_name?.trim() || rec.asset_name;
    rec.category = p.category ?? rec.category;
    rec.serial_number = p.serial_number !== undefined ? p.serial_number?.trim() || null : rec.serial_number;
    rec.brand_model = p.brand_model !== undefined ? p.brand_model?.trim() || null : rec.brand_model;
    rec.purchase_value = p.purchase_value !== undefined ? Number(p.purchase_value) : rec.purchase_value;
    rec.condition = p.condition ?? rec.condition;
    if (p.status && p.status !== 'ASSIGNED') {
      rec.status = p.status;
      if (p.status === 'AVAILABLE' || p.status === 'RETIRED') {
        rec.assigned_to_id = null;
        rec.assigned_date = null;
      }
    }
    rec.notes = p.notes !== undefined ? p.notes?.trim() || null : rec.notes;
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_ASSET', 'asset', 'asset', rec.id, null, {
      asset_code: rec.asset_code,
      status: rec.status,
      condition: rec.condition,
    });
    return { success: true, data: hydrateAssetItem(rec) as T };
  }

  const assetAssignMatch = pathname.match(/^\/assets\/([^/]+)\/(assign|return)$/);
  if (assetAssignMatch && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'asset.update');
    const [, assetId, action] = assetAssignMatch;
    const rec = assetsStore.find((a) => a.id === assetId);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Asset not found');

    if (action === 'assign') {
      const p = (body ?? {}) as { employee_id: string; assigned_date?: string; notes?: string };
      const emp = employeesStore.find((e) => e.id === p.employee_id);
      if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
      rec.assigned_to_id = emp.id;
      rec.assigned_date = p.assigned_date || todayIso();
      rec.status = 'ASSIGNED';
      if (p.notes?.trim()) rec.notes = p.notes.trim();
      rec.updated_at = nowIso();
      pushAudit(authed, 'ASSIGN_ASSET', 'asset', 'asset', rec.id, null, {
        asset_code: rec.asset_code,
        employee_number: emp.employee_number,
      });
      return { success: true, data: hydrateAssetItem(rec) as T };
    }

    const p = (body ?? {}) as { condition?: AssetCondition; notes?: string };
    const prevEmp = rec.assigned_to_id;
    rec.assigned_to_id = null;
    rec.assigned_date = null;
    if (p.condition) rec.condition = p.condition;
    rec.status = rec.condition === 'DAMAGED' ? 'MAINTENANCE' : 'AVAILABLE';
    if (p.notes?.trim()) rec.notes = p.notes.trim();
    rec.updated_at = nowIso();
    pushAudit(authed, 'RETURN_ASSET', 'asset', 'asset', rec.id, { assigned_to_id: prevEmp }, {
      status: rec.status,
      condition: rec.condition,
    });
    return { success: true, data: hydrateAssetItem(rec) as T };
  }

  // ---- TASK MANAGEMENT ----
  if (pathname === '/tasks/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'task.read');
    const visible = tasksStore.filter((t) => isTaskVisibleToUser(t, authed, scope));
    const today = todayIso();

    const overview: TaskOverview = {
      total_tasks: visible.length,
      todo_count: visible.filter((t) => t.status === 'TODO').length,
      in_progress_count: visible.filter(
        (t) => t.status === 'IN_PROGRESS' || t.status === 'IN_REVIEW'
      ).length,
      done_count: visible.filter((t) => t.status === 'DONE').length,
      overdue_count: visible.filter(
        (t) => t.status !== 'DONE' && Boolean(t.due_date && t.due_date < today)
      ).length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/tasks' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'task.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const statusFilter = (sp.get('status') ?? '').trim();
    const priorityFilter = (sp.get('priority') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = tasksStore
      .filter((t) => isTaskVisibleToUser(t, authed, scope))
      .map(hydrateTaskItem);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.task_code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          (r.assignee_name ?? '').toLowerCase().includes(q)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (priorityFilter) rows = rows.filter((r) => r.priority === priorityFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'due_date',
      sp.get('sort_dir') ?? 'asc',
      (r, key) => {
        switch (key) {
          case 'title':
            return r.title;
          case 'priority':
            return r.priority;
          case 'status':
            return r.status;
          default:
            return r.due_date ?? '9999-12-31';
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/tasks' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'task.create');
    const p = (body ?? {}) as {
      title: string;
      description?: string | null;
      assignee_id?: string | null;
      department_id?: string;
      priority: TaskPriority;
      due_date?: string | null;
    };
    const emp = p.assignee_id ? employeesStore.find((e) => e.id === p.assignee_id) : undefined;
    const deptId = emp?.department_id || p.department_id || authed.department_id || DEPT_IDS.ENG;
    if (scope === 'DEPARTMENT' && authed.department_id && deptId !== authed.department_id) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only create tasks within your department');
    }

    const nextNum = 101 + tasksStore.length;
    const created: MockTaskRecord = {
      id: makeUuid('99500000'),
      task_code: `TSK-${nextNum}`,
      title: p.title.trim(),
      description: p.description?.trim() || null,
      assignee_id: p.assignee_id || null,
      department_id: deptId,
      priority: p.priority ?? 'MEDIUM',
      status: 'TODO',
      due_date: p.due_date || null,
      created_by: authed.id,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    tasksStore.unshift(created);
    pushAudit(authed, 'CREATE_TASK', 'task', 'task', created.id, null, {
      task_code: created.task_code,
      title: created.title,
    });
    return { success: true, data: hydrateTaskItem(created) as T };
  }

  const taskStatusMatch = pathname.match(/^\/tasks\/([^/]+)\/status$/);
  if (taskStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'task.update');
    const rec = tasksStore.find((t) => t.id === taskStatusMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Task not found');
    if (!isTaskVisibleToUser(rec, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot update this task');
    }
    const p = (body ?? {}) as { status: TaskStatus };
    const prev = rec.status;
    rec.status = p.status;
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_TASK_STATUS', 'task', 'task', rec.id, { status: prev }, { status: rec.status });
    return { success: true, data: hydrateTaskItem(rec) as T };
  }

  const taskEditMatch = pathname.match(/^\/tasks\/([^/]+)$/);
  if (taskEditMatch && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'task.update');
    const rec = tasksStore.find((t) => t.id === taskEditMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Task not found');
    if (!isTaskVisibleToUser(rec, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot update this task');
    }
    const p = (body ?? {}) as {
      title?: string;
      description?: string | null;
      assignee_id?: string | null;
      priority?: TaskPriority;
      status?: TaskStatus;
      due_date?: string | null;
    };
    rec.title = p.title?.trim() || rec.title;
    rec.description = p.description !== undefined ? p.description?.trim() || null : rec.description;
    if (p.assignee_id !== undefined) {
      rec.assignee_id = p.assignee_id || null;
      const emp = rec.assignee_id ? employeesStore.find((e) => e.id === rec.assignee_id) : undefined;
      if (emp) rec.department_id = emp.department_id;
    }
    rec.priority = p.priority ?? rec.priority;
    rec.status = p.status ?? rec.status;
    rec.due_date = p.due_date !== undefined ? p.due_date || null : rec.due_date;
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_TASK', 'task', 'task', rec.id, null, {
      task_code: rec.task_code,
      status: rec.status,
    });
    return { success: true, data: hydrateTaskItem(rec) as T };
  }

  // ---- AUDIT LOGS ----
  if (pathname === '/audit-logs' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'audit.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const mod = (sp.get('module') ?? '').trim().toLowerCase();
    let list = [...auditLogsStore];
    if (q) {
      list = list.filter(
        (a) =>
          a.action.toLowerCase().includes(q) ||
          a.module.toLowerCase().includes(q) ||
          (a.user_email ?? '').toLowerCase().includes(q) ||
          (a.user_name ?? '').toLowerCase().includes(q)
      );
    }
    if (mod) list = list.filter((a) => a.module.toLowerCase() === mod);
    const paged = paginate(list, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  // ---- CAREER MANAGEMENT ----
  if (pathname === '/career/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'career.read');
    const visible = careerMovementsStore.filter((c) => isCareerMovementVisibleToUser(c, authed, scope));
    const overview: CareerOverview = {
      total_movements: visible.length,
      promotions_count: visible.filter((c) => c.movement_type === 'PROMOTION').length,
      transfers_count: visible.filter(
        (c) => c.movement_type === 'TRANSFER' || c.movement_type === 'ROLE_CHANGE'
      ).length,
      planned_count: visible.filter((c) => c.status === 'PLANNED').length,
      effective_count: visible.filter((c) => c.status === 'EFFECTIVE').length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/career' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'career.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const typeFilter = (sp.get('movement_type') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();
    const monthYear = (sp.get('month_year') ?? '').trim();

    let rows = careerMovementsStore
      .filter((c) => isCareerMovementVisibleToUser(c, authed, scope))
      .map(hydrateCareerMovement);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.movement_code.toLowerCase().includes(q) ||
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.new_position_name.toLowerCase().includes(q) ||
          r.new_department_name.toLowerCase().includes(q)
      );
    }
    if (typeFilter) rows = rows.filter((r) => r.movement_type === typeFilter);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) {
      rows = rows.filter(
        (r) => r.new_department_id === deptFilter || r.previous_department_id === deptFilter
      );
    }
    if (monthYear) {
      rows = rows.filter((r) => r.effective_date.startsWith(monthYear));
    }

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'effective_date',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'employee_name':
            return r.employee_name;
          case 'movement_type':
            return r.movement_type;
          case 'status':
            return r.status;
          default:
            return r.effective_date;
        }
      }
    );

    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/career' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'career.create');
    const p = body as {
      employee_id: string;
      movement_type: CareerMovementType;
      effective_date: string;
      status?: CareerMovementStatus;
      new_department_id: string;
      new_position_id: string;
      new_job_level_id: string;
      new_branch_id?: string | null;
      reason?: string;
      notes?: string;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (scope === 'DEPARTMENT' && authed.department_id && emp.department_id !== authed.department_id) {
      throw new ApiError(403, 'FORBIDDEN', 'Cannot create career movement outside your department');
    }

    const status: CareerMovementStatus = p.status ?? 'PLANNED';
    const nextNum = careerMovementsStore.length + 1;
    const now = nowIso();
    const rec: MockCareerMovementRecord = {
      id: makeUuid('95000000'),
      movement_code: `CAR-2026-${String(nextNum).padStart(3, '0')}`,
      employee_id: emp.id,
      movement_type: p.movement_type,
      effective_date: p.effective_date,
      status,
      previous_department_id: emp.department_id,
      new_department_id: p.new_department_id || emp.department_id,
      previous_position_id: emp.position_id,
      new_position_id: p.new_position_id || emp.position_id,
      previous_job_level_id: emp.job_level_id,
      new_job_level_id: p.new_job_level_id || emp.job_level_id,
      previous_branch_id: emp.branch_id,
      new_branch_id: p.new_branch_id || emp.branch_id,
      reason: p.reason?.trim() || null,
      notes: p.notes?.trim() || null,
      approved_by: status === 'EFFECTIVE' ? authed.id : null,
      created_at: now,
      updated_at: now,
    };
    careerMovementsStore.unshift(rec);

    if (status === 'EFFECTIVE') {
      emp.department_id = rec.new_department_id;
      emp.position_id = rec.new_position_id;
      emp.job_level_id = rec.new_job_level_id;
      if (rec.new_branch_id) emp.branch_id = rec.new_branch_id;
      emp.updated_at = now;
    }

    pushAudit(authed, 'CREATE_CAREER_MOVEMENT', 'career', 'career_movement', rec.id, null, rec);
    return { success: true, data: hydrateCareerMovement(rec) as T };
  }

  const careerPatchMatch = pathname.match(/^\/career\/([^/]+)$/);
  if (careerPatchMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'career.update');
    const rec = careerMovementsStore.find((c) => c.id === careerPatchMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Career movement not found');
    if (!isCareerMovementVisibleToUser(rec, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Career movement outside your scope');
    }

    const p = body as { status?: CareerMovementStatus; notes?: string; reason?: string };
    const prev = { ...rec };
    const now = nowIso();
    if (p.status) {
      rec.status = p.status;
      if (p.status === 'EFFECTIVE') {
        rec.approved_by = authed.id;
        const emp = employeesStore.find((e) => e.id === rec.employee_id);
        if (emp) {
          emp.department_id = rec.new_department_id;
          emp.position_id = rec.new_position_id;
          emp.job_level_id = rec.new_job_level_id;
          if (rec.new_branch_id) emp.branch_id = rec.new_branch_id;
          emp.updated_at = now;
        }
      }
    }
    if (p.notes !== undefined) rec.notes = p.notes.trim() || null;
    if (p.reason !== undefined) rec.reason = p.reason.trim() || null;
    rec.updated_at = now;

    pushAudit(authed, 'UPDATE_CAREER_MOVEMENT', 'career', 'career_movement', rec.id, prev, rec);
    return { success: true, data: hydrateCareerMovement(rec) as T };
  }

  // ---- RECRUITMENT ----
  if (pathname === '/recruitment/overview' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.read');
    const visibleJobs = jobPostingsStore.filter((j) => isJobVisibleToUser(j, authed, scope));
    const visibleJobIds = new Set(visibleJobs.map((j) => j.id));
    const visibleApps = applicantsStore.filter((a) => visibleJobIds.has(a.job_posting_id));

    const overview: RecruitmentOverview = {
      open_positions: visibleJobs.filter((j) => j.status === 'OPEN').length,
      total_applicants: visibleApps.length,
      in_interview_count: visibleApps.filter(
        (a) => a.stage === 'INTERVIEW' || a.stage === 'OFFER'
      ).length,
      hired_count: visibleApps.filter((a) => a.stage === 'HIRED').length,
    };
    return { success: true, data: overview as T };
  }

  if (pathname === '/recruitment/jobs' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = jobPostingsStore
      .filter((j) => isJobVisibleToUser(j, authed, scope))
      .map(hydrateJobPosting);
    if (q) {
      rows = rows.filter(
        (r) =>
          r.job_code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'created_at',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'title':
            return r.title;
          case 'status':
            return r.status;
          case 'closing_date':
            return r.closing_date ?? '9999-12-31';
          default:
            return r.created_at;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/recruitment/jobs' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.create');
    const p = body as {
      title: string;
      department_id: string;
      position_id: string;
      branch_id?: string | null;
      employment_type: EmploymentType;
      work_mode: WorkMode;
      headcount: number;
      status?: RecruitmentJobStatus;
      closing_date?: string | null;
      description?: string;
    };
    if (scope === 'DEPARTMENT' && authed.department_id && p.department_id !== authed.department_id) {
      throw new ApiError(403, 'FORBIDDEN', 'Cannot create job opening outside your department');
    }

    const now = nowIso();
    const nextNum = jobPostingsStore.length + 1;
    const rec: MockJobPostingRecord = {
      id: makeUuid('96000000'),
      job_code: `REQ-2026-${String(nextNum).padStart(3, '0')}`,
      title: p.title.trim(),
      department_id: p.department_id,
      position_id: p.position_id,
      branch_id: p.branch_id || null,
      employment_type: p.employment_type,
      work_mode: p.work_mode,
      headcount: Number(p.headcount) || 1,
      status: p.status ?? 'OPEN',
      closing_date: p.closing_date || null,
      description: p.description?.trim() || null,
      created_at: now,
      updated_at: now,
    };
    jobPostingsStore.unshift(rec);
    pushAudit(authed, 'CREATE_JOB_POSTING', 'recruitment', 'job_posting', rec.id, null, rec);
    return { success: true, data: hydrateJobPosting(rec) as T };
  }

  const jobPatchMatch = pathname.match(/^\/recruitment\/jobs\/([^/]+)$/);
  if (jobPatchMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.update');
    const rec = jobPostingsStore.find((j) => j.id === jobPatchMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Job posting not found');
    if (!isJobVisibleToUser(rec, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Job posting outside your scope');
    }
    const p = body as { status?: RecruitmentJobStatus; headcount?: number };
    const prev = { ...rec };
    if (p.status) rec.status = p.status;
    if (p.headcount !== undefined) rec.headcount = Number(p.headcount) || rec.headcount;
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_JOB_POSTING', 'recruitment', 'job_posting', rec.id, prev, rec);
    return { success: true, data: hydrateJobPosting(rec) as T };
  }

  if (pathname === '/recruitment/applicants' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.read');
    const visibleJobIds = new Set(
      jobPostingsStore.filter((j) => isJobVisibleToUser(j, authed, scope)).map((j) => j.id)
    );
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const jobFilter = (sp.get('job_posting_id') ?? '').trim();
    const stageFilter = (sp.get('stage') ?? '').trim();

    let rows = applicantsStore
      .filter((a) => visibleJobIds.has(a.job_posting_id))
      .map(hydrateApplicant);
    if (q) {
      rows = rows.filter(
        (r) =>
          r.applicant_code.toLowerCase().includes(q) ||
          r.full_name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.job_title.toLowerCase().includes(q)
      );
    }
    if (jobFilter) rows = rows.filter((r) => r.job_posting_id === jobFilter);
    if (stageFilter) rows = rows.filter((r) => r.stage === stageFilter);

    rows = sortRecords(
      rows,
      sp.get('sort_by') ?? 'applied_date',
      sp.get('sort_dir') ?? 'desc',
      (r, key) => {
        switch (key) {
          case 'full_name':
            return r.full_name;
          case 'stage':
            return r.stage;
          default:
            return r.applied_date;
        }
      }
    );
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/recruitment/applicants' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.create');
    const p = body as {
      job_posting_id: string;
      full_name: string;
      email: string;
      phone?: string;
      source: string;
      expected_salary?: number | null;
      notes?: string;
    };
    const job = jobPostingsStore.find((j) => j.id === p.job_posting_id);
    if (!job) throw new ApiError(404, 'NOT_FOUND', 'Job posting not found');
    if (!isJobVisibleToUser(job, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Job posting outside your scope');
    }

    const now = nowIso();
    const nextNum = applicantsStore.length + 1;
    const rec: MockApplicantRecord = {
      id: makeUuid('97000000'),
      applicant_code: `APP-2026-${String(nextNum).padStart(3, '0')}`,
      job_posting_id: job.id,
      full_name: p.full_name.trim(),
      email: p.email.trim().toLowerCase(),
      phone: p.phone?.trim() || null,
      source: p.source.trim() || 'Direct',
      stage: 'APPLIED',
      applied_date: todayIso(),
      expected_salary: p.expected_salary ? Number(p.expected_salary) : null,
      notes: p.notes?.trim() || null,
      created_at: now,
      updated_at: now,
    };
    applicantsStore.unshift(rec);
    pushAudit(authed, 'CREATE_APPLICANT', 'recruitment', 'applicant', rec.id, null, rec);
    return { success: true, data: hydrateApplicant(rec) as T };
  }

  const applicantPatchMatch = pathname.match(/^\/recruitment\/applicants\/([^/]+)$/);
  if (applicantPatchMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'recruitment.update');
    const rec = applicantsStore.find((a) => a.id === applicantPatchMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Applicant not found');
    const job = jobPostingsStore.find((j) => j.id === rec.job_posting_id);
    if (job && !isJobVisibleToUser(job, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Applicant outside your scope');
    }
    const p = body as { stage?: RecruitmentCandidateStage; notes?: string };
    const prev = { ...rec };
    if (p.stage) rec.stage = p.stage;
    if (p.notes !== undefined) rec.notes = p.notes.trim() || null;
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_APPLICANT_STAGE', 'recruitment', 'applicant', rec.id, prev, rec);
    return { success: true, data: hydrateApplicant(rec) as T };
  }

  // =========================================================================
  // HR-39 Security & Administration Fallback Handlers
  // TODO: hapus fallback setelah HRS-197 selesai
  // =========================================================================
  if (pathname === '/security/mfa/status' && m === 'GET') {
    const authed = requireAuth();
    const status = getOrCreateMfaState(authed);
    return { success: true, data: status as T };
  }

  if (pathname === '/security/mfa/enroll' && m === 'POST') {
    const authed = requireAuth();
    const enrollment: MfaEnrollmentResponse = {
      secret: 'JBSWY3DPEHPK3PXP',
      otpauth_uri: `otpauth://totp/HRIS:${encodeURIComponent(authed.email)}?secret=JBSWY3DPEHPK3PXP&issuer=EnterpriseHRIS`,
      recovery_codes: ['HRIS-8492-K1', 'HRIS-3104-M7', 'HRIS-9921-Q4', 'HRIS-5570-B2', 'HRIS-1183-Z9', 'HRIS-6429-R5'],
    };
    mfaPendingSecrets.set(authed.id, enrollment);
    return { success: true, data: enrollment as T };
  }

  if (pathname === '/security/mfa/verify' && m === 'POST') {
    const authed = requireAuth();
    const p = body as { code?: string };
    const code = (p.code ?? '').trim();
    if (!/^\d{6}$/.test(code)) {
      throw new ApiError(400, 'INVALID_OTP', 'Enter a valid 6-digit authenticator code.');
    }
    const pending = mfaPendingSecrets.get(authed.id);
    const nextState: MfaStatus = {
      enabled: true,
      required_by_policy: isPrivilegedMfaRole(authed),
      method: 'TOTP',
      enrolled_at: nowIso(),
      recovery_codes_remaining: pending?.recovery_codes.length ?? 6,
    };
    mfaStatusStore.set(authed.id, nextState);
    mfaPendingSecrets.delete(authed.id);
    pushAudit(authed, 'ENABLE_MFA', 'security', 'mfa', authed.id, { enabled: false }, nextState);
    return { success: true, data: nextState as T };
  }

  if (pathname === '/security/mfa/disable' && m === 'POST') {
    const authed = requireAuth();
    const p = body as { reason?: string };
    const prev = getOrCreateMfaState(authed);
    const nextState: MfaStatus = {
      enabled: false,
      required_by_policy: isPrivilegedMfaRole(authed),
      method: null,
      enrolled_at: null,
      recovery_codes_remaining: 0,
    };
    mfaStatusStore.set(authed.id, nextState);
    pushAudit(authed, 'DISABLE_MFA', 'security', 'mfa', authed.id, prev, {
      ...nextState,
      reason: p.reason?.trim() || null,
    });
    return { success: true, data: nextState as T };
  }

  if (pathname === '/security/access-reviews' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'role.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const statusFilter = (sp.get('status') ?? '').trim();
    let rows = [...accessReviewsStore];
    if (q) {
      rows = rows.filter(
        (r) =>
          r.user_name.toLowerCase().includes(q) ||
          r.user_email.toLowerCase().includes(q) ||
          r.cycle_name.toLowerCase().includes(q) ||
          r.role_codes.some((c) => c.toLowerCase().includes(q))
      );
    }
    if (statusFilter) {
      rows = rows.filter((r) => r.status === statusFilter);
    }
    return { success: true, data: rows as T };
  }

  if (pathname === '/security/access-reviews/cycles' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const p = body as { cycle_name?: string; due_date?: string };
    if (!p.cycle_name?.trim() || !p.due_date?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Cycle name and due date are required');
    }
    const created: AccessReviewItem = {
      id: makeUuid('98100000'),
      cycle_name: p.cycle_name.trim(),
      user_id: USER_IDS.DEPT_MGR,
      user_name: 'Budi Santoso',
      user_email: 'dept.manager@company.local',
      role_codes: ['DEPARTMENT_MANAGER'],
      department_name: 'Engineering',
      last_login_at: nowIso(),
      status: 'PENDING',
      reviewer_name: null,
      reviewed_at: null,
      decision_notes: null,
      due_date: p.due_date.trim(),
    };
    accessReviewsStore.unshift(created);
    pushAudit(authed, 'CREATE_ACCESS_REVIEW_CYCLE', 'security', 'access_review', created.id, null, created);
    return { success: true, data: created as T };
  }

  const accessReviewDecisionMatch = pathname.match(/^\/security\/access-reviews\/([^/]+)\/decision$/);
  if (accessReviewDecisionMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const rec = accessReviewsStore.find((r) => r.id === accessReviewDecisionMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Access review item not found');
    const p = body as { status?: AccessReviewStatus; decision_notes?: string };
    if (p.status !== 'CERTIFIED' && p.status !== 'REVOKED') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Decision status must be CERTIFIED or REVOKED');
    }
    const prev = { ...rec };
    rec.status = p.status;
    rec.reviewer_name = authed.full_name;
    rec.reviewed_at = nowIso();
    rec.decision_notes = p.decision_notes?.trim() || null;
    pushAudit(authed, `ACCESS_REVIEW_${p.status}`, 'security', 'access_review', rec.id, prev, rec);
    return { success: true, data: rec as T };
  }

  if (pathname === '/security/dsar' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'audit.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const statusFilter = (sp.get('status') ?? '').trim();
    const typeFilter = (sp.get('request_type') ?? '').trim();
    let rows = [...dsarStore];
    if (q) {
      rows = rows.filter(
        (r) =>
          r.request_code.toLowerCase().includes(q) ||
          r.subject_name.toLowerCase().includes(q) ||
          r.subject_email.toLowerCase().includes(q)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (typeFilter) rows = rows.filter((r) => r.request_type === typeFilter);
    return { success: true, data: rows as T };
  }

  if (pathname === '/security/dsar' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'user.update');
    const p = body as {
      subject_name?: string;
      subject_email?: string;
      employee_number?: string;
      request_type?: DsarRequestType;
      reason?: string;
    };
    if (!p.subject_name?.trim() || !p.subject_email?.trim() || !p.request_type || !p.reason?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Subject details, request type, and reason are required');
    }
    const due = new Date();
    due.setDate(due.getDate() + 14);
    const created: DataSubjectRequestItem = {
      id: makeUuid('98200000'),
      request_code: `DSAR-2026-${String(dsarStore.length + 1).padStart(3, '0')}`,
      subject_name: p.subject_name.trim(),
      subject_email: p.subject_email.trim().toLowerCase(),
      employee_number: p.employee_number?.trim() || null,
      request_type: p.request_type,
      status: 'SUBMITTED',
      reason: p.reason.trim(),
      legal_hold_blocked: false,
      submitted_at: nowIso(),
      sla_due_date: due.toISOString().slice(0, 10),
      resolved_at: null,
      handler_name: null,
      resolution_notes: null,
    };
    dsarStore.unshift(created);
    pushAudit(authed, 'CREATE_DSAR', 'security', 'dsar', created.id, null, created);
    return { success: true, data: created as T };
  }

  const dsarStatusMatch = pathname.match(/^\/security\/dsar\/([^/]+)\/status$/);
  if (dsarStatusMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'user.update');
    const rec = dsarStore.find((r) => r.id === dsarStatusMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'DSAR request not found');
    const p = body as { status?: DsarStatus; resolution_notes?: string };
    if (!p.status) throw new ApiError(400, 'VALIDATION_ERROR', 'Target status is required');
    if (p.status === 'COMPLETED' && rec.request_type === 'ERASURE' && rec.legal_hold_blocked) {
      throw new ApiError(
        409,
        'LEGAL_HOLD_ACTIVE',
        'Erasure cannot be completed while a Legal Hold is active on this data category (BL-39-08).'
      );
    }
    const prev = { ...rec };
    rec.status = p.status;
    rec.handler_name = authed.full_name;
    rec.resolution_notes = p.resolution_notes?.trim() || rec.resolution_notes;
    if (p.status === 'COMPLETED' || p.status === 'REJECTED') {
      rec.resolved_at = nowIso();
    }
    pushAudit(authed, `DSAR_${p.status}`, 'security', 'dsar', rec.id, prev, rec);
    return { success: true, data: rec as T };
  }

  if (pathname === '/security/retention-policies' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'audit.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let rows = [...retentionPoliciesStore];
    if (q) {
      rows = rows.filter(
        (r) =>
          r.policy_code.toLowerCase().includes(q) ||
          r.data_category.toLowerCase().includes(q) ||
          r.legal_basis.toLowerCase().includes(q)
      );
    }
    return { success: true, data: rows as T };
  }

  if (pathname === '/security/retention-policies' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const p = body as {
      policy_code?: string;
      data_category?: string;
      retention_months?: number;
      action?: RetentionAction;
      schedule?: RetentionSchedule;
      legal_basis?: string;
    };
    if (!p.policy_code?.trim() || !p.data_category?.trim() || !p.retention_months || !p.action || !p.legal_basis?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'All retention policy fields are required');
    }
    const created: RetentionPolicyItem = {
      id: makeUuid('98300000'),
      policy_code: p.policy_code.trim().toUpperCase(),
      data_category: p.data_category.trim(),
      retention_months: Number(p.retention_months),
      action: p.action,
      schedule: p.schedule ?? 'MONTHLY',
      legal_basis: p.legal_basis.trim(),
      is_active: true,
      legal_hold: false,
      legal_hold_reason: null,
      last_run_at: null,
      next_run_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
      updated_at: nowIso(),
    };
    retentionPoliciesStore.unshift(created);
    pushAudit(authed, 'CREATE_RETENTION_POLICY', 'security', 'retention_policy', created.id, null, created);
    return { success: true, data: created as T };
  }

  const retentionPutMatch = pathname.match(/^\/security\/retention-policies\/([^/]+)$/);
  if (retentionPutMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const rec = retentionPoliciesStore.find((r) => r.id === retentionPutMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Retention policy not found');
    const p = body as Partial<RetentionPolicyItem>;
    const prev = { ...rec };
    if (p.data_category !== undefined) rec.data_category = p.data_category.trim();
    if (p.retention_months !== undefined) rec.retention_months = Number(p.retention_months);
    if (p.action !== undefined) rec.action = p.action;
    if (p.schedule !== undefined) rec.schedule = p.schedule;
    if (p.legal_basis !== undefined) rec.legal_basis = p.legal_basis.trim();
    if (p.is_active !== undefined) rec.is_active = Boolean(p.is_active);
    if (p.legal_hold !== undefined) {
      rec.legal_hold = Boolean(p.legal_hold);
      rec.legal_hold_reason = rec.legal_hold ? (p.legal_hold_reason?.trim() || 'Active legal hold') : null;
    }
    rec.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_RETENTION_POLICY', 'security', 'retention_policy', rec.id, prev, rec);
    return { success: true, data: rec as T };
  }

  if (pathname === '/security/break-glass' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'audit.read');
    const statusFilter = (sp.get('status') ?? '').trim();
    let rows = [...breakGlassStore];
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    return { success: true, data: rows as T };
  }

  if (pathname === '/security/break-glass' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'user.update');
    const p = body as {
      incident_ticket?: string;
      target_scope?: string;
      reason?: string;
      duration_hours?: number;
    };
    if (!p.incident_ticket?.trim() || !p.target_scope?.trim() || !p.reason?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Incident ticket, target scope, and reason are required');
    }
    const hours = Math.min(Math.max(Number(p.duration_hours ?? 2), 1), 8);
    const created: BreakGlassSessionItem = {
      id: makeUuid('98400000'),
      incident_ticket: p.incident_ticket.trim().toUpperCase(),
      requester_id: authed.id,
      requester_name: authed.full_name,
      requester_email: authed.email,
      target_scope: p.target_scope.trim(),
      reason: p.reason.trim(),
      duration_hours: hours,
      status: 'PENDING_APPROVAL',
      approver_name: null,
      approved_at: null,
      expires_at: null,
      revoked_at: null,
      revoke_reason: null,
      audit_tag: `BG-${p.incident_ticket.trim().toUpperCase()}`,
      created_at: nowIso(),
    };
    breakGlassStore.unshift(created);
    pushAudit(authed, 'REQUEST_BREAK_GLASS', 'security', 'break_glass', created.id, null, created);
    return { success: true, data: created as T };
  }

  const breakGlassApproveMatch = pathname.match(/^\/security\/break-glass\/([^/]+)\/approve$/);
  if (breakGlassApproveMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const rec = breakGlassStore.find((r) => r.id === breakGlassApproveMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Break-glass session not found');
    if (rec.status !== 'PENDING_APPROVAL') {
      throw new ApiError(409, 'INVALID_STATE', 'Only pending break-glass requests can be approved');
    }
    if (rec.requester_id === authed.id) {
      throw new ApiError(
        403,
        'MAKER_CHECKER_VIOLATION',
        'Requester cannot approve their own break-glass request (BL-39-06 / BL-39-07).'
      );
    }
    const prev = { ...rec };
    const now = Date.now();
    rec.status = 'ACTIVE';
    rec.approver_name = authed.full_name;
    rec.approved_at = new Date(now).toISOString();
    rec.expires_at = new Date(now + rec.duration_hours * 3600_000).toISOString();
    pushAudit(authed, 'APPROVE_BREAK_GLASS', 'security', 'break_glass', rec.id, prev, rec);
    return { success: true, data: rec as T };
  }

  const breakGlassRevokeMatch = pathname.match(/^\/security\/break-glass\/([^/]+)\/revoke$/);
  if (breakGlassRevokeMatch && m === 'PATCH') {
    const authed = requireAuth();
    requirePermission(authed, 'role.update');
    const rec = breakGlassStore.find((r) => r.id === breakGlassRevokeMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Break-glass session not found');
    const p = body as { revoke_reason?: string };
    const prev = { ...rec };
    rec.status = 'REVOKED';
    rec.revoked_at = nowIso();
    rec.revoke_reason = p.revoke_reason?.trim() || 'Revoked by tenant security admin';
    pushAudit(authed, 'REVOKE_BREAK_GLASS', 'security', 'break_glass', rec.id, prev, rec);
    return { success: true, data: rec as T };
  }

  // =========================================================================
  // HR-03 Employment Management (HRS-86 / HRS-6)
  // TODO: hapus fallback setelah HRS-74 selesai
  // =========================================================================
  if (pathname === '/employment/policies' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    return { success: true, data: contractPoliciesStore as T };
  }

  if (pathname === '/employment/policies' && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'organization.update') && !hasPerm(authed, 'role.update')) {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya Company Admin yang dapat mengubah parameter aturan kontrak');
    }
    const p = body as {
      version?: string;
      effective_date?: string;
      rules: ContractPolicyRule[];
      regulatory_parameters: RegulatoryParameter[];
    };
    const nextVersion = p.version?.trim() || `v2026.${contractPoliciesStore.length + 1}`;
    contractPoliciesStore.forEach((item) => {
      item.is_active = false;
    });
    const created: ContractPolicyVersion = {
      id: `pol-${Date.now()}`,
      version: nextVersion,
      effective_date: p.effective_date || todayIso(),
      is_active: true,
      updated_by: authed.full_name,
      updated_at: nowIso(),
      rules: p.rules,
      regulatory_parameters: p.regulatory_parameters.map((param) => ({
        ...param,
        updated_at: nowIso(),
      })),
    };
    contractPoliciesStore.unshift(created);
    pushAudit(authed, 'UPDATE_CONTRACT_POLICY', 'employment', 'contract_policy', created.id, null, created);
    return { success: true, data: created as T };
  }

  if (pathname === '/employment/contracts/expiring' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    const maxDays = Number(sp.get('max_days') || '90');
    const refreshed = refreshEmploymentContractMetrics(employmentContractsStore);
    const items = refreshed
      .filter(
        (c) =>
          (c.status === 'ACTIVE' || c.status === 'EXPIRING') &&
          c.days_until_expiry !== null &&
          c.days_until_expiry >= 0 &&
          c.days_until_expiry <= maxDays
      )
      .sort((a, b) => (a.days_until_expiry ?? 999) - (b.days_until_expiry ?? 999));

    const summary: ExpiringContractsSummary = {
      total_expiring: items.length,
      critical_14d: items.filter((c) => (c.days_until_expiry ?? 999) <= 14).length,
      soon_30d: items.filter((c) => (c.days_until_expiry ?? 999) > 14 && (c.days_until_expiry ?? 999) <= 30).length,
      upcoming_60d: items.filter((c) => (c.days_until_expiry ?? 999) > 30 && (c.days_until_expiry ?? 999) <= 60).length,
      upcoming_90d: items.filter((c) => (c.days_until_expiry ?? 999) > 60 && (c.days_until_expiry ?? 999) <= 90).length,
      items,
    };
    return { success: true, data: summary as T };
  }

  if (pathname === '/employment/contracts' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    let rows = refreshEmploymentContractMetrics(employmentContractsStore);
    const q = (sp.get('search') ?? '').toLowerCase().trim();
    const contractType = sp.get('contract_type') ?? '';
    const status = sp.get('status') ?? '';
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.contract_number.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    if (contractType) rows = rows.filter((r) => r.contract_type === contractType);
    if (status) rows = rows.filter((r) => r.status === status);
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  const singleContractMatch = pathname.match(/^\/employment\/contracts\/([^/]+)$/);
  if (singleContractMatch && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    const rec = refreshEmploymentContractMetrics(employmentContractsStore).find(
      (c) => c.id === singleContractMatch[1]
    );
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Employment contract not found');
    return { success: true, data: rec as T };
  }

  const remindContractMatch = pathname.match(/^\/employment\/contracts\/([^/]+)\/remind$/);
  if (remindContractMatch && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.update') && !hasPerm(authed, 'employee.create')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin mengirim pengingat kontrak');
    }
    const rec = employmentContractsStore.find((c) => c.id === remindContractMatch[1]);
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Employment contract not found');
    const p = body as { days_tier?: number };
    rec.reminder_tier_sent = p.days_tier ?? rec.days_until_expiry ?? 30;
    rec.updated_at = nowIso();
    pushAudit(authed, 'SEND_CONTRACT_REMINDER', 'employment', 'contract', rec.id, null, {
      contract_number: rec.contract_number,
      days_tier: rec.reminder_tier_sent,
    });
    return { success: true, data: rec as T };
  }

  if (pathname === '/employment/contracts' && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.create') && !hasPerm(authed, 'employee.update')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin membuat kontrak kerja');
    }
    const p = body as {
      employee_id: string;
      contract_type: ContractCategory;
      start_date: string;
      end_date?: string | null;
      probation_end_date?: string | null;
      notes?: string;
      acknowledge_warnings?: boolean;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    const overlap = findOverlappingContract(p.employee_id, p.start_date, p.end_date ?? null);
    if (overlap) {
      throw new ApiError(
        409,
        'OVERLAPPING_CONTRACT',
        `Kontrak aktif tumpang tindih dengan ${overlap.contract_number} (${overlap.start_date} s/d ${overlap.end_date ?? 'Tidak terbatas'}).`,
        { existing_contract: overlap }
      );
    }

    const activePolicy = contractPoliciesStore.find((pol) => pol.is_active) ?? contractPoliciesStore[0];
    const evaluation = evaluateContractPolicy(activePolicy, {
      contract_type: p.contract_type,
      start_date: p.start_date,
      end_date: p.end_date ?? null,
      probation_end_date: p.probation_end_date ?? null,
      extension_sequence: 0,
    });
    if (evaluation.blocked.length > 0) {
      throw new ApiError(422, 'CONTRACT_POLICY_BLOCKED', evaluation.blocked.join(' '), {
        violations: evaluation.blocked,
      });
    }
    if (evaluation.warnings.length > 0 && !p.acknowledge_warnings) {
      throw new ApiError(422, 'CONTRACT_POLICY_WARNING', evaluation.warnings.join(' '), {
        warnings: evaluation.warnings,
      });
    }

    const created = buildContractRecord(emp, {
      contract_type: p.contract_type,
      start_date: p.start_date,
      end_date: p.end_date ?? null,
      probation_end_date: p.probation_end_date ?? null,
      extension_sequence: 0,
      parent_contract_id: null,
      policy_version: activePolicy?.version ?? 'v2026.2',
      policy_warnings: evaluation.warnings,
      notes: p.notes ?? null,
    });
    employmentContractsStore.unshift(created);
    pushAudit(authed, 'CREATE_EMPLOYMENT_CONTRACT', 'employment', 'contract', created.id, null, created);
    return { success: true, data: created as T };
  }

  const renewContractMatch = pathname.match(/^\/employment\/contracts\/([^/]+)\/renew$/);
  if (renewContractMatch && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.create') && !hasPerm(authed, 'employee.update')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin memperpanjang kontrak');
    }
    const prevContract = employmentContractsStore.find((c) => c.id === renewContractMatch[1]);
    if (!prevContract) throw new ApiError(404, 'NOT_FOUND', 'Source contract not found');
    const emp = employeesStore.find((e) => e.id === prevContract.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');

    const p = body as {
      contract_type: ContractCategory;
      start_date: string;
      end_date?: string | null;
      probation_end_date?: string | null;
      notes?: string;
      acknowledge_warnings?: boolean;
    };

    const overlap = findOverlappingContract(
      prevContract.employee_id,
      p.start_date,
      p.end_date ?? null,
      prevContract.id
    );
    if (overlap) {
      throw new ApiError(
        409,
        'OVERLAPPING_CONTRACT',
        `Tanggal perpanjangan tumpang tindih dengan kontrak aktif ${overlap.contract_number}.`,
        { existing_contract: overlap }
      );
    }

    const nextSeq = prevContract.extension_sequence + 1;
    const activePolicy = contractPoliciesStore.find((pol) => pol.is_active) ?? contractPoliciesStore[0];
    const evaluation = evaluateContractPolicy(activePolicy, {
      contract_type: p.contract_type,
      start_date: p.start_date,
      end_date: p.end_date ?? null,
      probation_end_date: p.probation_end_date ?? null,
      extension_sequence: nextSeq,
    });
    if (evaluation.blocked.length > 0) {
      throw new ApiError(422, 'CONTRACT_POLICY_BLOCKED', evaluation.blocked.join(' '), {
        violations: evaluation.blocked,
      });
    }
    if (evaluation.warnings.length > 0 && !p.acknowledge_warnings) {
      throw new ApiError(422, 'CONTRACT_POLICY_WARNING', evaluation.warnings.join(' '), {
        warnings: evaluation.warnings,
      });
    }

    // Close previous contract at start_date - 1 day (BL-03-02)
    prevContract.end_date = shiftIsoDate(p.start_date, -1);
    prevContract.status = 'CLOSED';
    prevContract.updated_at = nowIso();

    const renewed = buildContractRecord(emp, {
      contract_type: p.contract_type,
      start_date: p.start_date,
      end_date: p.end_date ?? null,
      probation_end_date: p.probation_end_date ?? null,
      extension_sequence: nextSeq,
      parent_contract_id: prevContract.id,
      policy_version: activePolicy?.version ?? 'v2026.2',
      policy_warnings: evaluation.warnings,
      notes: p.notes ?? null,
    });
    employmentContractsStore.unshift(renewed);
    pushAudit(authed, 'RENEW_EMPLOYMENT_CONTRACT', 'employment', 'contract', renewed.id, prevContract, renewed);
    return { success: true, data: renewed as T };
  }

  if (pathname === '/employment/reminder-config' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    return { success: true, data: contractReminderConfigStore as T };
  }

  if (pathname === '/employment/reminder-config' && m === 'PUT') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'organization.update') && !hasPerm(authed, 'role.update')) {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya Company Admin yang dapat mengubah jadwal pengingat T-N');
    }
    const p = body as Pick<ContractReminderConfig, 'tiers'>;
    contractReminderConfigStore.tiers = p.tiers.sort((a, b) => b.days_before - a.days_before);
    contractReminderConfigStore.updated_at = nowIso();
    contractReminderConfigStore.updated_by = authed.full_name;
    pushAudit(authed, 'UPDATE_REMINDER_CONFIG', 'employment', 'reminder_config', 'default', null, contractReminderConfigStore);
    return { success: true, data: contractReminderConfigStore as T };
  }

  if (pathname === '/employment/transactions' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    let rows = [...employmentTransactionsStore];
    const q = (sp.get('search') ?? '').toLowerCase().trim();
    const txType = sp.get('transaction_type') ?? '';
    const status = sp.get('status') ?? '';
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.transaction_code.toLowerCase().includes(q)
      );
    }
    if (txType) rows = rows.filter((r) => r.transaction_type === txType);
    if (status) rows = rows.filter((r) => r.status === status);
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/employment/transactions' && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.update') && !hasPerm(authed, 'employee.status')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin mengajukan transaksi kepegawaian');
    }
    const p = body as {
      employee_id: string;
      transaction_type: EmploymentTransactionType;
      effective_date: string;
      new_branch_id: string;
      new_department_id: string;
      new_position_id: string;
      new_job_level_id: string;
      new_employment_status: EmploymentStatus;
      reason: string;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    const branch = branchesStore.find((b) => b.id === p.new_branch_id);
    const dept = departmentsStore.find((d) => d.id === p.new_department_id);
    const pos = positionsStore.find((po) => po.id === p.new_position_id);
    const level = jobLevelsStore.find((l) => l.id === p.new_job_level_id);

    const created: EmploymentTransactionItem = {
      id: `tx-${Date.now()}`,
      transaction_code: `TRX-EMP-${String(employmentTransactionsStore.length + 1).padStart(4, '0')}`,
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      transaction_type: p.transaction_type,
      effective_date: p.effective_date,
      previous_employment_end_date: shiftIsoDate(p.effective_date, -1),
      previous_branch_name: resolveBranchName(emp.branch_id),
      previous_department_name: resolveDepartmentName(emp.department_id),
      previous_position_name: resolvePositionName(emp.position_id),
      previous_job_level_name: resolveJobLevelName(emp.job_level_id),
      previous_employment_status: emp.employment_status,
      new_branch_id: p.new_branch_id,
      new_branch_name: branch?.branch_name ?? resolveBranchName(emp.branch_id),
      new_department_id: p.new_department_id,
      new_department_name: dept?.department_name ?? resolveDepartmentName(emp.department_id),
      new_position_id: p.new_position_id,
      new_position_name: pos?.position_name ?? resolvePositionName(emp.position_id),
      new_job_level_id: p.new_job_level_id,
      new_job_level_name: level?.level_name ?? resolveJobLevelName(emp.job_level_id),
      new_employment_status: p.new_employment_status,
      reason: p.reason,
      status: 'PENDING',
      submitted_by: authed.full_name,
      submitted_at: nowIso(),
      reviewed_by: null,
      reviewed_at: null,
      decision_notes: null,
      generated_sk_number: null,
    };
    employmentTransactionsStore.unshift(created);
    pushAudit(authed, 'CREATE_EMPLOYMENT_TRANSACTION', 'employment', 'transaction', created.id, null, created);
    return { success: true, data: created as T };
  }

  const txDecisionMatch = pathname.match(/^\/employment\/transactions\/([^/]+)\/decision$/);
  if (txDecisionMatch && m === 'PATCH') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.update') && !hasPerm(authed, 'employee.status')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin memproses persetujuan transaksi');
    }
    const tx = employmentTransactionsStore.find((t) => t.id === txDecisionMatch[1]);
    if (!tx) throw new ApiError(404, 'NOT_FOUND', 'Employment transaction not found');
    const p = body as { decision: 'APPROVED' | 'REJECTED'; decision_notes?: string };
    const prev = { ...tx };
    tx.status = p.decision;
    tx.reviewed_by = authed.full_name;
    tx.reviewed_at = nowIso();
    tx.decision_notes = p.decision_notes?.trim() || null;

    if (p.decision === 'APPROVED') {
      // BL-03-02: close existing active employment record at effective_date - 1 day and create new record
      const activeExisting = employmentContractsStore.find(
        (c) => c.employee_id === tx.employee_id && (c.status === 'ACTIVE' || c.status === 'EXPIRING')
      );
      if (activeExisting) {
        activeExisting.end_date = shiftIsoDate(tx.effective_date, -1);
        activeExisting.status = 'CLOSED';
        activeExisting.updated_at = nowIso();
      }
      const emp = employeesStore.find((e) => e.id === tx.employee_id);
      if (emp) {
        emp.branch_id = tx.new_branch_id;
        emp.department_id = tx.new_department_id;
        emp.position_id = tx.new_position_id;
        emp.job_level_id = tx.new_job_level_id;
        emp.employment_status = tx.new_employment_status;

        const newRecord = buildContractRecord(emp, {
          contract_type: emp.employment_type === 'PERMANENT' ? 'PKWTT' : 'PKWT',
          start_date: tx.effective_date,
          end_date: emp.employment_type === 'PERMANENT' ? null : shiftIsoDate(tx.effective_date, 365),
          probation_end_date: null,
          extension_sequence: activeExisting ? activeExisting.extension_sequence : 0,
          parent_contract_id: activeExisting?.id ?? null,
          policy_version: contractPoliciesStore[0]?.version ?? 'v2026.1',
          policy_warnings: [],
          notes: `Dibuat otomatis dari transaksi ${tx.transaction_code} (${tx.transaction_type})`,
        });
        employmentContractsStore.unshift(newRecord);
      }

      // BL-03-05: auto-generate immutable SK number
      const skNumber = generateNextSkNumber(tx.transaction_type, tx.effective_date);
      tx.generated_sk_number = skNumber;
      const skRecord: DecisionLetterItem = {
        id: `sk-${Date.now()}`,
        sk_number: skNumber,
        letter_type: tx.transaction_type,
        title: `Surat Keputusan ${tx.transaction_type.replace(/_/g, ' ')} — ${tx.employee_name}`,
        employee_id: tx.employee_id,
        employee_number: tx.employee_number,
        employee_name: tx.employee_name,
        department_name: tx.new_department_name,
        position_name: tx.new_position_name,
        source_reference: tx.transaction_code,
        effective_date: tx.effective_date,
        issued_date: todayIso(),
        signatory_name: 'Rina Kusuma',
        signatory_title: 'VP Human Resources',
        status: 'ISSUED',
        summary: `${tx.transaction_type}: ${tx.previous_position_name} (${tx.previous_department_name}) → ${tx.new_position_name} (${tx.new_department_name}). Efektif ${tx.effective_date}.`,
        created_by: authed.full_name,
        created_at: nowIso(),
      };
      decisionLettersStore.unshift(skRecord);
    }

    pushAudit(authed, `EMPLOYMENT_TX_${p.decision}`, 'employment', 'transaction', tx.id, prev, tx);
    return { success: true, data: tx as T };
  }

  if (pathname === '/employment/decision-letters/format' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    return { success: true, data: decisionLetterFormatStore as T };
  }

  if (pathname === '/employment/decision-letters/format' && m === 'PUT') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'organization.update') && !hasPerm(authed, 'role.update')) {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya Company Admin yang dapat mengubah format nomor SK');
    }
    const p = body as { pattern: string };
    decisionLetterFormatStore.pattern = p.pattern.trim() || 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}';
    decisionLetterFormatStore.sample_preview = formatSkPreview(
      decisionLetterFormatStore.pattern,
      'PROMOTION',
      todayIso(),
      decisionLetterFormatStore.next_sequence
    );
    decisionLetterFormatStore.updated_at = nowIso();
    decisionLetterFormatStore.updated_by = authed.full_name;
    pushAudit(authed, 'UPDATE_SK_FORMAT', 'employment', 'decision_letter_format', 'default', null, decisionLetterFormatStore);
    return { success: true, data: decisionLetterFormatStore as T };
  }

  if (pathname === '/employment/decision-letters' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee.read');
    let rows = [...decisionLettersStore];
    const q = (sp.get('search') ?? '').toLowerCase().trim();
    const letterType = sp.get('letter_type') ?? '';
    const status = sp.get('status') ?? '';
    if (q) {
      rows = rows.filter(
        (r) =>
          r.sk_number.toLowerCase().includes(q) ||
          r.employee_name.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q)
      );
    }
    if (letterType) rows = rows.filter((r) => r.letter_type === letterType);
    if (status) rows = rows.filter((r) => r.status === status);
    const paged = paginate(rows, sp);
    return { success: true, data: paged.data as T, meta: paged.meta };
  }

  if (pathname === '/employment/decision-letters' && m === 'POST') {
    const authed = requireAuth();
    if (!hasPerm(authed, 'employee.update') && !hasPerm(authed, 'employee.status')) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin menerbitkan Surat Keputusan');
    }
    const p = body as {
      employee_id: string;
      letter_type: DecisionLetterType;
      title: string;
      source_reference?: string;
      effective_date: string;
      signatory_name: string;
      signatory_title: string;
      summary: string;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    const skNumber = generateNextSkNumber(p.letter_type, p.effective_date);
    const created: DecisionLetterItem = {
      id: `sk-${Date.now()}`,
      sk_number: skNumber,
      letter_type: p.letter_type,
      title: p.title,
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_name: resolveDepartmentName(emp.department_id),
      position_name: resolvePositionName(emp.position_id),
      source_reference: p.source_reference?.trim() || null,
      effective_date: p.effective_date,
      issued_date: todayIso(),
      signatory_name: p.signatory_name,
      signatory_title: p.signatory_title,
      status: 'ISSUED',
      summary: p.summary,
      created_by: authed.full_name,
      created_at: nowIso(),
    };
    decisionLettersStore.unshift(created);
    pushAudit(authed, 'ISSUE_DECISION_LETTER', 'employment', 'decision_letter', created.id, null, created);
    return { success: true, data: created as T };
  }

  // =========================================================================
  // HR-04 — Document Management Fallback
  // TODO: hapus fallback setelah HRS-83 selesai
  // =========================================================================
  if (pathname === '/documents/categories' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.read');
    const items = documentCategoriesStore.map((cat) => ({
      ...cat,
      document_count: managedDocumentsStore.filter((d) => d.category_id === cat.id && !d.deleted_at).length,
    }));
    return { success: true, data: items as T };
  }

  if (pathname === '/documents/categories' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const p = body as {
      code: string;
      name: string;
      description?: string;
      default_classification: DocumentClassification;
      retention_years: number;
      requires_expiry: boolean;
      allowed_mime_types?: string[];
    };
    const code = (p.code ?? '').trim().toUpperCase();
    if (!code || !p.name?.trim()) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Kode dan nama kategori dokumen wajib diisi.');
    }
    if (documentCategoriesStore.some((c) => c.code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_CATEGORY', `Kode kategori ${code} sudah terdaftar.`);
    }
    const created: DocumentCategoryItem = {
      id: makeUuid('96000000'),
      code,
      name: p.name.trim(),
      description: p.description?.trim() ?? '',
      default_classification: p.default_classification ?? 'UMUM',
      retention_years: Math.max(1, Number(p.retention_years || 5)),
      requires_expiry: Boolean(p.requires_expiry),
      allowed_mime_types:
        p.allowed_mime_types && p.allowed_mime_types.length > 0
          ? p.allowed_mime_types
          : ['application/pdf', 'image/jpeg', 'image/png'],
      is_active: true,
      document_count: 0,
      updated_at: nowIso(),
    };
    documentCategoriesStore.unshift(created);
    pushAudit(authed, 'CREATE_DOCUMENT_CATEGORY', 'documents', 'document_category', created.id, null, created);
    return { success: true, data: created as T };
  }

  const docCatPutMatch = pathname.match(/^\/documents\/categories\/([^/]+)$/);
  if (docCatPutMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const cat = documentCategoriesStore.find((c) => c.id === docCatPutMatch[1]);
    if (!cat) throw new ApiError(404, 'NOT_FOUND', 'Kategori dokumen tidak ditemukan.');
    const p = body as Partial<DocumentCategoryItem>;
    const before = { ...cat };
    if (p.name !== undefined) cat.name = p.name.trim();
    if (p.description !== undefined) cat.description = p.description.trim();
    if (p.default_classification !== undefined) cat.default_classification = p.default_classification;
    if (p.retention_years !== undefined) cat.retention_years = Math.max(1, Number(p.retention_years));
    if (p.requires_expiry !== undefined) cat.requires_expiry = Boolean(p.requires_expiry);
    if (p.allowed_mime_types !== undefined) cat.allowed_mime_types = p.allowed_mime_types;
    if (p.is_active !== undefined) cat.is_active = Boolean(p.is_active);
    cat.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_DOCUMENT_CATEGORY', 'documents', 'document_category', cat.id, before, cat);
    return {
      success: true,
      data: {
        ...cat,
        document_count: managedDocumentsStore.filter((d) => d.category_id === cat.id && !d.deleted_at).length,
      } as T,
    };
  }

  if (pathname === '/documents/templates' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.read');
    const category = sp.get('category') || '';
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let items = [...letterTemplatesStore];
    if (category) items = items.filter((t) => t.category === category);
    if (q) {
      items = items.filter(
        (t) => t.code.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)
      );
    }
    return { success: true, data: items as T };
  }

  if (pathname === '/documents/templates' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const p = body as {
      code: string;
      name: string;
      category: LetterTemplateCategory;
      description?: string;
      body_template: string;
      change_note?: string;
    };
    const code = (p.code ?? '').trim().toUpperCase();
    if (!code || !p.name?.trim() || !p.body_template?.trim()) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Kode, nama, dan isi template surat wajib diisi.');
    }
    if (letterTemplatesStore.some((t) => t.code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_TEMPLATE', `Kode template ${code} sudah digunakan.`);
    }
    const placeholders = extractTemplatePlaceholders(p.body_template);
    const now = nowIso();
    const created: LetterTemplateItem = {
      id: makeUuid('96200000'),
      code,
      name: p.name.trim(),
      category: p.category ?? 'SK',
      description: p.description?.trim() ?? '',
      current_version: 1,
      body_template: p.body_template,
      placeholders,
      is_active: true,
      updated_by: authed.full_name,
      updated_at: now,
      versions: [
        {
          version: 1,
          body_template: p.body_template,
          placeholders,
          change_note: p.change_note?.trim() || 'Versi awal template',
          created_by: authed.full_name,
          created_at: now,
        },
      ],
    };
    letterTemplatesStore.unshift(created);
    pushAudit(authed, 'CREATE_LETTER_TEMPLATE', 'documents', 'letter_template', created.id, null, created);
    return { success: true, data: created as T };
  }

  const tplPutMatch = pathname.match(/^\/documents\/templates\/([^/]+)$/);
  if (tplPutMatch && m === 'PUT') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const tpl = letterTemplatesStore.find((t) => t.id === tplPutMatch[1]);
    if (!tpl) throw new ApiError(404, 'NOT_FOUND', 'Template surat tidak ditemukan.');
    const p = body as {
      name?: string;
      category?: LetterTemplateCategory;
      description?: string;
      body_template?: string;
      change_note?: string;
      is_active?: boolean;
    };
    const before = { current_version: tpl.current_version, name: tpl.name };
    if (p.name !== undefined) tpl.name = p.name.trim();
    if (p.category !== undefined) tpl.category = p.category;
    if (p.description !== undefined) tpl.description = p.description.trim();
    if (p.is_active !== undefined) tpl.is_active = Boolean(p.is_active);
    const now = nowIso();
    // BL-04-04: Pembaruan body template menerbitkan versi baru tanpa mengubah surat lama
    if (p.body_template !== undefined && p.body_template !== tpl.body_template) {
      const nextVersion = tpl.current_version + 1;
      const placeholders = extractTemplatePlaceholders(p.body_template);
      tpl.current_version = nextVersion;
      tpl.body_template = p.body_template;
      tpl.placeholders = placeholders;
      tpl.versions.unshift({
        version: nextVersion,
        body_template: p.body_template,
        placeholders,
        change_note: p.change_note?.trim() || `Pembaruan versi v${nextVersion}`,
        created_by: authed.full_name,
        created_at: now,
      });
    }
    tpl.updated_by = authed.full_name;
    tpl.updated_at = now;
    pushAudit(authed, 'UPDATE_LETTER_TEMPLATE', 'documents', 'letter_template', tpl.id, before, {
      current_version: tpl.current_version,
      name: tpl.name,
    });
    return { success: true, data: tpl as T };
  }

  if (pathname === '/documents/letters' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let items = [...generatedLettersStore];
    if (q) {
      items = items.filter(
        (l) =>
          l.letter_number.toLowerCase().includes(q) ||
          l.employee_name.toLowerCase().includes(q) ||
          l.template_name.toLowerCase().includes(q)
      );
    }
    return { success: true, data: items as T };
  }

  if (pathname === '/documents/letters' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const p = body as {
      template_id: string;
      employee_id: string;
      title?: string;
      effective_date?: string | null;
      classification?: DocumentClassification;
      custom_values?: Record<string, string>;
    };
    const tpl = letterTemplatesStore.find((t) => t.id === p.template_id);
    if (!tpl) throw new ApiError(404, 'NOT_FOUND', 'Template surat tidak ditemukan.');
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan.');
    const deptName = resolveDepartmentName(emp.department_id);
    const posName = resolvePositionName(emp.position_id);
    const issuedDate = todayIso();
    const snapshot: Record<string, string> = {
      employee_name: emp.full_name,
      employee_number: emp.employee_number,
      department_name: deptName,
      position_name: posName,
      effective_date: p.effective_date || issuedDate,
      issued_date: issuedDate,
      ...(p.custom_values ?? {}),
    };
    const renderedContent = renderTemplateBody(tpl.body_template, snapshot);
    const seq = String(generatedLettersStore.length + 1).padStart(3, '0');
    const letterNumber = `DOC/${tpl.code}/${new Date().getFullYear()}/${seq}`;
    const created: GeneratedLetterItem = {
      id: makeUuid('96300000'),
      letter_number: letterNumber,
      title: p.title?.trim() || `${tpl.name} — ${emp.full_name}`,
      template_id: tpl.id,
      template_code: tpl.code,
      template_name: tpl.name,
      template_version: tpl.current_version,
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_name: deptName,
      position_name: posName,
      issued_date: issuedDate,
      effective_date: p.effective_date || null,
      classification: p.classification ?? 'TERBATAS',
      rendered_content: renderedContent,
      data_snapshot: snapshot,
      created_by: authed.full_name,
      created_at: nowIso(),
    };
    generatedLettersStore.unshift(created);
    pushAudit(authed, 'GENERATE_LETTER', 'documents', 'generated_letter', created.id, null, {
      letter_number: created.letter_number,
      template_code: created.template_code,
      template_version: created.template_version,
      employee_id: created.employee_id,
    });
    return { success: true, data: created as T };
  }

  if (pathname === '/documents/expiring' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee_document.read');
    const withinDays = Number(sp.get('days') || '90');
    const categoryId = sp.get('category_id') || '';
    const hydrated = managedDocumentsStore
      .filter((d) => !d.deleted_at && Boolean(d.expiry_date))
      .filter((d) => {
        const emp = employeesStore.find((e) => e.id === d.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : true;
      })
      .map((d) => hydrateManagedDocument(d, authed));
    const filtered = hydrated
      .filter((d) => (categoryId ? d.category_id === categoryId : true))
      .filter((d) => d.days_until_expiry !== null && d.days_until_expiry <= withinDays)
      .sort((a, b) => (a.days_until_expiry ?? 9999) - (b.days_until_expiry ?? 9999));

    const summary: ExpiringDocumentsSummary = {
      total_tracked: hydrated.length,
      expired_count: hydrated.filter((d) => (d.days_until_expiry ?? 1) < 0).length,
      within_30_days: hydrated.filter((d) => d.days_until_expiry !== null && d.days_until_expiry >= 0 && d.days_until_expiry <= 30).length,
      within_60_days: hydrated.filter((d) => d.days_until_expiry !== null && d.days_until_expiry > 30 && d.days_until_expiry <= 60).length,
      within_90_days: hydrated.filter((d) => d.days_until_expiry !== null && d.days_until_expiry > 60 && d.days_until_expiry <= 90).length,
      items: filtered,
    };
    return { success: true, data: summary as T };
  }

  const docRemindMatch = pathname.match(/^\/documents\/([^/]+)\/remind$/);
  if (docRemindMatch && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const doc = managedDocumentsStore.find((d) => d.id === docRemindMatch[1] && !d.deleted_at);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan.');
    doc.last_reminded_at = nowIso();
    pushAudit(authed, 'SEND_DOCUMENT_EXPIRY_REMINDER', 'documents', 'document', doc.id, null, {
      employee_id: doc.employee_id,
      title: doc.title,
      expiry_date: doc.expiry_date,
    });
    return { success: true, data: hydrateManagedDocument(doc, authed) as T };
  }

  const docOpenMatch = pathname.match(/^\/documents\/([^/]+)\/open$/);
  if (docOpenMatch && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.read');
    const doc = managedDocumentsStore.find((d) => d.id === docOpenMatch[1]);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan.');
    const hydrated = hydrateManagedDocument(doc, authed);
    // BL-04-02: Enforcement klasifikasi akses
    if (!hydrated.can_access) {
      pushAudit(authed, 'ACCESS_DENIED_DOCUMENT', 'documents', 'document', doc.id, null, {
        classification: doc.classification,
        reason: hydrated.access_denied_reason,
      });
      throw new ApiError(403, 'DOCUMENT_ACCESS_DENIED', hydrated.access_denied_reason ?? 'Akses ditolak berdasarkan klasifikasi dokumen.');
    }
    let auditLogId: string | null = null;
    const shouldAudit = doc.classification === 'TERBATAS' || doc.classification === 'RAHASIA';
    // BL-04-03: Unduh dan pembukaan dokumen Terbatas/Rahasia tercatat pada audit log
    if (shouldAudit) {
      pushAudit(authed, 'OPEN_SENSITIVE_DOCUMENT', 'documents', 'document', doc.id, null, {
        title: doc.title,
        classification: doc.classification,
        employee_id: doc.employee_id,
      });
      auditLogId = auditLogsStore[0]?.id ?? null;
    }
    const resp: DocumentOpenResponse = {
      document: hydrated,
      preview_text: `Dokumen: ${doc.title}\nBerkas: ${doc.file_name} (${doc.verified_mime_type})\nKlasifikasi: ${doc.classification}\nStatus Pemindaian: ${doc.scan_status}\nKaryawan: ${hydrated.employee_name} (${hydrated.employee_number})`,
      audit_logged: shouldAudit,
      audit_log_id: auditLogId,
    };
    return { success: true, data: resp as T };
  }

  const docRestoreMatch = pathname.match(/^\/documents\/([^/]+)\/restore$/);
  if (docRestoreMatch && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.delete');
    const doc = managedDocumentsStore.find((d) => d.id === docRestoreMatch[1]);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan.');
    doc.deleted_at = null;
    doc.deleted_by = null;
    doc.retention_until = null;
    pushAudit(authed, 'RESTORE_DOCUMENT', 'documents', 'document', doc.id);
    return { success: true, data: hydrateManagedDocument(doc, authed) as T };
  }

  const docDeleteMatch = pathname.match(/^\/documents\/([^/]+)$/);
  if (docDeleteMatch && m === 'DELETE') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.delete');
    const doc = managedDocumentsStore.find((d) => d.id === docDeleteMatch[1] && !d.deleted_at);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan atau sudah dihapus lunak.');
    const cat = documentCategoriesStore.find((c) => c.id === doc.category_id);
    const retentionYears = cat?.retention_years ?? 5;
    // BL-04-05: Penghapusan lunak; penghapusan permanen mengikuti kebijakan retensi
    doc.deleted_at = nowIso();
    doc.deleted_by = authed.full_name;
    doc.retention_until = shiftIsoDate(todayIso(), retentionYears * 365);
    pushAudit(authed, 'SOFT_DELETE_DOCUMENT', 'documents', 'document', doc.id, null, {
      title: doc.title,
      retention_until: doc.retention_until,
    });
    return { success: true, data: hydrateManagedDocument(doc, authed) as T };
  }

  if (pathname === '/documents' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'employee_document.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const employeeId = sp.get('employee_id') || '';
    const categoryId = sp.get('category_id') || '';
    const classification = sp.get('classification') || '';
    const includeDeleted = sp.get('include_deleted') === 'true';

    let items = managedDocumentsStore
      .filter((d) => (includeDeleted ? true : !d.deleted_at))
      .filter((d) => {
        const emp = employeesStore.find((e) => e.id === d.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : true;
      })
      .map((d) => hydrateManagedDocument(d, authed));

    if (employeeId) items = items.filter((d) => d.employee_id === employeeId);
    if (categoryId) items = items.filter((d) => d.category_id === categoryId);
    if (classification) items = items.filter((d) => d.classification === classification);
    if (q) {
      items = items.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.file_name.toLowerCase().includes(q) ||
          d.employee_name.toLowerCase().includes(q) ||
          d.category_name.toLowerCase().includes(q)
      );
    }
    return { success: true, data: items as T };
  }

  if (pathname === '/documents' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'employee_document.create');
    const p = body as {
      employee_id: string;
      category_id: string;
      title: string;
      file_name: string;
      mime_type: string;
      file_size_bytes: number;
      content_signature_hex?: string;
      classification: DocumentClassification;
      allowed_roles?: string[];
      issue_date?: string | null;
      expiry_date?: string | null;
      simulate_malware?: boolean;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan.');
    const cat = documentCategoriesStore.find((c) => c.id === p.category_id);
    if (!cat) throw new ApiError(404, 'NOT_FOUND', 'Kategori dokumen tidak ditemukan.');
    if (!p.title?.trim() || !p.file_name?.trim()) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Judul dokumen dan berkas wajib diisi.');
    }
    // BL-04-01: Pemindaian keamanan & verifikasi isi berkas (bukan hanya ekstensi)
    const lowerName = p.file_name.toLowerCase();
    const sig = (p.content_signature_hex ?? '').toUpperCase();
    if (p.simulate_malware || lowerName.includes('eicar') || lowerName.includes('malware')) {
      throw new ApiError(422, 'MALWARE_DETECTED', 'Berkas ditolak oleh pemindai keamanan: terindikasi konten berbahaya (BL-04-01).');
    }
    if (sig.startsWith('4D5A') || sig.startsWith('7F454C46') || lowerName.endsWith('.exe') || lowerName.endsWith('.bat') || lowerName.endsWith('.sh')) {
      throw new ApiError(422, 'CONTENT_VALIDATION_FAILED', 'Berkas ditolak: isi file terdeteksi sebagai executable/skrip berbahaya, tidak sesuai tipe dokumen yang diizinkan (BL-04-01).');
    }
    const verifiedMime = verifyMimeFromSignature(sig, p.mime_type, lowerName);
    if (!verifiedMime) {
      throw new ApiError(
        422,
        'CONTENT_VALIDATION_FAILED',
        'Berkas ditolak: magic bytes / isi berkas tidak cocok dengan ekstensi atau tipe MIME yang diizinkan (BL-04-01).'
      );
    }
    if (p.classification === 'RAHASIA' && (!p.allowed_roles || p.allowed_roles.length === 0)) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Dokumen klasifikasi Rahasia wajib menentukan minimal satu peran yang ditunjuk (BL-04-02).');
    }
    if (cat.requires_expiry && !p.expiry_date) {
      throw new ApiError(422, 'VALIDATION_ERROR', `Kategori ${cat.name} mewajibkan tanggal kedaluwarsa.`);
    }

    const created: MockManagedDocumentRecord = {
      id: makeUuid('96100000'),
      employee_id: emp.id,
      category_id: cat.id,
      title: p.title.trim(),
      file_name: p.file_name.trim(),
      mime_type: p.mime_type || verifiedMime,
      verified_mime_type: verifiedMime,
      file_size_bytes: Math.max(128, Number(p.file_size_bytes || 1024)),
      classification: p.classification ?? cat.default_classification,
      allowed_roles: p.classification === 'RAHASIA' ? p.allowed_roles ?? ['Super Admin'] : [],
      scan_status: 'CLEAN',
      scan_message: `Terverifikasi aman (${verifiedMime})`,
      issue_date: p.issue_date || todayIso(),
      expiry_date: p.expiry_date || null,
      uploaded_by: authed.id,
      uploaded_by_name: authed.full_name,
      created_at: nowIso(),
      deleted_at: null,
      deleted_by: null,
      retention_until: null,
      last_reminded_at: null,
    };
    managedDocumentsStore.unshift(created);
    pushAudit(authed, 'UPLOAD_DOCUMENT', 'documents', 'document', created.id, null, {
      title: created.title,
      classification: created.classification,
      verified_mime_type: created.verified_mime_type,
      scan_status: created.scan_status,
    });
    return { success: true, data: hydrateManagedDocument(created, authed) as T };
  }

  // =========================================================================
  // HR-10: Shift & Roster (SCR-HR10-01 s.d. SCR-HR10-04)
  // TODO: hapus fallback setelah HRS-100 selesai
  // =========================================================================
  if (pathname === '/shifts/definitions' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    const search = (sp.get('search') ?? '').trim().toLowerCase();
    const activeParam = sp.get('is_active');
    let items = [...shiftDefinitionsStore];
    if (search) {
      items = items.filter(
        (s) =>
          s.code.toLowerCase().includes(search) ||
          s.name.toLowerCase().includes(search) ||
          (s.description ?? '').toLowerCase().includes(search)
      );
    }
    if (activeParam === 'true' || activeParam === 'false') {
      const want = activeParam === 'true';
      items = items.filter((s) => s.is_active === want);
    }
    return { success: true, data: items as T };
  }

  if (pathname === '/shifts/definitions' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat menambah definisi shift.');
    }
    const p = (body ?? {}) as Partial<ShiftDefinitionItem>;
    const code = (p.code ?? '').trim().toUpperCase();
    const name = (p.name ?? '').trim();
    const startTime = (p.start_time ?? '').trim();
    const endTime = (p.end_time ?? '').trim();
    if (!code || !name || !startTime || !endTime) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Kode, nama, jam mulai, dan jam selesai wajib diisi.');
    }
    if (shiftDefinitionsStore.some((s) => s.code.toUpperCase() === code)) {
      throw new ApiError(409, 'DUPLICATE_SHIFT_CODE', `Kode shift "${code}" sudah terdaftar.`);
    }
    const breakMinutes = Number(p.break_minutes ?? 60);
    const isOvernight = Boolean(p.is_overnight);
    const workHours = computeShiftWorkHours(startTime, endTime, breakMinutes, isOvernight);
    const created: ShiftDefinitionItem = {
      id: crypto.randomUUID(),
      code,
      name,
      start_time: startTime,
      end_time: endTime,
      break_minutes: breakMinutes,
      work_hours: workHours,
      is_overnight: isOvernight,
      grace_period_minutes: Number(p.grace_period_minutes ?? 10),
      color: p.color || '#2563EB',
      is_active: p.is_active ?? true,
      description: p.description?.trim() || null,
      updated_at: nowIso(),
    };
    shiftDefinitionsStore.unshift(created);
    pushAudit(authed, 'CREATE_SHIFT_DEFINITION', 'shifts', 'shift_definition', created.id, null, {
      code: created.code,
      name: created.name,
      work_hours: created.work_hours,
    });
    return { success: true, data: created as T };
  }

  const shiftDefMatch = pathname.match(/^\/shifts\/definitions\/([^/]+)$/);
  if (shiftDefMatch && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat mengubah definisi shift.');
    }
    const target = shiftDefinitionsStore.find((s) => s.id === shiftDefMatch[1]);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Definisi shift tidak ditemukan.');
    const p = (body ?? {}) as Partial<ShiftDefinitionItem>;
    const nextCode = p.code ? p.code.trim().toUpperCase() : target.code;
    if (
      nextCode !== target.code &&
      shiftDefinitionsStore.some((s) => s.id !== target.id && s.code.toUpperCase() === nextCode)
    ) {
      throw new ApiError(409, 'DUPLICATE_SHIFT_CODE', `Kode shift "${nextCode}" sudah digunakan.`);
    }
    target.code = nextCode;
    if (p.name !== undefined) target.name = p.name.trim();
    if (p.start_time !== undefined) target.start_time = p.start_time.trim();
    if (p.end_time !== undefined) target.end_time = p.end_time.trim();
    if (p.break_minutes !== undefined) target.break_minutes = Number(p.break_minutes);
    if (p.is_overnight !== undefined) target.is_overnight = Boolean(p.is_overnight);
    if (p.grace_period_minutes !== undefined) target.grace_period_minutes = Number(p.grace_period_minutes);
    if (p.color !== undefined) target.color = p.color;
    if (p.is_active !== undefined) target.is_active = Boolean(p.is_active);
    if (p.description !== undefined) target.description = p.description?.trim() || null;
    target.work_hours = computeShiftWorkHours(
      target.start_time,
      target.end_time,
      target.break_minutes,
      target.is_overnight
    );
    target.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_SHIFT_DEFINITION', 'shifts', 'shift_definition', target.id, null, {
      code: target.code,
      is_active: target.is_active,
    });
    return { success: true, data: target as T };
  }

  if (shiftDefMatch && m === 'DELETE') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat menonaktifkan definisi shift.');
    }
    const target = shiftDefinitionsStore.find((s) => s.id === shiftDefMatch[1]);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Definisi shift tidak ditemukan.');
    target.is_active = false;
    target.updated_at = nowIso();
    pushAudit(authed, 'DEACTIVATE_SHIFT_DEFINITION', 'shifts', 'shift_definition', target.id, null, {
      code: target.code,
    });
    return { success: true, data: target as T };
  }

  if (pathname === '/shifts/policy' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    return { success: true, data: { ...shiftPolicyStore } as T };
  }

  if (pathname === '/shifts/policy' && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat mengubah kebijakan batas jam kerja.');
    }
    const p = (body ?? {}) as Partial<ShiftPolicyConfig>;
    if (p.max_consecutive_hours !== undefined) {
      const val = Number(p.max_consecutive_hours);
      if (val < 4 || val > 24) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Batas jam kerja berturut-turut harus antara 4 dan 24 jam.');
      }
      shiftPolicyStore.max_consecutive_hours = val;
    }
    if (p.max_consecutive_days !== undefined) {
      shiftPolicyStore.max_consecutive_days = Math.max(1, Math.min(14, Number(p.max_consecutive_days)));
    }
    if (p.min_rest_hours_between_shifts !== undefined) {
      shiftPolicyStore.min_rest_hours_between_shifts = Math.max(
        4,
        Math.min(24, Number(p.min_rest_hours_between_shifts))
      );
    }
    shiftPolicyStore.updated_by = authed.full_name;
    shiftPolicyStore.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_SHIFT_POLICY', 'shifts', 'shift_policy', 'default', null, { ...shiftPolicyStore });
    return { success: true, data: { ...shiftPolicyStore } as T };
  }

  if (pathname === '/shifts/roster' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    const search = (sp.get('search') ?? '').trim().toLowerCase();
    const departmentId = sp.get('department_id') ?? '';
    const branchId = sp.get('branch_id') ?? '';
    const month = sp.get('month') ?? '';
    const shiftId = sp.get('shift_id') ?? '';
    let items = rosterAssignmentsStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : scope === 'ALL';
      })
      .map((r) => hydrateRosterAssignment(r));
    if (month) items = items.filter((r) => r.work_date.startsWith(month));
    if (departmentId) items = items.filter((r) => r.department_id === departmentId);
    if (branchId) items = items.filter((r) => r.branch_id === branchId);
    if (shiftId) items = items.filter((r) => r.shift_id === shiftId);
    if (search) {
      items = items.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(search) ||
          r.employee_number.toLowerCase().includes(search) ||
          r.shift_code.toLowerCase().includes(search) ||
          r.shift_name.toLowerCase().includes(search)
      );
    }
    items.sort((a, b) => a.work_date.localeCompare(b.work_date) || a.employee_name.localeCompare(b.employee_name));
    return { success: true, data: items as T };
  }

  if (pathname === '/shifts/roster' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope === 'OWN') {
      throw new ApiError(403, 'FORBIDDEN', 'Anda tidak memiliki izin untuk menugaskan roster.');
    }
    const p = (body ?? {}) as {
      employee_id?: string;
      shift_id?: string;
      work_date?: string;
      notes?: string;
      acknowledge_warning?: boolean;
    };
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan.');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Karyawan berada di luar cakupan departemen Anda.');
    }
    const shift = shiftDefinitionsStore.find((s) => s.id === p.shift_id && s.is_active);
    if (!shift) throw new ApiError(404, 'NOT_FOUND', 'Definisi shift aktif tidak ditemukan.');
    const workDate = (p.work_date ?? '').trim();
    if (!workDate) throw new ApiError(400, 'VALIDATION_ERROR', 'Tanggal penugasan wajib diisi.');

    const periodCode = workDate.slice(0, 7);
    if (lockedPeriodsStore.some((lp) => lp.period === periodCode)) {
      throw new ApiError(
        409,
        'PERIOD_LOCKED',
        `Periode ${periodCode} sudah terkunci. Perubahan roster tidak diizinkan untuk periode terkunci (BL-10-04).`
      );
    }

    const warningMsg = evaluateConsecutiveHoursWarning(emp.id, workDate, shift);
    if (warningMsg && !p.acknowledge_warning) {
      throw new ApiError(422, 'CONSECUTIVE_HOURS_WARNING', warningMsg, {
        warning_message: warningMsg,
        max_consecutive_hours: shiftPolicyStore.max_consecutive_hours,
        max_consecutive_days: shiftPolicyStore.max_consecutive_days,
      });
    }

    const existing = rosterAssignmentsStore.find(
      (r) => r.employee_id === emp.id && r.work_date === workDate
    );
    if (existing) {
      existing.shift_id = shift.id;
      existing.notes = p.notes?.trim() || null;
      existing.consecutive_hours_warning = Boolean(warningMsg);
      existing.warning_message = warningMsg;
      existing.updated_at = nowIso();
      pushAudit(authed, 'UPDATE_ROSTER_ASSIGNMENT', 'shifts', 'roster', existing.id, null, {
        employee_id: emp.id,
        work_date: workDate,
        shift_code: shift.code,
        consecutive_hours_warning: existing.consecutive_hours_warning,
      });
      return { success: true, data: hydrateRosterAssignment(existing) as T };
    }

    const created: MockRosterRecord = {
      id: crypto.randomUUID(),
      employee_id: emp.id,
      work_date: workDate,
      shift_id: shift.id,
      consecutive_hours_warning: Boolean(warningMsg),
      warning_message: warningMsg,
      notes: p.notes?.trim() || null,
      updated_at: nowIso(),
    };
    rosterAssignmentsStore.unshift(created);
    pushAudit(authed, 'ASSIGN_ROSTER', 'shifts', 'roster', created.id, null, {
      employee_id: emp.id,
      work_date: workDate,
      shift_code: shift.code,
      consecutive_hours_warning: created.consecutive_hours_warning,
    });
    return { success: true, data: hydrateRosterAssignment(created) as T };
  }

  const rosterDelMatch = pathname.match(/^\/shifts\/roster\/([^/]+)$/);
  if (rosterDelMatch && m === 'DELETE') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope === 'OWN') throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin menghapus roster.');
    const idx = rosterAssignmentsStore.findIndex((r) => r.id === rosterDelMatch[1]);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Penugasan roster tidak ditemukan.');
    const rec = rosterAssignmentsStore[idx]!;
    if (lockedPeriodsStore.some((lp) => lp.period === rec.work_date.slice(0, 7))) {
      throw new ApiError(409, 'PERIOD_LOCKED', 'Penugasan pada periode terkunci tidak dapat dihapus.');
    }
    rosterAssignmentsStore.splice(idx, 1);
    pushAudit(authed, 'DELETE_ROSTER', 'shifts', 'roster', rec.id, null, { work_date: rec.work_date });
    return { success: true, data: { id: rec.id } as T };
  }

  if (pathname === '/shifts/swaps' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    const statusFilter = sp.get('status') ?? '';
    let items = shiftSwapRequestsStore
      .filter((sw) => {
        if (scope === 'ALL') return true;
        const reqEmp = employeesStore.find((e) => e.id === sw.requester_employee_id);
        const tgtEmp = employeesStore.find((e) => e.id === sw.target_employee_id);
        if (scope === 'OWN') {
          return (
            sw.requester_employee_id === authed.employee_id ||
            sw.target_employee_id === authed.employee_id
          );
        }
        return (
          (reqEmp ? isEmployeeInScope(reqEmp, authed, scope) : false) ||
          (tgtEmp ? isEmployeeInScope(tgtEmp, authed, scope) : false)
        );
      })
      .map((sw) => hydrateShiftSwap(sw));
    if (statusFilter) items = items.filter((sw) => sw.status === statusFilter);
    return { success: true, data: items as T };
  }

  if (pathname === '/shifts/swaps' && m === 'POST') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.create');
    const p = (body ?? {}) as {
      requester_roster_id?: string;
      target_roster_id?: string;
      reason?: string;
    };
    const reqRoster = rosterAssignmentsStore.find((r) => r.id === p.requester_roster_id);
    const tgtRoster = rosterAssignmentsStore.find((r) => r.id === p.target_roster_id);
    if (!reqRoster || !tgtRoster) {
      throw new ApiError(404, 'NOT_FOUND', 'Jadwal roster asal atau tujuan tidak ditemukan.');
    }
    if (reqRoster.employee_id === tgtRoster.employee_id) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Tukar shift harus dilakukan dengan rekan kerja yang berbeda.');
    }
    if (
      lockedPeriodsStore.some(
        (lp) => lp.period === reqRoster.work_date.slice(0, 7) || lp.period === tgtRoster.work_date.slice(0, 7)
      )
    ) {
      throw new ApiError(409, 'PERIOD_LOCKED', 'Tidak dapat mengajukan tukar shift pada periode yang sudah terkunci.');
    }
    const reason = (p.reason ?? '').trim();
    if (!reason) throw new ApiError(400, 'VALIDATION_ERROR', 'Alasan tukar shift wajib diisi.');
    const created: MockShiftSwapRecord = {
      id: crypto.randomUUID(),
      requester_employee_id: reqRoster.employee_id,
      requester_roster_id: reqRoster.id,
      target_employee_id: tgtRoster.employee_id,
      target_roster_id: tgtRoster.id,
      reason,
      status: 'PENDING',
      reviewed_by_name: null,
      reviewed_at: null,
      review_notes: null,
      created_at: nowIso(),
    };
    shiftSwapRequestsStore.unshift(created);
    pushAudit(authed, 'CREATE_SHIFT_SWAP', 'shifts', 'shift_swap', created.id, null, {
      requester_roster_id: reqRoster.id,
      target_roster_id: tgtRoster.id,
    });
    return { success: true, data: hydrateShiftSwap(created) as T };
  }

  const swapDecisionMatch = pathname.match(/^\/shifts\/swaps\/([^/]+)\/decision$/);
  if (swapDecisionMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope === 'OWN') {
      throw new ApiError(
        403,
        'FORBIDDEN',
        'Persetujuan tukar shift memerlukan peran Manager/HR (BL-10-02).'
      );
    }
    const swap = shiftSwapRequestsStore.find((s) => s.id === swapDecisionMatch[1]);
    if (!swap) throw new ApiError(404, 'NOT_FOUND', 'Permintaan tukar shift tidak ditemukan.');
    if (swap.status !== 'PENDING') {
      throw new ApiError(409, 'ALREADY_PROCESSED', 'Permintaan tukar shift sudah diproses sebelumnya.');
    }
    const p = (body ?? {}) as { decision?: 'APPROVED' | 'REJECTED'; review_notes?: string };
    if (p.decision !== 'APPROVED' && p.decision !== 'REJECTED') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Keputusan harus APPROVED atau REJECTED.');
    }
    swap.status = p.decision;
    swap.reviewed_by_name = authed.full_name;
    swap.reviewed_at = nowIso();
    swap.review_notes = p.review_notes?.trim() || null;

    // BL-10-02: Roster berubah secara otomatis setelah disetujui MGR
    if (p.decision === 'APPROVED') {
      const reqRoster = rosterAssignmentsStore.find((r) => r.id === swap.requester_roster_id);
      const tgtRoster = rosterAssignmentsStore.find((r) => r.id === swap.target_roster_id);
      if (reqRoster && tgtRoster) {
        const tempShiftId = reqRoster.shift_id;
        reqRoster.shift_id = tgtRoster.shift_id;
        tgtRoster.shift_id = tempShiftId;
        reqRoster.notes = `Tukar shift disetujui (${authed.full_name})`;
        tgtRoster.notes = `Tukar shift disetujui (${authed.full_name})`;
        reqRoster.updated_at = nowIso();
        tgtRoster.updated_at = nowIso();
      }
    }
    pushAudit(authed, `SHIFT_SWAP_${p.decision}`, 'shifts', 'shift_swap', swap.id, null, {
      decision: p.decision,
      review_notes: swap.review_notes,
    });
    return { success: true, data: hydrateShiftSwap(swap) as T };
  }

  if (pathname === '/shifts/holidays' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    const year = sp.get('year') ?? '';
    const type = sp.get('type') ?? '';
    let items = holidaysStore.map((h) => hydrateHoliday(h));
    if (year) items = items.filter((h) => h.date.startsWith(year));
    if (type) items = items.filter((h) => h.type === type);
    items.sort((a, b) => a.date.localeCompare(b.date));
    return { success: true, data: items as T };
  }

  if (pathname === '/shifts/holidays' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat menambah hari libur.');
    }
    const p = (body ?? {}) as Partial<HolidayItem>;
    const date = (p.date ?? '').trim();
    const name = (p.name ?? '').trim();
    if (!date || !name) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Tanggal dan nama hari libur wajib diisi.');
    }
    const periodCode = date.slice(0, 7);
    if (lockedPeriodsStore.some((lp) => lp.period === periodCode)) {
      throw new ApiError(
        409,
        'LOCKED_PERIOD_PROTECTED',
        `Periode ${periodCode} sudah terkunci. Perubahan kalender tidak dapat mengubah hasil periode terkunci (BL-10-04).`
      );
    }
    if (holidaysStore.some((h) => h.date === date)) {
      throw new ApiError(409, 'DUPLICATE_HOLIDAY_DATE', `Tanggal ${date} sudah terdaftar sebagai hari libur.`);
    }
    const created: MockHolidayRecord = {
      id: crypto.randomUUID(),
      date,
      name,
      type: (p.type as HolidayType) || 'COMPANY',
      applies_to_leave: p.applies_to_leave ?? true,
      applies_to_overtime: p.applies_to_overtime ?? true,
      applies_to_workday: p.applies_to_workday ?? true,
      description: p.description?.trim() || null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    holidaysStore.push(created);
    pushAudit(authed, 'CREATE_HOLIDAY', 'shifts', 'holiday', created.id, null, {
      date: created.date,
      name: created.name,
      type: created.type,
    });
    return { success: true, data: hydrateHoliday(created) as T };
  }

  const holidayMatch = pathname.match(/^\/shifts\/holidays\/([^/]+)$/);
  if (holidayMatch && m === 'DELETE') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat menghapus hari libur.');
    }
    const idx = holidaysStore.findIndex((h) => h.id === holidayMatch[1]);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Hari libur tidak ditemukan.');
    const target = holidaysStore[idx]!;
    const periodCode = target.date.slice(0, 7);
    if (lockedPeriodsStore.some((lp) => lp.period === periodCode)) {
      throw new ApiError(
        409,
        'LOCKED_PERIOD_PROTECTED',
        `Periode ${periodCode} sudah terkunci. Hari libur pada periode terkunci tidak dapat dihapus agar hasil periode terkunci tetap utuh (BL-10-04).`
      );
    }
    holidaysStore.splice(idx, 1);
    pushAudit(authed, 'DELETE_HOLIDAY', 'shifts', 'holiday', target.id, null, {
      date: target.date,
      name: target.name,
    });
    return { success: true, data: { id: target.id } as T };
  }

  if (pathname === '/shifts/workday-rules' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    return { success: true, data: { ...workdayRuleStore } as T };
  }

  if (pathname === '/shifts/workday-rules' && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Admin yang dapat mengubah aturan hari kerja.');
    }
    const p = (body ?? {}) as Partial<WorkdayRuleConfig>;
    if (p.pattern) workdayRuleStore.pattern = p.pattern as WorkdayPattern;
    if (Array.isArray(p.working_days) && p.working_days.length > 0) {
      workdayRuleStore.working_days = p.working_days;
    }
    if (p.standard_hours_per_day !== undefined) {
      workdayRuleStore.standard_hours_per_day = Number(p.standard_hours_per_day);
    }
    if (p.holiday_overtime_multiplier !== undefined) {
      workdayRuleStore.holiday_overtime_multiplier = Number(p.holiday_overtime_multiplier);
    }
    if (p.exclude_holidays_from_leave !== undefined) {
      workdayRuleStore.exclude_holidays_from_leave = Boolean(p.exclude_holidays_from_leave);
    }
    workdayRuleStore.updated_by = authed.full_name;
    workdayRuleStore.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_WORKDAY_RULES', 'shifts', 'workday_rules', 'default', null, {
      ...workdayRuleStore,
    });
    return { success: true, data: { ...workdayRuleStore } as T };
  }

  if (pathname === '/shifts/locked-periods' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    return { success: true, data: [...lockedPeriodsStore] as T };
  }

  // ---- HR-09 ATTENDANCE EXTENDED ROUTES ----
  // TODO: hapus fallback setelah HRS-105 selesai
  if (pathname === '/attendance/today' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    const today = todayIso();
    const empId = authed.employee_id ?? EMP_IDS.BUDI;
    const rec = attendanceStore.find((r) => r.employee_id === empId && r.attendance_date === today);
    const pendingCorrection =
      attendanceCorrectionsStore.find(
        (c) => c.employee_id === empId && c.attendance_date === today && c.status === 'PENDING'
      ) ?? null;
    const isLocked = lockedPeriodsStore.some((lp) => lp.period === today.slice(0, 7));
    const recentPunches = attendancePunchLogStore
      .filter((log) => log.employee_id === empId && log.date === today)
      .slice(0, 6)
      .map((log) => ({
        id: log.id,
        type: log.type,
        punched_at: log.punched_at,
        source: log.source,
        geofence_status: log.geofence_status,
        distance_m: log.distance_m,
        status: log.status,
        message: log.message,
      }));

    const ctx: AttendanceTodayContext = {
      date: today,
      active_shift: {
        shift_code: 'REG-0917',
        shift_name: 'Regular Office',
        start_time: '09:00',
        end_time: '17:00',
        grace_period_minutes: attendancePolicyStore.default_grace_period_minutes,
      },
      policy: { ...attendancePolicyStore },
      record: rec ? hydrateAttendanceRecord(rec) : null,
      pending_correction: pendingCorrection,
      is_period_locked: isLocked,
      recent_punches: recentPunches,
    };
    return { success: true, data: ctx as T };
  }

  if (pathname === '/attendance/policy' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    return { success: true, data: { ...attendancePolicyStore } as T };
  }

  if (pathname === '/attendance/policy' && m === 'PUT') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR Admin (ALL scope) yang dapat mengubah kebijakan kehadiran.');
    }
    const p = (body ?? {}) as Partial<AttendancePolicyConfig>;
    if (p.duplicate_window_minutes !== undefined) {
      attendancePolicyStore.duplicate_window_minutes = Math.max(1, Number(p.duplicate_window_minutes));
    }
    if (p.default_grace_period_minutes !== undefined) {
      attendancePolicyStore.default_grace_period_minutes = Math.max(0, Number(p.default_grace_period_minutes));
    }
    if (p.geofence_enabled !== undefined) {
      attendancePolicyStore.geofence_enabled = Boolean(p.geofence_enabled);
    }
    if (p.geofence_radius_meters !== undefined) {
      attendancePolicyStore.geofence_radius_meters = Math.max(20, Number(p.geofence_radius_meters));
    }
    if (p.geofence_enforcement) {
      attendancePolicyStore.geofence_enforcement = p.geofence_enforcement as GeofenceEnforcementMode;
    }
    if (p.require_photo_for_wfh_field !== undefined) {
      attendancePolicyStore.require_photo_for_wfh_field = Boolean(p.require_photo_for_wfh_field);
    }
    if (p.cutoff_day_of_month !== undefined) {
      attendancePolicyStore.cutoff_day_of_month = Math.min(28, Math.max(1, Number(p.cutoff_day_of_month)));
    }
    attendancePolicyStore.updated_by = authed.full_name;
    attendancePolicyStore.updated_at = nowIso();
    pushAudit(authed, 'UPDATE_ATTENDANCE_POLICY', 'attendance', 'policy', 'default', null, {
      ...attendancePolicyStore,
    });
    return { success: true, data: { ...attendancePolicyStore } as T };
  }

  if (pathname === '/attendance/my-recap' && m === 'GET') {
    const authed = requireAuth();
    requirePermission(authed, 'attendance.read');
    const month = (sp.get('month') ?? '').trim() || todayIso().slice(0, 7);
    const empId = authed.employee_id ?? EMP_IDS.BUDI;
    const records = attendanceStore
      .filter((r) => r.employee_id === empId && r.attendance_date.startsWith(month))
      .map(hydrateAttendanceRecord)
      .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));
    return { success: true, data: records as T };
  }

  if (pathname === '/attendance/team-recap' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope === 'OWN') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses Rekap Kehadiran Tim hanya untuk Manager atau HR Admin.');
    }
    const month = (sp.get('month') ?? '').trim() || todayIso().slice(0, 7);
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const scopedEmployees = employeesStore.filter((e) => isEmployeeInScope(e, authed, scope));
    let rows = buildAttendanceRecapRows(scopedEmployees, month);
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    return { success: true, data: rows as T };
  }

  if (pathname === '/attendance/company-recap' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses Rekap Kehadiran Perusahaan hanya untuk HR Admin (ALL scope).');
    }
    const month = (sp.get('month') ?? '').trim() || todayIso().slice(0, 7);
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const deptFilter = (sp.get('department_id') ?? '').trim();
    const branchFilter = (sp.get('branch_id') ?? '').trim();
    let targetEmployees = [...employeesStore];
    if (deptFilter) targetEmployees = targetEmployees.filter((e) => e.department_id === deptFilter);
    if (branchFilter) targetEmployees = targetEmployees.filter((e) => e.branch_id === branchFilter);
    let rows = buildAttendanceRecapRows(targetEmployees, month);
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) ||
          r.employee_number.toLowerCase().includes(q) ||
          r.department_name.toLowerCase().includes(q)
      );
    }
    return { success: true, data: rows as T };
  }

  if (pathname === '/attendance/corrections' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    const statusFilter = (sp.get('status') ?? '').trim();
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let rows = attendanceCorrectionsStore.filter((c) => {
      const emp = employeesStore.find((e) => e.id === c.employee_id);
      return emp ? isEmployeeInScope(emp, authed, scope) : false;
    });
    if (statusFilter) rows = rows.filter((c) => c.status === statusFilter);
    if (q) {
      rows = rows.filter(
        (c) =>
          c.employee_name.toLowerCase().includes(q) ||
          c.employee_number.toLowerCase().includes(q) ||
          c.reason.toLowerCase().includes(q)
      );
    }
    return { success: true, data: rows as T };
  }

  if (pathname === '/attendance/corrections' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.create');
    const p = (body ?? {}) as {
      employee_id?: string;
      attendance_date: string;
      requested_clock_in?: string | null;
      requested_clock_out?: string | null;
      work_mode?: WorkMode;
      reason: string;
      attachment_name?: string | null;
    };
    const targetEmpId = p.employee_id || authed.employee_id;
    if (!targetEmpId) {
      throw new ApiError(400, 'BAD_REQUEST', 'Akun tidak terhubung ke profil karyawan.');
    }
    const emp = employeesStore.find((e) => e.id === targetEmpId);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Karyawan tidak ditemukan.');
    if (!isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin mengajukan koreksi untuk karyawan ini.');
    }
    if (!p.attendance_date || !p.reason?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Tanggal kehadiran dan alasan koreksi wajib diisi.');
    }

    const existingRec = attendanceStore.find(
      (r) => r.employee_id === targetEmpId && r.attendance_date === p.attendance_date
    );
    const periodCode = p.attendance_date.slice(0, 7);
    const isLocked = lockedPeriodsStore.some((lp) => lp.period === periodCode);
    const dept = departmentsStore.find((d) => d.id === emp.department_id);

    // BL-09-04: preserve original clock_in/clock_out; BL-09-05: locked period -> next period adjustment (BRL-03)
    const created: AttendanceCorrectionItem = {
      id: makeUuid('97200000'),
      employee_id: targetEmpId,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_id: emp.department_id,
      department_name: dept?.department_name ?? '-',
      attendance_date: p.attendance_date,
      original_clock_in: existingRec?.clock_in ?? null,
      original_clock_out: existingRec?.clock_out ?? null,
      requested_clock_in: p.requested_clock_in || null,
      requested_clock_out: p.requested_clock_out || null,
      effective_clock_in: existingRec?.clock_in ?? null,
      effective_clock_out: existingRec?.clock_out ?? null,
      work_mode: p.work_mode ?? existingRec?.work_mode ?? 'WFO',
      reason: p.reason.trim(),
      attachment_name: p.attachment_name?.trim() || null,
      status: 'PENDING',
      is_locked_period_adjustment: isLocked,
      adjustment_target_period: isLocked ? nextMonthCode(periodCode) : null,
      reviewed_by_name: null,
      reviewed_at: null,
      review_notes: null,
      created_at: nowIso(),
    };
    attendanceCorrectionsStore.unshift(created);
    pushAudit(authed, 'CREATE_ATTENDANCE_CORRECTION', 'attendance', 'correction', created.id, null, {
      attendance_date: created.attendance_date,
      is_locked_period_adjustment: isLocked,
      adjustment_target_period: created.adjustment_target_period,
    });
    return { success: true, data: created as T };
  }

  const correctionDecisionMatch = pathname.match(/^\/attendance\/corrections\/([^/]+)\/decision$/);
  if (correctionDecisionMatch && m === 'PATCH') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope === 'OWN') {
      throw new ApiError(403, 'FORBIDDEN', 'Karyawan tidak dapat menyetujui koreksi kehadiran sendiri.');
    }
    const item = attendanceCorrectionsStore.find((c) => c.id === correctionDecisionMatch[1]);
    if (!item) throw new ApiError(404, 'NOT_FOUND', 'Pengajuan koreksi tidak ditemukan.');
    const emp = employeesStore.find((e) => e.id === item.employee_id);
    if (!emp || !isEmployeeInScope(emp, authed, scope)) {
      throw new ApiError(403, 'FORBIDDEN', 'Tidak memiliki izin memproses koreksi untuk karyawan ini.');
    }
    const p = (body ?? {}) as { decision: 'APPROVED' | 'REJECTED'; review_notes?: string };
    item.status = p.decision as AttendanceCorrectionStatus;
    item.reviewed_by_name = authed.full_name;
    item.reviewed_at = nowIso();
    item.review_notes = p.review_notes?.trim() || null;

    if (p.decision === 'APPROVED') {
      item.effective_clock_in = item.requested_clock_in;
      item.effective_clock_out = item.requested_clock_out;
      // Only mutate the attendance record directly if period is NOT locked (BL-09-04 & BL-09-05)
      if (!item.is_locked_period_adjustment) {
        const existingRec = attendanceStore.find(
          (r) => r.employee_id === item.employee_id && r.attendance_date === item.attendance_date
        );
        const lateMins = calcLateMinutes(
          item.requested_clock_in,
          '09:00',
          attendancePolicyStore.default_grace_period_minutes
        );
        const nextStatus: AttendanceStatus = lateMins > 0 ? 'LATE' : 'PRESENT';
        if (existingRec) {
          existingRec.original_clock_in = existingRec.original_clock_in ?? existingRec.clock_in;
          existingRec.original_clock_out = existingRec.original_clock_out ?? existingRec.clock_out;
          existingRec.clock_in = item.requested_clock_in;
          existingRec.clock_out = item.requested_clock_out;
          existingRec.work_mode = item.work_mode;
          existingRec.status = nextStatus;
          existingRec.updated_by = authed.id;
          existingRec.updated_at = nowIso();
        } else {
          attendanceStore.unshift({
            id: makeUuid('97000000'),
            employee_id: item.employee_id,
            attendance_date: item.attendance_date,
            clock_in: item.requested_clock_in,
            clock_out: item.requested_clock_out,
            original_clock_in: item.original_clock_in,
            original_clock_out: item.original_clock_out,
            status: nextStatus,
            work_mode: item.work_mode,
            source: 'MANUAL',
            notes: `Disetujui melalui koreksi kehadiran: ${item.reason}`,
            updated_by: authed.id,
            created_at: nowIso(),
            updated_at: nowIso(),
          });
        }
      }
    }
    pushAudit(authed, 'DECIDE_ATTENDANCE_CORRECTION', 'attendance', 'correction', item.id, null, {
      decision: p.decision,
      is_locked_period_adjustment: item.is_locked_period_adjustment,
    });
    return { success: true, data: item as T };
  }

  if (pathname === '/attendance/biometric/devices' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses perangkat biometrik hanya untuk HR/IT Admin (ALL scope).');
    }
    return {
      success: true,
      data: biometricDevicesStore.map((d) => ({
        ...d,
        mapped_employee_count: biometricMappingsStore.filter((mItem) => mItem.device_id === d.id).length,
      })) as T,
    };
  }

  if (pathname === '/attendance/biometric/devices' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/IT Admin yang dapat mendaftarkan perangkat biometrik.');
    }
    const p = (body ?? {}) as {
      device_code: string;
      device_name: string;
      branch_id: string;
      adapter_type: BiometricAdapterType;
      endpoint_address: string;
    };
    if (!p.device_code?.trim() || !p.device_name?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Kode dan nama perangkat wajib diisi.');
    }
    const branch = branchesStore.find((b) => b.id === p.branch_id);
    const created: BiometricDeviceItem = {
      id: makeUuid('97300000'),
      device_code: p.device_code.trim().toUpperCase(),
      device_name: p.device_name.trim(),
      branch_id: p.branch_id,
      branch_name: branch?.branch_name ?? 'Head Office',
      adapter_type: p.adapter_type || 'ZKTECO',
      endpoint_address: p.endpoint_address?.trim() || '192.168.1.50:4370',
      is_active: true,
      last_synced_at: null,
      mapped_employee_count: 0,
    };
    biometricDevicesStore.unshift(created);
    return { success: true, data: created as T };
  }

  const bioSyncMatch = pathname.match(/^\/attendance\/biometric\/devices\/([^/]+)\/sync$/);
  if (bioSyncMatch && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/IT Admin yang dapat menyinkronkan perangkat biometrik.');
    }
    const dev = biometricDevicesStore.find((d) => d.id === bioSyncMatch[1]);
    if (!dev) throw new ApiError(404, 'NOT_FOUND', 'Perangkat biometrik tidak ditemukan.');
    dev.last_synced_at = nowIso();
    biometricSyncLogsStore.unshift({
      id: makeUuid('97500000'),
      device_code: dev.device_code,
      device_user_id: 'BIO-1001',
      employee_name: 'Budi Santoso',
      punched_at: nowIso(),
      punch_type: 'IN',
      result: 'REJECTED_DUPLICATE',
      message: `Catatan identik dalam jendela ${attendancePolicyStore.duplicate_window_minutes} menit ditolak (BL-09-01).`,
    });
    return {
      success: true,
      data: {
        device: dev,
        imported_count: 1,
        duplicate_rejected_count: 1,
      } as T,
    };
  }

  if (pathname === '/attendance/biometric/mappings' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses pemetaan biometrik hanya untuk HR/IT Admin (ALL scope).');
    }
    return { success: true, data: [...biometricMappingsStore] as T };
  }

  if (pathname === '/attendance/biometric/mappings' && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/IT Admin yang dapat memetakan perangkat biometrik.');
    }
    const p = (body ?? {}) as { device_id: string; device_user_id: string; employee_id: string };
    const dev = biometricDevicesStore.find((d) => d.id === p.device_id);
    const emp = employeesStore.find((e) => e.id === p.employee_id);
    if (!dev || !emp) throw new ApiError(404, 'NOT_FOUND', 'Perangkat atau karyawan tidak ditemukan.');
    const dup = biometricMappingsStore.find(
      (item) => item.device_id === p.device_id && item.device_user_id === p.device_user_id.trim()
    );
    if (dup) {
      throw new ApiError(409, 'DUPLICATE_MAPPING', 'PIN/ID perangkat tersebut sudah dipetakan ke karyawan lain.');
    }
    const dept = departmentsStore.find((d) => d.id === emp.department_id);
    const created: BiometricMappingItem = {
      id: makeUuid('97400000'),
      device_id: dev.id,
      device_code: dev.device_code,
      device_name: dev.device_name,
      device_user_id: p.device_user_id.trim(),
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_name: dept?.department_name ?? '-',
      created_at: nowIso(),
    };
    biometricMappingsStore.unshift(created);
    return { success: true, data: created as T };
  }

  const bioMapDeleteMatch = pathname.match(/^\/attendance\/biometric\/mappings\/([^/]+)$/);
  if (bioMapDeleteMatch && m === 'DELETE') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/IT Admin yang dapat menghapus pemetaan biometrik.');
    }
    const idx = biometricMappingsStore.findIndex((item) => item.id === bioMapDeleteMatch[1]);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Pemetaan tidak ditemukan.');
    biometricMappingsStore.splice(idx, 1);
    return { success: true, data: { deleted: true } as T };
  }

  if (pathname === '/attendance/biometric/logs' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses log biometrik hanya untuk HR/IT Admin (ALL scope).');
    }
    return { success: true, data: [...biometricSyncLogsStore] as T };
  }

  if (pathname === '/attendance/periods' && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses Penguncian Periode hanya untuk HR/Payroll Admin (ALL scope).');
    }
    const hydratedPeriods = attendancePeriodsStore.map((per) => {
      const pendingCount = attendanceCorrectionsStore.filter(
        (c) => c.attendance_date.startsWith(per.period) && c.status === 'PENDING'
      ).length;
      return {
        ...per,
        employee_count: employeesStore.length,
        pending_correction_count: pendingCount,
      };
    });
    return { success: true, data: hydratedPeriods as T };
  }

  const lockPeriodMatch = pathname.match(/^\/attendance\/periods\/([^/]+)\/lock$/);
  if (lockPeriodMatch && m === 'POST') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.update');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Hanya HR/Payroll Admin yang dapat mengunci periode kehadiran.');
    }
    const periodCode = lockPeriodMatch[1] ?? '';
    const target = attendancePeriodsStore.find((p) => p.period === periodCode);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Periode kehadiran tidak ditemukan.');
    if (target.status === 'LOCKED') {
      throw new ApiError(409, 'ALREADY_LOCKED', `Periode ${periodCode} sudah terkunci.`);
    }
    target.status = 'LOCKED';
    target.locked_at = nowIso();
    target.locked_by = authed.full_name;
    target.payroll_dispatched_at = nowIso();
    target.payroll_batch_ref = `INT04-${periodCode.replace('-', '')}-${String(Date.now()).slice(-4)}`;

    if (!lockedPeriodsStore.some((lp) => lp.period === periodCode)) {
      lockedPeriodsStore.unshift({
        period: periodCode,
        label: target.label,
        locked_at: target.locked_at,
        locked_by: authed.full_name,
        snapshot_holiday_count: 1,
        snapshot_workdays: 22,
      });
    }
    pushAudit(authed, 'LOCK_ATTENDANCE_PERIOD', 'attendance', 'period', periodCode, null, {
      payroll_batch_ref: target.payroll_batch_ref,
      employee_count: employeesStore.length,
    });
    return { success: true, data: { ...target } as T };
  }

  const payrollSnapshotMatch = pathname.match(/^\/attendance\/periods\/([^/]+)\/payroll-snapshot$/);
  if (payrollSnapshotMatch && m === 'GET') {
    const authed = requireAuth();
    const scope = requirePermission(authed, 'attendance.read');
    if (scope !== 'ALL') {
      throw new ApiError(403, 'FORBIDDEN', 'Akses snapshot payroll INT-04 hanya untuk HR/Payroll Admin.');
    }
    const periodCode = payrollSnapshotMatch[1] ?? '';
    const recap = buildAttendanceRecapRows(employeesStore, periodCode);
    const snapshot: PayrollAttendanceSnapshotItem[] = recap.map((row) => ({
      employee_id: row.employee_id,
      employee_number: row.employee_number,
      employee_name: row.employee_name,
      department_name: row.department_name,
      present_days: row.present_days,
      late_days: row.late_days,
      late_minutes: row.total_late_minutes,
      early_leave_days: row.early_leave_days,
      absent_days: row.absent_days,
      leave_days: row.leave_days,
      total_work_hours: row.total_work_hours,
      prior_period_adjustments: attendanceCorrectionsStore.filter(
        (c) =>
          c.employee_id === row.employee_id &&
          c.is_locked_period_adjustment &&
          c.adjustment_target_period === periodCode &&
          c.status === 'APPROVED'
      ).length,
    }));
    return { success: true, data: snapshot as T };
  }

  throw new ApiError(404, 'NOT_FOUND', `Mock route not implemented: ${m} ${pathname}`);
}

// =========================================================================
// In-memory stores & helpers for HR-09 Attendance fallback
// TODO: hapus fallback setelah HRS-105 selesai
// =========================================================================
function timeHmToMinutes(hm: string | null): number | null {
  if (!hm) return null;
  const [h, m] = hm.split(':').map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function calcLateMinutes(clockIn: string | null, shiftStart: string, graceMinutes: number): number {
  const inMin = timeHmToMinutes(clockIn);
  const startMin = timeHmToMinutes(shiftStart);
  if (inMin === null || startMin === null) return 0;
  const diff = inMin - (startMin + graceMinutes);
  return diff > 0 ? diff : 0;
}

function calcEarlyLeaveMinutes(clockOut: string | null, shiftEnd: string): number {
  const outMin = timeHmToMinutes(clockOut);
  const endMin = timeHmToMinutes(shiftEnd);
  if (outMin === null || endMin === null) return 0;
  const diff = endMin - outMin;
  return diff > 0 ? diff : 0;
}

function nextMonthCode(period: string): string {
  const [y, m] = period.split('-').map(Number);
  if (!y || !m) return period;
  const nextM = m === 12 ? 1 : m + 1;
  const nextY = m === 12 ? y + 1 : y;
  return `${nextY}-${String(nextM).padStart(2, '0')}`;
}

const attendancePolicyStore: AttendancePolicyConfig = {
  duplicate_window_minutes: 5,
  default_grace_period_minutes: 10,
  geofence_enabled: true,
  geofence_radius_meters: 150,
  geofence_enforcement: 'REJECT',
  require_photo_for_wfh_field: false,
  cutoff_day_of_month: 25,
  updated_by: 'System Super Admin',
  updated_at: '2026-12-01T08:00:00Z',
};

interface MockPunchLogEntry {
  id: string;
  employee_id: string;
  date: string;
  type: 'CLOCK_IN' | 'CLOCK_OUT';
  punched_at: string;
  timestamp_ms: number;
  source: AttendanceSource;
  geofence_status: GeofenceStatus;
  distance_m: number | null;
  status: 'ACCEPTED' | 'REJECTED_DUPLICATE' | 'REJECTED_GEOFENCE';
  message: string;
}

const attendancePunchLogStore: MockPunchLogEntry[] = [
  {
    id: '97100000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.BUDI,
    date: todayIso(),
    type: 'CLOCK_IN',
    punched_at: `${todayIso()}T08:42:00Z`,
    timestamp_ms: Date.now() - 3600_000,
    source: 'WEB_PWA',
    geofence_status: 'IN_RADIUS',
    distance_m: 32,
    status: 'ACCEPTED',
    message: 'Clock in berhasil dicatat dalam radius geofence HQ Jakarta.',
  },
];

const attendanceCorrectionsStore: AttendanceCorrectionItem[] = [
  {
    id: '97200000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.BUDI,
    employee_number: 'EMP-2024-0001',
    employee_name: 'Budi Santoso',
    department_id: DEPT_IDS.ENG,
    department_name: 'Engineering',
    attendance_date: offsetDateIso(1),
    original_clock_in: '08:55',
    original_clock_out: null,
    requested_clock_in: '08:55',
    requested_clock_out: '17:30',
    effective_clock_in: '08:55',
    effective_clock_out: null,
    work_mode: 'WFO',
    reason: 'Lupa clock out setelah deployment produksi.',
    attachment_name: 'bukti-deploy.png',
    status: 'PENDING',
    is_locked_period_adjustment: false,
    adjustment_target_period: null,
    reviewed_by_name: null,
    reviewed_at: null,
    review_notes: null,
    created_at: nowIso(),
  },
  {
    id: '97200000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.SITI,
    employee_number: 'EMP-2024-0002',
    employee_name: 'Siti Rahayu',
    department_id: DEPT_IDS.HR,
    department_name: 'Human Resources',
    attendance_date: '2026-11-18',
    original_clock_in: '09:30',
    original_clock_out: '17:15',
    requested_clock_in: '08:50',
    requested_clock_out: '17:15',
    effective_clock_in: '08:50',
    effective_clock_out: '17:15',
    work_mode: 'FIELD',
    reason: 'Kunjungan klien pagi — penyesuaian periode November yang sudah terkunci (BRL-03).',
    attachment_name: 'surat-tugas-nov.pdf',
    status: 'APPROVED',
    is_locked_period_adjustment: true,
    adjustment_target_period: '2026-12',
    reviewed_by_name: 'System Super Admin',
    reviewed_at: '2026-12-02T09:15:00Z',
    review_notes: 'Disetujui sebagai penyesuaian periode 2026-12.',
    created_at: '2026-12-01T10:00:00Z',
  },
];

const biometricDevicesStore: BiometricDeviceItem[] = [
  {
    id: '97300000-0000-4000-8000-000000000001',
    device_code: 'BIO-JKT-01',
    device_name: 'ZKTeco Lobby Utama HQ Jakarta',
    branch_id: BRANCH_IDS.JKT,
    branch_name: 'Jakarta Head Office',
    adapter_type: 'ZKTECO',
    endpoint_address: '10.10.1.21:4370',
    is_active: true,
    last_synced_at: '2026-12-23T08:45:00Z',
    mapped_employee_count: 2,
  },
  {
    id: '97300000-0000-4000-8000-000000000002',
    device_code: 'BIO-SBY-01',
    device_name: 'Fingerspot Cabang Surabaya',
    branch_id: BRANCH_IDS.SBY,
    branch_name: 'Surabaya Branch',
    adapter_type: 'FINGERSPOT',
    endpoint_address: 'https://bio-sby.internal/webhook',
    is_active: true,
    last_synced_at: '2026-12-23T08:30:00Z',
    mapped_employee_count: 1,
  },
];

const biometricMappingsStore: BiometricMappingItem[] = [
  {
    id: '97400000-0000-4000-8000-000000000001',
    device_id: '97300000-0000-4000-8000-000000000001',
    device_code: 'BIO-JKT-01',
    device_name: 'ZKTeco Lobby Utama HQ Jakarta',
    device_user_id: 'BIO-1001',
    employee_id: EMP_IDS.BUDI,
    employee_number: 'EMP-2024-0001',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    created_at: '2026-10-01T08:00:00Z',
  },
  {
    id: '97400000-0000-4000-8000-000000000002',
    device_id: '97300000-0000-4000-8000-000000000001',
    device_code: 'BIO-JKT-01',
    device_name: 'ZKTeco Lobby Utama HQ Jakarta',
    device_user_id: 'BIO-1002',
    employee_id: EMP_IDS.SITI,
    employee_number: 'EMP-2024-0002',
    employee_name: 'Siti Rahayu',
    department_name: 'Human Resources',
    created_at: '2026-10-01T08:05:00Z',
  },
];

const biometricSyncLogsStore: BiometricSyncLogItem[] = [
  {
    id: '97500000-0000-4000-8000-000000000001',
    device_code: 'BIO-JKT-01',
    device_user_id: 'BIO-1001',
    employee_name: 'Budi Santoso',
    punched_at: '2026-12-23T08:42:00Z',
    punch_type: 'IN',
    result: 'ACCEPTED',
    message: 'Sinkronisasi berhasil ke catatan kehadiran.',
  },
  {
    id: '97500000-0000-4000-8000-000000000002',
    device_code: 'BIO-JKT-01',
    device_user_id: 'BIO-1001',
    employee_name: 'Budi Santoso',
    punched_at: '2026-12-23T08:43:15Z',
    punch_type: 'IN',
    result: 'REJECTED_DUPLICATE',
    message: 'Catatan ganda dalam jendela 5 menit ditolak otomatis (BL-09-01).',
  },
];

const attendancePeriodsStore: AttendancePeriodItem[] = [
  {
    period: todayIso().slice(0, 7),
    label: 'Desember 2026',
    cutoff_date: `${todayIso().slice(0, 7)}-25`,
    status: 'OPEN',
    employee_count: 10,
    pending_correction_count: 1,
    locked_at: null,
    locked_by: null,
    payroll_dispatched_at: null,
    payroll_batch_ref: null,
  },
  {
    period: '2026-11',
    label: 'November 2026',
    cutoff_date: '2026-11-25',
    status: 'LOCKED',
    employee_count: 10,
    pending_correction_count: 0,
    locked_at: '2026-11-26T02:00:00Z',
    locked_by: 'System Super Admin',
    payroll_dispatched_at: '2026-11-26T02:00:05Z',
    payroll_batch_ref: 'INT04-202611-0001',
  },
];

function buildAttendanceRecapRows(
  employees: typeof employeesStore,
  month: string
): AttendanceRecapRow[] {
  return employees.map((emp) => {
    const dept = departmentsStore.find((d) => d.id === emp.department_id);
    const branch = branchesStore.find((b) => b.id === emp.branch_id);
    const pos = positionsStore.find((p) => p.id === emp.position_id);
    const empRecords = attendanceStore
      .filter((r) => r.employee_id === emp.id && r.attendance_date.startsWith(month))
      .map(hydrateAttendanceRecord);

    const presentDays = empRecords.filter((r) => r.status === 'PRESENT').length;
    const lateDays = empRecords.filter((r) => r.status === 'LATE').length;
    const earlyLeaveDays = empRecords.filter((r) => (r.early_leave_minutes ?? 0) > 0).length;
    const leaveDays = empRecords.filter((r) => r.status === 'ON_LEAVE').length;
    const absentDays = empRecords.filter((r) => r.status === 'ABSENT').length;
    const totalLateMinutes = empRecords.reduce((sum, r) => sum + (r.late_minutes ?? 0), 0);
    const totalEarlyLeaveMinutes = empRecords.reduce(
      (sum, r) => sum + (r.early_leave_minutes ?? 0),
      0
    );
    const totalWorkHours =
      Math.round(empRecords.reduce((sum, r) => sum + (r.work_hours ?? 0), 0) * 10) / 10;
    const outOfGeofenceCount = empRecords.filter(
      (r) => r.geofence_status === 'OUT_OF_RADIUS'
    ).length;
    const pendingCorrections = attendanceCorrectionsStore.filter(
      (c) =>
        c.employee_id === emp.id && c.attendance_date.startsWith(month) && c.status === 'PENDING'
    ).length;

    return {
      employee_id: emp.id,
      employee_number: emp.employee_number,
      employee_name: emp.full_name,
      department_id: emp.department_id,
      department_name: dept?.department_name ?? '-',
      branch_name: branch?.branch_name ?? '-',
      position_name: pos?.position_name ?? '-',
      present_days: presentDays,
      late_days: lateDays,
      early_leave_days: earlyLeaveDays,
      leave_days: leaveDays,
      absent_days: absentDays,
      total_late_minutes: totalLateMinutes,
      total_early_leave_minutes: totalEarlyLeaveMinutes,
      total_work_hours: totalWorkHours,
      out_of_geofence_count: outOfGeofenceCount,
      pending_corrections: pendingCorrections,
    };
  });
}

// =========================================================================
// In-memory stores & helpers for HR-10 Shift & Roster fallback
// TODO: hapus fallback setelah HRS-100 selesai
// =========================================================================
interface MockRosterRecord {
  id: string;
  employee_id: string;
  work_date: string;
  shift_id: string;
  consecutive_hours_warning: boolean;
  warning_message: string | null;
  notes: string | null;
  updated_at: string;
}

interface MockShiftSwapRecord {
  id: string;
  requester_employee_id: string;
  requester_roster_id: string;
  target_employee_id: string;
  target_roster_id: string;
  reason: string;
  status: ShiftSwapStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

interface MockHolidayRecord {
  id: string;
  date: string;
  name: string;
  type: HolidayType;
  applies_to_leave: boolean;
  applies_to_overtime: boolean;
  applies_to_workday: boolean;
  description: string | null;
  created_at: string;
  updated_at: string;
}

function computeShiftWorkHours(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  isOvernight: boolean
): number {
  const [sh = 0, sm = 0] = startTime.split(':').map(Number);
  const [eh = 0, em = 0] = endTime.split(':').map(Number);
  let startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (isOvernight || endTotal <= startTotal) {
    endTotal += 24 * 60;
  }
  const netMinutes = Math.max(0, endTotal - startTotal - breakMinutes);
  return Math.round((netMinutes / 60) * 10) / 10;
}

const shiftPolicyStore: ShiftPolicyConfig = {
  max_consecutive_hours: 12,
  max_consecutive_days: 6,
  min_rest_hours_between_shifts: 11,
  updated_by: 'System Admin',
  updated_at: '2026-11-01T08:00:00.000Z',
};

const shiftDefinitionsStore: ShiftDefinitionItem[] = [
  {
    id: 'shift-reg-01',
    code: 'REG-08',
    name: 'Regular Office',
    start_time: '08:00',
    end_time: '17:00',
    break_minutes: 60,
    work_hours: 8,
    is_overnight: false,
    grace_period_minutes: 15,
    color: '#2563EB',
    is_active: true,
    description: 'Jam kerja standar kantor pusat dan cabang',
    updated_at: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'shift-pagi-02',
    code: 'OPS-P1',
    name: 'Shift Pagi Operasional',
    start_time: '06:00',
    end_time: '14:00',
    break_minutes: 30,
    work_hours: 7.5,
    is_overnight: false,
    grace_period_minutes: 10,
    color: '#0D9488',
    is_active: true,
    description: 'Shift pagi layanan & operasional',
    updated_at: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'shift-sore-03',
    code: 'OPS-S2',
    name: 'Shift Siang / Sore',
    start_time: '14:00',
    end_time: '22:00',
    break_minutes: 30,
    work_hours: 7.5,
    is_overnight: false,
    grace_period_minutes: 10,
    color: '#D97706',
    is_active: true,
    description: 'Shift siang hingga malam operasional',
    updated_at: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'shift-malam-04',
    code: 'OPS-M3',
    name: 'Shift Malam (Overnight)',
    start_time: '22:00',
    end_time: '06:00',
    break_minutes: 30,
    work_hours: 7.5,
    is_overnight: true,
    grace_period_minutes: 10,
    color: '#7C3AED',
    is_active: true,
    description: 'Shift malam lintas hari untuk tim NOC & operasional 24/7',
    updated_at: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'shift-ext-05',
    code: 'EXT-14',
    name: 'Shift Extended 14 Jam',
    start_time: '07:00',
    end_time: '22:00',
    break_minutes: 60,
    work_hours: 14,
    is_overnight: false,
    grace_period_minutes: 10,
    color: '#DC2626',
    is_active: true,
    description: 'Shift siaga khusus (melebihi batas 12 jam berturut-turut — memicu peringatan BL-10-01)',
    updated_at: '2026-11-01T08:00:00.000Z',
  },
];

const lockedPeriodsStore: LockedPeriodItem[] = [
  {
    period: '2026-11',
    label: 'November 2026',
    locked_at: '2026-12-01T09:00:00.000Z',
    locked_by: 'HR Manager',
    snapshot_holiday_count: 1,
    snapshot_workdays: 20,
  },
];

const workdayRuleStore: WorkdayRuleConfig = {
  pattern: 'FIVE_DAY',
  working_days: [1, 2, 3, 4, 5],
  standard_hours_per_day: 8,
  holiday_overtime_multiplier: 3.0,
  exclude_holidays_from_leave: true,
  updated_by: 'HR Manager',
  updated_at: '2026-11-01T08:00:00.000Z',
};

const holidaysStore: MockHolidayRecord[] = [
  {
    id: 'hol-2026-11-10',
    date: '2026-11-10',
    name: 'Hari Pahlawan (Contoh Periode Terkunci)',
    type: 'COMPANY',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Libur perusahaan pada periode November 2026 yang telah terkunci.',
    created_at: '2026-10-01T08:00:00.000Z',
    updated_at: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'hol-2026-12-25',
    date: '2026-12-25',
    name: 'Hari Raya Natal',
    type: 'NATIONAL',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Hari Libur Nasional sesuai SKB 3 Menteri.',
    created_at: '2026-01-05T08:00:00.000Z',
    updated_at: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'hol-2026-12-26',
    date: '2026-12-26',
    name: 'Cuti Bersama Natal',
    type: 'JOINT_LEAVE',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Cuti bersama resmi pemerintah.',
    created_at: '2026-01-05T08:00:00.000Z',
    updated_at: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'hol-2027-01-01',
    date: '2027-01-01',
    name: 'Tahun Baru 2027 Masehi',
    type: 'NATIONAL',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Hari Libur Nasional Tahun Baru.',
    created_at: '2026-11-15T08:00:00.000Z',
    updated_at: '2026-11-15T08:00:00.000Z',
  },
];

const rosterAssignmentsStore: MockRosterRecord[] = [
  {
    id: 'ros-001',
    employee_id: '40000000-0000-4000-8000-000000000003',
    work_date: '2026-12-23',
    shift_id: 'shift-pagi-02',
    consecutive_hours_warning: false,
    warning_message: null,
    notes: 'Jadwal operasional pekan ke-4',
    updated_at: '2026-12-15T08:00:00.000Z',
  },
  {
    id: 'ros-002',
    employee_id: '40000000-0000-4000-8000-000000000004',
    work_date: '2026-12-23',
    shift_id: 'shift-sore-03',
    consecutive_hours_warning: false,
    warning_message: null,
    notes: 'Jadwal operasional pekan ke-4',
    updated_at: '2026-12-15T08:00:00.000Z',
  },
  {
    id: 'ros-003',
    employee_id: '40000000-0000-4000-8000-000000000005',
    work_date: '2026-12-24',
    shift_id: 'shift-ext-05',
    consecutive_hours_warning: true,
    warning_message: 'Durasi shift 14 jam melebihi batas maksimal 12 jam kerja berturut-turut (BL-10-01).',
    notes: 'Siaga akhir tahun (dikonfirmasi)',
    updated_at: '2026-12-16T08:00:00.000Z',
  },
  {
    id: 'ros-004',
    employee_id: '40000000-0000-4000-8000-000000000003',
    work_date: '2026-12-24',
    shift_id: 'shift-reg-01',
    consecutive_hours_warning: false,
    warning_message: null,
    notes: null,
    updated_at: '2026-12-15T08:00:00.000Z',
  },
];

const shiftSwapRequestsStore: MockShiftSwapRecord[] = [
  {
    id: 'swap-001',
    requester_employee_id: '40000000-0000-4000-8000-000000000003',
    requester_roster_id: 'ros-001',
    target_employee_id: '40000000-0000-4000-8000-000000000004',
    target_roster_id: 'ros-002',
    reason: 'Ada keperluan keluarga di pagi hari, sudah sepakat bertukar ke shift siang.',
    status: 'PENDING',
    reviewed_by_name: null,
    reviewed_at: null,
    review_notes: null,
    created_at: '2026-12-20T09:15:00.000Z',
  },
];

function evaluateConsecutiveHoursWarning(
  employeeId: string,
  workDate: string,
  shift: ShiftDefinitionItem
): string | null {
  if (shift.work_hours > shiftPolicyStore.max_consecutive_hours) {
    return `Durasi shift ${shift.work_hours} jam melebihi batas maksimal ${shiftPolicyStore.max_consecutive_hours} jam kerja berturut-turut (BL-10-01).`;
  }
  // Check adjacent previous day overnight -> morning back-to-back
  const prevDate = shiftIsoDate(workDate, -1);
  const prevRoster = rosterAssignmentsStore.find(
    (r) => r.employee_id === employeeId && r.work_date === prevDate
  );
  if (prevRoster) {
    const prevShift = shiftDefinitionsStore.find((s) => s.id === prevRoster.shift_id);
    if (prevShift && prevShift.is_overnight && !shift.is_overnight) {
      const combined = Math.round((prevShift.work_hours + shift.work_hours) * 10) / 10;
      if (combined > shiftPolicyStore.max_consecutive_hours) {
        return `Kombinasi shift malam sebelumnya (${prevShift.code}) dan shift ini (${shift.code}) mencapai ${combined} jam berturut-turut, melebihi batas ${shiftPolicyStore.max_consecutive_hours} jam (BL-10-01).`;
      }
    }
  }
  return null;
}

function hydrateRosterAssignment(rec: MockRosterRecord): RosterAssignmentItem {
  const emp = employeesStore.find((e) => e.id === rec.employee_id);
  const dept = departmentsStore.find((d) => d.id === emp?.department_id);
  const branch = branchesStore.find((b) => b.id === emp?.branch_id);
  const shift = shiftDefinitionsStore.find((s) => s.id === rec.shift_id);
  const holiday = holidaysStore.find((h) => h.date === rec.work_date);
  const periodLocked = lockedPeriodsStore.some((lp) => lp.period === rec.work_date.slice(0, 7));
  return {
    id: rec.id,
    employee_id: rec.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_id: emp?.department_id ?? '',
    department_name: dept?.department_name ?? '-',
    branch_id: emp?.branch_id ?? '',
    branch_name: branch?.branch_name ?? '-',
    work_date: rec.work_date,
    shift_id: rec.shift_id,
    shift_code: shift?.code ?? '-',
    shift_name: shift?.name ?? 'Unknown Shift',
    start_time: shift?.start_time ?? '08:00',
    end_time: shift?.end_time ?? '17:00',
    work_hours: shift?.work_hours ?? 8,
    shift_color: shift?.color ?? '#2563EB',
    consecutive_hours_warning: rec.consecutive_hours_warning,
    warning_message: rec.warning_message,
    is_holiday: Boolean(holiday),
    holiday_name: holiday?.name ?? null,
    period_locked: periodLocked,
    notes: rec.notes,
    updated_at: rec.updated_at,
  };
}

function hydrateShiftSwap(rec: MockShiftSwapRecord): ShiftSwapRequestItem {
  const reqEmp = employeesStore.find((e) => e.id === rec.requester_employee_id);
  const reqDept = departmentsStore.find((d) => d.id === reqEmp?.department_id);
  const tgtEmp = employeesStore.find((e) => e.id === rec.target_employee_id);
  const reqRoster = rosterAssignmentsStore.find((r) => r.id === rec.requester_roster_id);
  const tgtRoster = rosterAssignmentsStore.find((r) => r.id === rec.target_roster_id);
  const reqShift = shiftDefinitionsStore.find((s) => s.id === reqRoster?.shift_id);
  const tgtShift = shiftDefinitionsStore.find((s) => s.id === tgtRoster?.shift_id);
  return {
    id: rec.id,
    requester_employee_id: rec.requester_employee_id,
    requester_name: reqEmp?.full_name ?? 'Unknown Employee',
    requester_number: reqEmp?.employee_number ?? '-',
    requester_department_name: reqDept?.department_name ?? '-',
    requester_roster_id: rec.requester_roster_id,
    requester_date: reqRoster?.work_date ?? '-',
    requester_shift_code: reqShift?.code ?? '-',
    requester_shift_name: reqShift?.name ?? '-',
    target_employee_id: rec.target_employee_id,
    target_name: tgtEmp?.full_name ?? 'Unknown Employee',
    target_number: tgtEmp?.employee_number ?? '-',
    target_roster_id: rec.target_roster_id,
    target_date: tgtRoster?.work_date ?? '-',
    target_shift_code: tgtShift?.code ?? '-',
    target_shift_name: tgtShift?.name ?? '-',
    reason: rec.reason,
    status: rec.status,
    reviewed_by_name: rec.reviewed_by_name,
    reviewed_at: rec.reviewed_at,
    review_notes: rec.review_notes,
    created_at: rec.created_at,
  };
}

function hydrateHoliday(rec: MockHolidayRecord): HolidayItem {
  const periodCode = rec.date.slice(0, 7);
  const locked = lockedPeriodsStore.find((lp) => lp.period === periodCode);
  return {
    ...rec,
    is_in_locked_period: Boolean(locked),
    locked_period_code: locked?.period ?? null,
  };
}

// In-memory stores & helpers for HR-04 Document Management fallback
// TODO: hapus fallback setelah HRS-83 selesai
interface MockManagedDocumentRecord {
  id: string;
  employee_id: string;
  category_id: string;
  title: string;
  file_name: string;
  mime_type: string;
  verified_mime_type: string;
  file_size_bytes: number;
  classification: DocumentClassification;
  allowed_roles: string[];
  scan_status: 'PENDING' | 'CLEAN' | 'REJECTED';
  scan_message: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
  retention_until: string | null;
  last_reminded_at: string | null;
}

const DOC_CAT_IDS = {
  IDENTITY: '96000000-0000-4000-8000-000000000001',
  CONTRACT: '96000000-0000-4000-8000-000000000002',
  CERTIFICATE: '96000000-0000-4000-8000-000000000003',
  MEDICAL: '96000000-0000-4000-8000-000000000004',
  DISCIPLINARY: '96000000-0000-4000-8000-000000000005',
};

const documentCategoriesStore: DocumentCategoryItem[] = [
  {
    id: DOC_CAT_IDS.IDENTITY,
    code: 'ID_IDENTITY',
    name: 'Identitas & Kependudukan',
    description: 'KTP, NPWP, KK, Paspor, dan KITAS karyawan.',
    default_classification: 'TERBATAS',
    retention_years: 7,
    requires_expiry: true,
    allowed_mime_types: ['application/pdf', 'image/jpeg', 'image/png'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-10T08:00:00Z',
  },
  {
    id: DOC_CAT_IDS.CONTRACT,
    code: 'EMP_CONTRACT',
    name: 'Perjanjian Kerja & SK',
    description: 'PKWT, PKWTT, Addendum, dan Surat Keputusan kepegawaian.',
    default_classification: 'TERBATAS',
    retention_years: 10,
    requires_expiry: false,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-10T08:00:00Z',
  },
  {
    id: DOC_CAT_IDS.CERTIFICATE,
    code: 'CERT_LICENSE',
    name: 'Sertifikasi & Lisensi Profesi',
    description: 'Sertifikat K3, SIO, STR, dan lisensi teknis yang memiliki masa berlaku.',
    default_classification: 'UMUM',
    retention_years: 5,
    requires_expiry: true,
    allowed_mime_types: ['application/pdf', 'image/jpeg', 'image/png'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-10T08:00:00Z',
  },
  {
    id: DOC_CAT_IDS.MEDICAL,
    code: 'MED_MCU',
    name: 'Rekam Medis & MCU',
    description: 'Hasil Medical Check-Up dan surat keterangan kesehatan sensitif.',
    default_classification: 'RAHASIA',
    retention_years: 10,
    requires_expiry: true,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-10T08:00:00Z',
  },
  {
    id: DOC_CAT_IDS.DISCIPLINARY,
    code: 'HR_DISCIPLINE',
    name: 'Surat Peringatan & Investigasi',
    description: 'Dokumen SP1/SP2/SP3 dan berita acara pemeriksaan internal.',
    default_classification: 'RAHASIA',
    retention_years: 7,
    requires_expiry: true,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-10T08:00:00Z',
  },
];

const managedDocumentsStore: MockManagedDocumentRecord[] = [
  {
    id: '96100000-0000-4000-8000-000000000001',
    employee_id: EMP_IDS.BUDI,
    category_id: DOC_CAT_IDS.CERTIFICATE,
    title: 'Sertifikat Ahli K3 Umum 2026',
    file_name: 'budi_santoso_k3_2026.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 342100,
    classification: 'UMUM',
    allowed_roles: [],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman (application/pdf)',
    issue_date: '2025-01-15',
    expiry_date: shiftIsoDate(todayIso(), 18),
    uploaded_by: USER_IDS.HR_MGR,
    uploaded_by_name: 'Nadia Kusuma',
    created_at: '2025-01-16T09:00:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    last_reminded_at: null,
  },
  {
    id: '96100000-0000-4000-8000-000000000002',
    employee_id: EMP_IDS.RINA,
    category_id: DOC_CAT_IDS.CONTRACT,
    title: 'PKWTT & Addendum Promosi Senior Engineer',
    file_name: 'rina_wijaya_pkwtt_2026.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 518200,
    classification: 'TERBATAS',
    allowed_roles: [],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman (application/pdf)',
    issue_date: '2026-01-02',
    expiry_date: shiftIsoDate(todayIso(), 48),
    uploaded_by: USER_IDS.HR_MGR,
    uploaded_by_name: 'Nadia Kusuma',
    created_at: '2026-01-02T10:30:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    last_reminded_at: null,
  },
  {
    id: '96100000-0000-4000-8000-000000000003',
    employee_id: EMP_IDS.BUDI,
    category_id: DOC_CAT_IDS.MEDICAL,
    title: 'Hasil MCU Tahunan 2026 (Rahasia)',
    file_name: 'budi_santoso_mcu_2026.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 612400,
    classification: 'RAHASIA',
    allowed_roles: ['Super Admin', 'HR Director'],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman (application/pdf)',
    issue_date: '2026-02-01',
    expiry_date: shiftIsoDate(todayIso(), -5),
    uploaded_by: USER_IDS.ADMIN,
    uploaded_by_name: 'System Super Admin',
    created_at: '2026-02-02T11:00:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    last_reminded_at: null,
  },
  {
    id: '96100000-0000-4000-8000-000000000004',
    employee_id: EMP_IDS.SITI,
    category_id: DOC_CAT_IDS.IDENTITY,
    title: 'Paspor Dinas Internasional',
    file_name: 'dina_pratiwi_passport.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 289000,
    classification: 'TERBATAS',
    allowed_roles: [],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman (application/pdf)',
    issue_date: '2022-03-10',
    expiry_date: shiftIsoDate(todayIso(), 74),
    uploaded_by: USER_IDS.HR_MGR,
    uploaded_by_name: 'Nadia Kusuma',
    created_at: '2022-03-12T08:15:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    last_reminded_at: null,
  },
];

const letterTemplatesStore: LetterTemplateItem[] = [
  {
    id: '96200000-0000-4000-8000-000000000001',
    code: 'SK-PROMOSI',
    name: 'Surat Keputusan Promosi Jabatan',
    category: 'SK',
    description: 'Template resmi SK promosi jabatan dengan penyesuaian posisi dan tanggal efektif.',
    current_version: 2,
    body_template:
      'SURAT KEPUTUSAN PROMOSI\n\nDengan ini Perusahaan menetapkan bahwa:\nNama: {{employee_name}}\nNIK Karyawan: {{employee_number}}\nDepartemen: {{department_name}}\nJabatan Baru: {{position_name}}\nTanggal Efektif: {{effective_date}}\n\nDemikian keputusan ini diterbitkan pada {{issued_date}} untuk dilaksanakan sebagaimana mestinya.',
    placeholders: ['employee_name', 'employee_number', 'department_name', 'position_name', 'effective_date', 'issued_date'],
    is_active: true,
    updated_by: 'Nadia Kusuma',
    updated_at: '2026-06-15T09:00:00Z',
    versions: [
      {
        version: 2,
        body_template:
          'SURAT KEPUTUSAN PROMOSI\n\nDengan ini Perusahaan menetapkan bahwa:\nNama: {{employee_name}}\nNIK Karyawan: {{employee_number}}\nDepartemen: {{department_name}}\nJabatan Baru: {{position_name}}\nTanggal Efektif: {{effective_date}}\n\nDemikian keputusan ini diterbitkan pada {{issued_date}} untuk dilaksanakan sebagaimana mestinya.',
        placeholders: ['employee_name', 'employee_number', 'department_name', 'position_name', 'effective_date', 'issued_date'],
        change_note: 'Menambahkan klausul tanggal terbit otomatis sesuai standar legal 2026',
        created_by: 'Nadia Kusuma',
        created_at: '2026-06-15T09:00:00Z',
      },
      {
        version: 1,
        body_template:
          'SURAT KEPUTUSAN PROMOSI\nNama: {{employee_name}} ({{employee_number}})\nJabatan Baru: {{position_name}} di {{department_name}}\nEfektif: {{effective_date}}',
        placeholders: ['employee_name', 'employee_number', 'position_name', 'department_name', 'effective_date'],
        change_note: 'Versi awal template SK Promosi',
        created_by: 'System Super Admin',
        created_at: '2026-01-05T08:00:00Z',
      },
    ],
  },
  {
    id: '96200000-0000-4000-8000-000000000002',
    code: 'SURAT-KET-KERJA',
    name: 'Surat Keterangan Kerja (Paklaring / Referensi)',
    category: 'CERTIFICATE',
    description: 'Surat keterangan aktif bekerja untuk keperluan perbankan, visa, atau administrasi.',
    current_version: 1,
    body_template:
      'SURAT KETERANGAN KERJA\n\nYang bertanda tangan di bawah ini menerangkan bahwa:\nNama: {{employee_name}}\nID Karyawan: {{employee_number}}\nJabatan: {{position_name}} ({{department_name}})\nKeperluan: {{purpose}}\n\nAdalah benar karyawan aktif Perusahaan hingga tanggal {{issued_date}}.',
    placeholders: ['employee_name', 'employee_number', 'position_name', 'department_name', 'purpose', 'issued_date'],
    is_active: true,
    updated_by: 'Nadia Kusuma',
    updated_at: '2026-02-01T10:00:00Z',
    versions: [
      {
        version: 1,
        body_template:
          'SURAT KETERANGAN KERJA\n\nYang bertanda tangan di bawah ini menerangkan bahwa:\nNama: {{employee_name}}\nID Karyawan: {{employee_number}}\nJabatan: {{position_name}} ({{department_name}})\nKeperluan: {{purpose}}\n\nAdalah benar karyawan aktif Perusahaan hingga tanggal {{issued_date}}.',
        placeholders: ['employee_name', 'employee_number', 'position_name', 'department_name', 'purpose', 'issued_date'],
        change_note: 'Versi awal surat keterangan kerja',
        created_by: 'Nadia Kusuma',
        created_at: '2026-02-01T10:00:00Z',
      },
    ],
  },
];

const generatedLettersStore: GeneratedLetterItem[] = [
  {
    id: '96300000-0000-4000-8000-000000000001',
    letter_number: 'DOC/SK-PROMOSI/2026/001',
    title: 'Surat Keputusan Promosi Jabatan — Rina Wijaya',
    template_id: '96200000-0000-4000-8000-000000000001',
    template_code: 'SK-PROMOSI',
    template_name: 'Surat Keputusan Promosi Jabatan',
    template_version: 1,
    employee_id: EMP_IDS.RINA,
    employee_number: 'EMP-2024-002',
    employee_name: 'Rina Wijaya',
    department_name: 'Engineering',
    position_name: 'Senior Software Engineer',
    issued_date: '2026-03-01',
    effective_date: '2026-03-15',
    classification: 'TERBATAS',
    rendered_content:
      'SURAT KEPUTUSAN PROMOSI\nNama: Rina Wijaya (EMP-2024-002)\nJabatan Baru: Senior Software Engineer di Engineering\nEfektif: 2026-03-15',
    data_snapshot: {
      employee_name: 'Rina Wijaya',
      employee_number: 'EMP-2024-002',
      department_name: 'Engineering',
      position_name: 'Senior Software Engineer',
      effective_date: '2026-03-15',
    },
    created_by: 'Nadia Kusuma',
    created_at: '2026-03-01T09:15:00Z',
  },
];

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

function verifyMimeFromSignature(sigHex: string, declaredMime: string, lowerName: string): string | null {
  if (sigHex) {
    if (sigHex.startsWith('25504446')) return 'application/pdf';
    if (sigHex.startsWith('89504E47')) return 'image/png';
    if (sigHex.startsWith('FFD8FF')) return 'image/jpeg';
    if (sigHex.startsWith('504B0304')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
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
  if (lowerName.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return null;
}

function evaluateDocumentAccess(
  doc: MockManagedDocumentRecord,
  authed: AuthenticatedUser
): { canAccess: boolean; reason: string | null } {
  const roleNames = authed.roles.map((r) => r.name.toLowerCase());
  const isSuperAdminOrHrd = roleNames.some((n) => n.includes('super admin') || n.includes('hr director') || n.includes('hrd'));
  const isHrManager = roleNames.some((n) => n.includes('hr manager') || n.includes('hrm'));
  const isHr = isSuperAdminOrHrd || isHrManager || roleNames.some((n) => n.includes('hr'));
  const isOwner = authed.employee_id === doc.employee_id;

  if (doc.classification === 'UMUM') {
    if (isHr || isOwner || hasPerm(authed, 'employee_document.read')) {
      return { canAccess: true, reason: null };
    }
    return { canAccess: false, reason: 'Dokumen Umum hanya dapat dibaca oleh HR atau karyawan pemilik (BL-04-02).' };
  }

  if (doc.classification === 'TERBATAS') {
    if (isSuperAdminOrHrd || isHrManager) {
      return { canAccess: true, reason: null };
    }
    return {
      canAccess: false,
      reason: 'Klasifikasi Terbatas hanya dapat diakses oleh HRM atau HRD (BL-04-02).',
    };
  }

  // RAHASIA: HRD dan peran yang ditunjuk
  if (isSuperAdminOrHrd) {
    return { canAccess: true, reason: null };
  }
  const allowedLower = doc.allowed_roles.map((r) => r.toLowerCase());
  const hasDesignatedRole = roleNames.some((r) => allowedLower.includes(r));
  if (hasDesignatedRole) {
    return { canAccess: true, reason: null };
  }
  return {
    canAccess: false,
    reason: `Klasifikasi Rahasia hanya untuk HRD atau peran ditunjuk (${doc.allowed_roles.join(', ') || 'HRD'}) (BL-04-02).`,
  };
}

function hydrateManagedDocument(doc: MockManagedDocumentRecord, authed: AuthenticatedUser): ManagedDocumentItem {
  const emp = employeesStore.find((e) => e.id === doc.employee_id);
  const cat = documentCategoriesStore.find((c) => c.id === doc.category_id);
  const access = evaluateDocumentAccess(doc, authed);
  let daysUntilExpiry: number | null = null;
  if (doc.expiry_date) {
    const expMs = new Date(`${doc.expiry_date}T00:00:00Z`).getTime();
    const todayMs = new Date(`${todayIso()}T00:00:00Z`).getTime();
    daysUntilExpiry = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
  }
  return {
    id: doc.id,
    employee_id: doc.employee_id,
    employee_number: emp?.employee_number ?? '-',
    employee_name: emp?.full_name ?? 'Unknown Employee',
    department_name: emp ? resolveDepartmentName(emp.department_id) : '-',
    category_id: doc.category_id,
    category_code: cat?.code ?? 'OTHER',
    category_name: cat?.name ?? 'Lainnya',
    title: doc.title,
    file_name: doc.file_name,
    mime_type: doc.mime_type,
    verified_mime_type: doc.verified_mime_type,
    file_size_bytes: doc.file_size_bytes,
    classification: doc.classification,
    allowed_roles: doc.allowed_roles,
    scan_status: doc.scan_status,
    scan_message: doc.scan_message,
    issue_date: doc.issue_date,
    expiry_date: doc.expiry_date,
    days_until_expiry: daysUntilExpiry,
    uploaded_by: doc.uploaded_by,
    uploaded_by_name: doc.uploaded_by_name,
    created_at: doc.created_at,
    deleted_at: doc.deleted_at,
    deleted_by: doc.deleted_by,
    retention_until: doc.retention_until,
    can_access: access.canAccess,
    access_denied_reason: access.reason,
    last_reminded_at: doc.last_reminded_at,
  };
}

// In-memory stores for HR-03 Employment Management fallback
// TODO: hapus fallback setelah HRS-74 selesai
function hasPerm(user: AuthenticatedUser, code: string): boolean {
  return user.permissions.some((p) => p.code.toLowerCase() === code.toLowerCase());
}

function resolveBranchName(branchId: string): string {
  return branchesStore.find((b) => b.id === branchId)?.branch_name ?? '-';
}

function resolveDepartmentName(departmentId: string): string {
  return departmentsStore.find((d) => d.id === departmentId)?.department_name ?? '-';
}

function resolvePositionName(positionId: string): string {
  return positionsStore.find((p) => p.id === positionId)?.position_name ?? '-';
}

function resolveJobLevelName(jobLevelId: string): string {
  const found = jobLevelsStore.find((l) => l.id === jobLevelId);
  return found ? `${found.level_code} · ${found.level_name}` : '-';
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function diffMonths(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  const days = Math.max(0, Math.round((e.getTime() - s.getTime()) / 86_400_000));
  return Math.max(1, Math.round(days / 30));
}

function diffDaysFromToday(targetIso: string | null): number | null {
  if (!targetIso) return null;
  const today = new Date(`${todayIso()}T00:00:00Z`);
  const target = new Date(`${targetIso}T00:00:00Z`);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function formatSkPreview(
  pattern: string,
  letterType: DecisionLetterType,
  effectiveDate: string,
  seq: number
): string {
  const [yyyy = '2026', mm = '12'] = effectiveDate.split('-');
  const typeCodeMap: Record<DecisionLetterType, string> = {
    CONTRACT: 'PKWT',
    RENEWAL: 'PERP',
    MUTATION: 'MUT',
    PROMOTION: 'PROM',
    DEMOTION: 'DEM',
    STATUS_CHANGE: 'STAT',
  };
  return pattern
    .replace(/\{TYPE\}/g, typeCodeMap[letterType] ?? letterType)
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{MM\}/g, mm)
    .replace(/\{SEQ\}/g, String(seq).padStart(4, '0'));
}

const decisionLetterFormatStore: DecisionLetterFormatConfig = {
  pattern: 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}',
  next_sequence: 104,
  sample_preview: 'SK/PROM/2026/12/0104',
  updated_at: '2026-12-01T08:00:00Z',
  updated_by: 'System Super Admin',
};

function generateNextSkNumber(letterType: DecisionLetterType, effectiveDate: string): string {
  const seq = decisionLetterFormatStore.next_sequence;
  decisionLetterFormatStore.next_sequence += 1;
  decisionLetterFormatStore.sample_preview = formatSkPreview(
    decisionLetterFormatStore.pattern,
    'PROMOTION',
    todayIso(),
    decisionLetterFormatStore.next_sequence
  );
  return formatSkPreview(decisionLetterFormatStore.pattern, letterType, effectiveDate, seq);
}

const contractPoliciesStore: ContractPolicyVersion[] = [
  {
    id: 'pol-2026-2',
    version: 'v2026.2',
    effective_date: '2026-07-01',
    is_active: true,
    updated_by: 'System Super Admin',
    updated_at: '2026-11-15T09:00:00Z',
    rules: [
      {
        contract_type: 'PKWT',
        max_duration_months: 24,
        max_extensions: 2,
        probation_max_months: 0,
        enforcement_mode: 'BLOCK',
        notes: 'PKWT dilarang mencantumkan masa percobaan; akumulasi maksimal mengikuti regulasi.',
      },
      {
        contract_type: 'PKWTT',
        max_duration_months: null,
        max_extensions: null,
        probation_max_months: 3,
        enforcement_mode: 'BLOCK',
        notes: 'Masa percobaan PKWTT maksimal 3 bulan.',
      },
      {
        contract_type: 'PROBATION',
        max_duration_months: 3,
        max_extensions: 0,
        probation_max_months: 3,
        enforcement_mode: 'BLOCK',
        notes: 'Kontrak masa percobaan maksimal 3 bulan tanpa perpanjangan.',
      },
      {
        contract_type: 'INTERNSHIP',
        max_duration_months: 12,
        max_extensions: 1,
        probation_max_months: 0,
        enforcement_mode: 'WARN',
        notes: 'Program pemagangan maksimal 12 bulan dengan peringatan jika diperpanjang.',
      },
      {
        contract_type: 'OUTSOURCE',
        max_duration_months: 12,
        max_extensions: 2,
        probation_max_months: 0,
        enforcement_mode: 'WARN',
        notes: 'Alih daya mengikuti perjanjian kerja sama vendor.',
      },
    ],
    regulatory_parameters: [
      {
        key: 'uu27_2026_pkwt_max_total_months',
        label: 'Batas Akumulasi Total PKWT (Bulan)',
        regulation_ref: 'UU 27/2026 — Menunggu PP Turunan',
        value: '60',
        status: 'PENDING_DERIVATIVE',
        updated_at: '2026-11-15T09:00:00Z',
      },
      {
        key: 'uu27_2026_pkwt_compensation_formula',
        label: 'Rumus Uang Kompensasi Akhir PKWT',
        regulation_ref: 'UU 27/2026 — Menunggu PP Turunan',
        value: '(masa_kerja_bulan / 12) * 1_bulan_upah',
        status: 'PENDING_DERIVATIVE',
        updated_at: '2026-11-15T09:00:00Z',
      },
      {
        key: 'uu27_2026_outsourcing_job_scope',
        label: 'Cakupan Jenis Pekerjaan Alih Daya',
        regulation_ref: 'UU 27/2026 — Menunggu PP Turunan',
        value: 'NON_CORE_AND_SPECIFIED',
        status: 'PENDING_DERIVATIVE',
        updated_at: '2026-11-15T09:00:00Z',
      },
    ],
  },
  {
    id: 'pol-2026-1',
    version: 'v2026.1',
    effective_date: '2026-01-01',
    is_active: false,
    updated_by: 'System Super Admin',
    updated_at: '2026-01-01T08:00:00Z',
    rules: [
      {
        contract_type: 'PKWT',
        max_duration_months: 12,
        max_extensions: 1,
        probation_max_months: 0,
        enforcement_mode: 'WARN',
        notes: 'Kebijakan awal sebelum penyesuaian Q3 2026.',
      },
    ],
    regulatory_parameters: [],
  },
];

function evaluateContractPolicy(
  policy: ContractPolicyVersion | undefined,
  input: {
    contract_type: ContractCategory;
    start_date: string;
    end_date: string | null;
    probation_end_date: string | null;
    extension_sequence: number;
  }
): { warnings: string[]; blocked: string[] } {
  const rule = policy?.rules.find((r) => r.contract_type === input.contract_type);
  const issues: string[] = [];
  if (rule) {
    if (input.end_date && rule.max_duration_months !== null) {
      const duration = diffMonths(input.start_date, input.end_date);
      if (duration > rule.max_duration_months) {
        issues.push(
          `Durasi kontrak (${duration} bulan) melebihi batas kebijakan ${rule.contract_type} (${rule.max_duration_months} bulan).`
        );
      }
    }
    if (rule.max_extensions !== null && input.extension_sequence > rule.max_extensions) {
      issues.push(
        `Perpanjangan ke-${input.extension_sequence} melebihi batas maksimal ${rule.max_extensions}x untuk ${rule.contract_type}.`
      );
    }
    if (input.probation_end_date && rule.probation_max_months !== null) {
      const probMonths = diffMonths(input.start_date, input.probation_end_date);
      if (rule.probation_max_months === 0) {
        issues.push(`Kontrak jenis ${rule.contract_type} tidak diperbolehkan memiliki masa percobaan.`);
      } else if (probMonths > rule.probation_max_months) {
        issues.push(
          `Masa percobaan (${probMonths} bulan) melebihi batas maksimal ${rule.probation_max_months} bulan.`
        );
      }
    }
    if (issues.length > 0 && rule.enforcement_mode === 'BLOCK') {
      return { warnings: [], blocked: issues };
    }
  }
  return { warnings: issues, blocked: [] };
}

function findOverlappingContract(
  employeeId: string,
  startDate: string,
  endDate: string | null,
  excludeContractId?: string
): EmploymentContractRecord | undefined {
  const newEnd = endDate ?? '9999-12-31';
  return employmentContractsStore.find((c) => {
    if (c.employee_id !== employeeId) return false;
    if (excludeContractId && c.id === excludeContractId) return false;
    if (c.status !== 'ACTIVE' && c.status !== 'EXPIRING') return false;
    const existingEnd = c.end_date ?? '9999-12-31';
    return startDate <= existingEnd && c.start_date <= newEnd;
  });
}

function buildContractRecord(
  emp: MockEmployeeRecord,
  input: {
    contract_type: ContractCategory;
    start_date: string;
    end_date: string | null;
    probation_end_date: string | null;
    extension_sequence: number;
    parent_contract_id: string | null;
    policy_version: string;
    policy_warnings: string[];
    notes: string | null;
  }
): EmploymentContractRecord {
  const daysLeft = diffDaysFromToday(input.end_date);
  const status: ContractLifecycleStatus =
    daysLeft === null ? 'ACTIVE' : daysLeft < 0 ? 'EXPIRED' : daysLeft <= 90 ? 'EXPIRING' : 'ACTIVE';
  const empTypeMap: Record<ContractCategory, EmploymentType> = {
    PKWT: 'CONTRACT',
    PKWTT: 'PERMANENT',
    PROBATION: 'PERMANENT',
    INTERNSHIP: 'INTERNSHIP',
    OUTSOURCE: 'CONTRACT',
  };
  return {
    id: `ec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    contract_number: `${input.contract_type}-${input.start_date.slice(0, 4)}-${String(employmentContractsStore.length + 101).padStart(3, '0')}`,
    employee_id: emp.id,
    employee_number: emp.employee_number,
    employee_name: emp.full_name,
    department_name: resolveDepartmentName(emp.department_id),
    position_name: resolvePositionName(emp.position_id),
    branch_name: resolveBranchName(emp.branch_id),
    contract_type: input.contract_type,
    employment_type: empTypeMap[input.contract_type],
    start_date: input.start_date,
    end_date: input.end_date,
    probation_end_date: input.probation_end_date,
    duration_months: input.end_date ? diffMonths(input.start_date, input.end_date) : null,
    extension_sequence: input.extension_sequence,
    parent_contract_id: input.parent_contract_id,
    status,
    policy_version: input.policy_version,
    policy_warnings: input.policy_warnings,
    days_until_expiry: daysLeft,
    reminder_tier_sent: null,
    notes: input.notes,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

function refreshEmploymentContractMetrics(records: EmploymentContractRecord[]): EmploymentContractRecord[] {
  return records.map((r) => {
    const daysLeft = diffDaysFromToday(r.end_date);
    let status = r.status;
    if (status !== 'CLOSED' && status !== 'DRAFT' && daysLeft !== null) {
      status = daysLeft < 0 ? 'EXPIRED' : daysLeft <= 90 ? 'EXPIRING' : 'ACTIVE';
    }
    return { ...r, days_until_expiry: daysLeft, status };
  });
}

const employmentContractsStore: EmploymentContractRecord[] = [
  {
    id: 'ec-001',
    contract_number: 'PKWTT-2023-001',
    employee_id: 'emp-001',
    employee_number: 'EMP-2023-0001',
    employee_name: 'Rina Kusuma',
    department_name: 'Human Resources',
    position_name: 'HR Manager',
    branch_name: 'Jakarta HQ',
    contract_type: 'PKWTT',
    employment_type: 'PERMANENT',
    start_date: '2023-01-10',
    end_date: null,
    probation_end_date: '2023-04-10',
    duration_months: null,
    extension_sequence: 0,
    parent_contract_id: null,
    status: 'ACTIVE',
    policy_version: 'v2026.2',
    policy_warnings: [],
    days_until_expiry: null,
    reminder_tier_sent: null,
    notes: 'Karyawan tetap PKWTT.',
    created_at: '2023-01-10T08:00:00Z',
    updated_at: '2023-01-10T08:00:00Z',
  },
  {
    id: 'ec-002',
    contract_number: 'PKWT-2026-014',
    employee_id: 'emp-004',
    employee_number: 'EMP-2024-0004',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    position_name: 'Backend Engineer',
    branch_name: 'Jakarta HQ',
    contract_type: 'PKWT',
    employment_type: 'CONTRACT',
    start_date: '2026-01-05',
    end_date: shiftIsoDate(todayIso(), 12),
    probation_end_date: null,
    duration_months: 12,
    extension_sequence: 1,
    parent_contract_id: 'ec-002-prev',
    status: 'EXPIRING',
    policy_version: 'v2026.2',
    policy_warnings: [],
    days_until_expiry: 12,
    reminder_tier_sent: 30,
    notes: 'Perpanjangan PKWT tahap 1.',
    created_at: '2026-01-05T08:00:00Z',
    updated_at: '2026-11-23T08:00:00Z',
  },
  {
    id: 'ec-003',
    contract_number: 'PKWT-2026-021',
    employee_id: 'emp-005',
    employee_number: 'EMP-2024-0005',
    employee_name: 'Dewi Lestari',
    department_name: 'Finance',
    position_name: 'Payroll Specialist',
    branch_name: 'Surabaya Branch',
    contract_type: 'PKWT',
    employment_type: 'CONTRACT',
    start_date: '2026-01-20',
    end_date: shiftIsoDate(todayIso(), 27),
    probation_end_date: null,
    duration_months: 12,
    extension_sequence: 0,
    parent_contract_id: null,
    status: 'EXPIRING',
    policy_version: 'v2026.2',
    policy_warnings: [],
    days_until_expiry: 27,
    reminder_tier_sent: 60,
    notes: 'Kontrak awal 12 bulan.',
    created_at: '2026-01-20T08:00:00Z',
    updated_at: '2026-10-25T08:00:00Z',
  },
  {
    id: 'ec-004',
    contract_number: 'INT-2026-008',
    employee_id: 'emp-006',
    employee_number: 'EMP-2025-0006',
    employee_name: 'Fajar Pratama',
    department_name: 'Engineering',
    position_name: 'Frontend Intern',
    branch_name: 'Bandung Tech Hub',
    contract_type: 'INTERNSHIP',
    employment_type: 'INTERNSHIP',
    start_date: '2026-08-01',
    end_date: shiftIsoDate(todayIso(), 54),
    probation_end_date: null,
    duration_months: 6,
    extension_sequence: 0,
    parent_contract_id: null,
    status: 'EXPIRING',
    policy_version: 'v2026.2',
    policy_warnings: [],
    days_until_expiry: 54,
    reminder_tier_sent: null,
    notes: 'Program magang 6 bulan.',
    created_at: '2026-08-01T08:00:00Z',
    updated_at: '2026-08-01T08:00:00Z',
  },
];

const contractReminderConfigStore: ContractReminderConfig = {
  tiers: [
    {
      days_before: 90,
      label: 'T-90 · Perencanaan Awal',
      channels: ['IN_APP', 'EMAIL'],
      recipients: ['HR_ADMIN'],
      enabled: true,
    },
    {
      days_before: 60,
      label: 'T-60 · Evaluasi Atasan',
      channels: ['IN_APP', 'EMAIL'],
      recipients: ['HR_ADMIN', 'DIRECT_MANAGER'],
      enabled: true,
    },
    {
      days_before: 30,
      label: 'T-30 · Keputusan Perpanjangan / Konversi',
      channels: ['IN_APP', 'EMAIL', 'WHATSAPP'],
      recipients: ['HR_ADMIN', 'DIRECT_MANAGER'],
      enabled: true,
    },
    {
      days_before: 14,
      label: 'T-14 · Eskalasi Mendesak',
      channels: ['IN_APP', 'EMAIL', 'WHATSAPP'],
      recipients: ['HR_ADMIN', 'DIRECT_MANAGER', 'EMPLOYEE'],
      enabled: true,
    },
  ],
  updated_at: '2026-11-10T09:00:00Z',
  updated_by: 'System Super Admin',
};

const employmentTransactionsStore: EmploymentTransactionItem[] = [
  {
    id: 'tx-001',
    transaction_code: 'TRX-EMP-0001',
    employee_id: 'emp-002',
    employee_number: 'EMP-2023-0002',
    employee_name: 'Andi Wijaya',
    transaction_type: 'PROMOTION',
    effective_date: '2027-01-01',
    previous_employment_end_date: '2026-12-31',
    previous_branch_name: 'Jakarta HQ',
    previous_department_name: 'Engineering',
    previous_position_name: 'Senior Software Engineer',
    previous_job_level_name: 'L4 · Senior',
    previous_employment_status: 'ACTIVE',
    new_branch_id: 'branch-jkt',
    new_branch_name: 'Jakarta HQ',
    new_department_id: 'dept-eng',
    new_department_name: 'Engineering',
    new_position_id: 'pos-lead',
    new_position_name: 'Engineering Lead',
    new_job_level_id: 'lvl-5',
    new_job_level_name: 'L5 · Lead',
    new_employment_status: 'ACTIVE',
    reason: 'Hasil evaluasi kinerja tahunan Exceeds Expectations.',
    status: 'PENDING',
    submitted_by: 'Rina Kusuma',
    submitted_at: '2026-12-18T10:15:00Z',
    reviewed_by: null,
    reviewed_at: null,
    decision_notes: null,
    generated_sk_number: null,
  },
  {
    id: 'tx-002',
    transaction_code: 'TRX-EMP-0002',
    employee_id: 'emp-003',
    employee_number: 'EMP-2023-0003',
    employee_name: 'Siti Rahma',
    transaction_type: 'MUTATION',
    effective_date: '2026-12-01',
    previous_employment_end_date: '2026-11-30',
    previous_branch_name: 'Jakarta HQ',
    previous_department_name: 'Operations',
    previous_position_name: 'Operations Analyst',
    previous_job_level_name: 'L3 · Mid',
    previous_employment_status: 'ACTIVE',
    new_branch_id: 'branch-bdg',
    new_branch_name: 'Bandung Tech Hub',
    new_department_id: 'dept-ops',
    new_department_name: 'Operations',
    new_position_id: 'pos-ops-sr',
    new_position_name: 'Regional Operations Coordinator',
    new_job_level_id: 'lvl-3',
    new_job_level_name: 'L3 · Mid',
    new_employment_status: 'ACTIVE',
    reason: 'Rotasi operasional pembukaan cabang Bandung.',
    status: 'APPROVED',
    submitted_by: 'Rina Kusuma',
    submitted_at: '2026-11-15T09:00:00Z',
    reviewed_by: 'System Super Admin',
    reviewed_at: '2026-11-20T14:30:00Z',
    decision_notes: 'Disetujui sesuai kebutuhan cabang.',
    generated_sk_number: 'SK/MUT/2026/12/0102',
  },
];

const decisionLettersStore: DecisionLetterItem[] = [
  {
    id: 'sk-102',
    sk_number: 'SK/MUT/2026/12/0102',
    letter_type: 'MUTATION',
    title: 'Surat Keputusan Mutasi Cabang — Siti Rahma',
    employee_id: 'emp-003',
    employee_number: 'EMP-2023-0003',
    employee_name: 'Siti Rahma',
    department_name: 'Operations',
    position_name: 'Regional Operations Coordinator',
    source_reference: 'TRX-EMP-0002',
    effective_date: '2026-12-01',
    issued_date: '2026-11-20',
    signatory_name: 'Rina Kusuma',
    signatory_title: 'VP Human Resources',
    status: 'ISSUED',
    summary: 'Mutasi dari Jakarta HQ ke Bandung Tech Hub sebagai Regional Operations Coordinator.',
    created_by: 'System Super Admin',
    created_at: '2026-11-20T14:30:00Z',
  },
  {
    id: 'sk-103',
    sk_number: 'SK/PERP/2026/01/0103',
    letter_type: 'RENEWAL',
    title: 'Surat Keputusan Perpanjangan PKWT — Budi Santoso',
    employee_id: 'emp-004',
    employee_number: 'EMP-2024-0004',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    position_name: 'Backend Engineer',
    source_reference: 'PKWT-2026-014',
    effective_date: '2026-01-05',
    issued_date: '2026-01-02',
    signatory_name: 'Rina Kusuma',
    signatory_title: 'VP Human Resources',
    status: 'ISSUED',
    summary: 'Perpanjangan PKWT tahap 1 selama 12 bulan di Departemen Engineering.',
    created_by: 'Rina Kusuma',
    created_at: '2026-01-02T11:00:00Z',
  },
];

// In-memory stores for HR-39 Security & Administration fallback
// TODO: hapus fallback setelah HRS-197 selesai
const PRIVILEGED_MFA_ROLES = new Set([
  'SUPER_ADMIN',
  'HR_MANAGER',
  'HR_ADMIN',
  'PAYROLL',
  'FINANCE',
  'IT_SECURITY',
]);

function isPrivilegedMfaRole(user: AuthenticatedUser): boolean {
  return user.roles.some((r) => PRIVILEGED_MFA_ROLES.has(r.code.toUpperCase()));
}

const mfaStatusStore = new Map<string, MfaStatus>();
const mfaPendingSecrets = new Map<string, MfaEnrollmentResponse>();

function getOrCreateMfaState(user: AuthenticatedUser): MfaStatus {
  const existing = mfaStatusStore.get(user.id);
  if (existing) return existing;
  const initial: MfaStatus = {
    enabled: false,
    required_by_policy: isPrivilegedMfaRole(user),
    method: null,
    enrolled_at: null,
    recovery_codes_remaining: 0,
  };
  mfaStatusStore.set(user.id, initial);
  return initial;
}

const accessReviewsStore: AccessReviewItem[] = [
  {
    id: '98100000-0000-4000-8000-000000000001',
    cycle_name: 'Q4 2026 Privileged Access Review',
    user_id: USER_IDS.HR_MGR,
    user_name: 'Nadia Kusuma',
    user_email: 'hr.manager@company.local',
    role_codes: ['HR_MANAGER'],
    department_name: 'Human Resources',
    last_login_at: '2026-12-22T08:15:00Z',
    status: 'PENDING',
    reviewer_name: null,
    reviewed_at: null,
    decision_notes: null,
    due_date: '2026-12-31',
  },
  {
    id: '98100000-0000-4000-8000-000000000002',
    cycle_name: 'Q4 2026 Privileged Access Review',
    user_id: USER_IDS.DEPT_MGR,
    user_name: 'Budi Santoso',
    user_email: 'dept.manager@company.local',
    role_codes: ['DEPARTMENT_MANAGER'],
    department_name: 'Engineering',
    last_login_at: '2026-12-21T14:40:00Z',
    status: 'CERTIFIED',
    reviewer_name: 'System Super Admin',
    reviewed_at: '2026-12-20T09:00:00Z',
    decision_notes: 'Role matches active Engineering Manager scope',
    due_date: '2026-12-31',
  },
];

const dsarStore: DataSubjectRequestItem[] = [
  {
    id: '98200000-0000-4000-8000-000000000001',
    request_code: 'DSAR-2026-001',
    subject_name: 'Rina Wijaya',
    subject_email: 'employee@company.local',
    employee_number: 'EMP-2024-002',
    request_type: 'ACCESS',
    status: 'IN_REVIEW',
    reason: 'Requesting copy of personal HR and payroll data under UU PDP.',
    legal_hold_blocked: false,
    submitted_at: '2026-12-18T09:30:00Z',
    sla_due_date: '2027-01-01',
    resolved_at: null,
    handler_name: 'Nadia Kusuma',
    resolution_notes: 'Collecting payroll and attendance archives.',
  },
  {
    id: '98200000-0000-4000-8000-000000000002',
    request_code: 'DSAR-2026-002',
    subject_name: 'Hendra Gunawan',
    subject_email: 'hendra.gunawan@company.local',
    employee_number: 'EMP-2023-009',
    request_type: 'ERASURE',
    status: 'SUBMITTED',
    reason: 'Former employee requesting personal record erasure post-resignation.',
    legal_hold_blocked: true,
    submitted_at: '2026-12-20T11:00:00Z',
    sla_due_date: '2027-01-03',
    resolved_at: null,
    handler_name: null,
    resolution_notes: null,
  },
];

const retentionPoliciesStore: RetentionPolicyItem[] = [
  {
    id: '98300000-0000-4000-8000-000000000001',
    policy_code: 'RET-PAYROLL-TAX',
    data_category: 'Payroll & PPh 21 Tax Records',
    retention_months: 120,
    action: 'ARCHIVE',
    schedule: 'MONTHLY',
    legal_basis: 'UU KUP (10-year tax retention obligation)',
    is_active: true,
    legal_hold: false,
    legal_hold_reason: null,
    last_run_at: '2026-12-01T02:00:00Z',
    next_run_at: '2027-01-01T02:00:00Z',
    updated_at: '2026-12-01T02:00:00Z',
  },
  {
    id: '98300000-0000-4000-8000-000000000002',
    policy_code: 'RET-RECRUIT-CAND',
    data_category: 'Unselected Recruitment Candidates',
    retention_months: 12,
    action: 'ANONYMIZE',
    schedule: 'WEEKLY',
    legal_basis: 'UU PDP No. 27/2022 — Data Minimization',
    is_active: true,
    legal_hold: false,
    legal_hold_reason: null,
    last_run_at: '2026-12-15T02:00:00Z',
    next_run_at: '2026-12-22T02:00:00Z',
    updated_at: '2026-12-15T02:00:00Z',
  },
  {
    id: '98300000-0000-4000-8000-000000000003',
    policy_code: 'RET-EMP-OFFBOARD',
    data_category: 'Offboarded Employee Personal Files',
    retention_months: 60,
    action: 'PURGE',
    schedule: 'MONTHLY',
    legal_basis: 'Company HR Governance Policy',
    is_active: true,
    legal_hold: true,
    legal_hold_reason: 'Pending industrial relations audit Q4 2026',
    last_run_at: '2026-12-01T02:00:00Z',
    next_run_at: '2027-01-01T02:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
  },
];

const breakGlassStore: BreakGlassSessionItem[] = [
  {
    id: '98400000-0000-4000-8000-000000000001',
    incident_ticket: 'INC-2026-4412',
    requester_id: USER_IDS.HR_MGR,
    requester_name: 'Nadia Kusuma',
    requester_email: 'hr.manager@company.local',
    target_scope: 'Payroll & Tax Lock Override',
    reason: 'Urgent year-end PPh 21 reconciliation while primary Payroll Admin is unreachable.',
    duration_hours: 2,
    status: 'PENDING_APPROVAL',
    approver_name: null,
    approved_at: null,
    expires_at: null,
    revoked_at: null,
    revoke_reason: null,
    audit_tag: 'BG-INC-2026-4412',
    created_at: '2026-12-22T07:45:00Z',
  },
  {
    id: '98400000-0000-4000-8000-000000000002',
    incident_ticket: 'INC-2026-4108',
    requester_id: USER_IDS.DEPT_MGR,
    requester_name: 'Budi Santoso',
    requester_email: 'dept.manager@company.local',
    target_scope: 'Platform Audit Export & Session Recovery',
    reason: 'Investigate production SSO callback timeout incident.',
    duration_hours: 1,
    status: 'EXPIRED',
    approver_name: 'System Super Admin',
    approved_at: '2026-12-18T13:00:00Z',
    expires_at: '2026-12-18T14:00:00Z',
    revoked_at: null,
    revoke_reason: null,
    audit_tag: 'BG-INC-2026-4108',
    created_at: '2026-12-18T12:50:00Z',
  },
];

export async function handleMockDownload(rawPath: string, fallbackFilename: string): Promise<void> {
  const [pathname = '', qs = ''] = rawPath.split('?');
  const sp = new URLSearchParams(qs);
  const authed = requireAuth();

  if (pathname === '/recruitment/export') {
    const scope = requirePermission(authed, 'recruitment.read');
    const visibleJobIds = new Set(
      jobPostingsStore.filter((j) => isJobVisibleToUser(j, authed, scope)).map((j) => j.id)
    );
    const rows = applicantsStore
      .filter((a) => visibleJobIds.has(a.job_posting_id))
      .map(hydrateApplicant);
    const header = [
      'Applicant Code',
      'Full Name',
      'Email',
      'Job Code',
      'Job Title',
      'Department',
      'Source',
      'Stage',
      'Applied Date',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.applicant_code,
          `"${r.full_name}"`,
          r.email,
          r.job_code,
          `"${r.job_title}"`,
          `"${r.department_name}"`,
          `"${r.source}"`,
          r.stage,
          r.applied_date,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, fallbackFilename || 'recruitment-applicants.csv');
    pushAudit(authed, 'EXPORT_RECRUITMENT', 'recruitment', 'applicant', 'recruitment', null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/career/export') {
    const scope = requirePermission(authed, 'career.read');
    const typeFilter = (sp.get('movement_type') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();
    const monthYear = (sp.get('month_year') ?? '').trim();

    let rows = careerMovementsStore
      .filter((c) => isCareerMovementVisibleToUser(c, authed, scope))
      .map(hydrateCareerMovement);
    if (typeFilter) rows = rows.filter((r) => r.movement_type === typeFilter);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) {
      rows = rows.filter(
        (r) => r.new_department_id === deptFilter || r.previous_department_id === deptFilter
      );
    }
    if (monthYear) rows = rows.filter((r) => r.effective_date.startsWith(monthYear));

    const header = [
      'Movement Code',
      'Employee Number',
      'Employee Name',
      'Type',
      'Previous Department',
      'New Department',
      'Previous Position',
      'New Position',
      'Previous Level',
      'New Level',
      'Effective Date',
      'Status',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.movement_code,
          r.employee_number,
          `"${r.employee_name}"`,
          r.movement_type,
          `"${r.previous_department_name}"`,
          `"${r.new_department_name}"`,
          `"${r.previous_position_name}"`,
          `"${r.new_position_name}"`,
          `"${r.previous_job_level_name}"`,
          `"${r.new_job_level_name}"`,
          r.effective_date,
          r.status,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, fallbackFilename || 'career-movements.csv');
    pushAudit(authed, 'EXPORT_CAREER_MOVEMENTS', 'career', 'career_movement', 'career', null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/tasks/export') {
    const scope = requirePermission(authed, 'task.read');
    const statusFilter = (sp.get('status') ?? '').trim();
    const priorityFilter = (sp.get('priority') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = tasksStore
      .filter((t) => isTaskVisibleToUser(t, authed, scope))
      .map(hydrateTaskItem);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (priorityFilter) rows = rows.filter((r) => r.priority === priorityFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    const header = [
      'Task Code',
      'Title',
      'Department',
      'Assignee',
      'Priority',
      'Status',
      'Due Date',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.task_code,
          `"${r.title.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          `"${r.assignee_name ?? 'Unassigned'}"`,
          r.priority,
          r.status,
          r.due_date ?? '',
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'tasks.csv');
    pushAudit(authed, 'EXPORT_TASKS', 'task', 'task', null, null, { exported_rows: rows.length });
    return;
  }

  if (pathname === '/assets/export') {
    const scope = requirePermission(authed, 'asset.read');
    const statusFilter = (sp.get('status') ?? '').trim();
    const categoryFilter = (sp.get('category') ?? '').trim();

    let rows = assetsStore
      .filter((a) => isAssetVisibleToUser(a, authed, scope))
      .map(hydrateAssetItem);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (categoryFilter) rows = rows.filter((r) => r.category === categoryFilter);

    const header = [
      'Asset Code',
      'Asset Name',
      'Category',
      'Serial Number',
      'Condition',
      'Status',
      'Assigned Employee',
      'Assigned Date',
      'Purchase Value (IDR)',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.asset_code,
          `"${r.asset_name.replace(/"/g, '""')}"`,
          r.category,
          r.serial_number ?? '',
          r.condition,
          r.status,
          `"${r.assigned_to_name ?? 'Unassigned'}"`,
          r.assigned_date ?? '',
          String(r.purchase_value),
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'assets.csv');
    pushAudit(authed, 'EXPORT_ASSETS', 'asset', 'asset', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/overtime/export') {
    const scope = requirePermission(authed, 'overtime.read');
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const rateFilter = (sp.get('rate_type') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = overtimeStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateOvertimeItem);

    if (monthFilter) rows = rows.filter((r) => r.overtime_date.startsWith(monthFilter));
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (rateFilter) rows = rows.filter((r) => r.rate_type === rateFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    const header = [
      'Date',
      'Employee Number',
      'Employee Name',
      'Department',
      'Start Time',
      'End Time',
      'Total Hours',
      'Rate Type',
      'Estimated Pay (IDR)',
      'Status',
      'Reason',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.overtime_date,
          r.employee_number,
          `"${r.employee_name.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          r.start_time,
          r.end_time,
          String(r.total_hours),
          r.rate_type,
          String(r.estimated_pay),
          r.status,
          `"${r.reason.replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'overtime.csv');
    pushAudit(authed, 'EXPORT_OVERTIME', 'overtime', 'overtime', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/reimbursements/export') {
    const scope = requirePermission(authed, 'reimbursement.read');
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const catFilter = (sp.get('category') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = reimbursementStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateReimbursementItem);

    if (monthFilter) rows = rows.filter((r) => r.expense_date.startsWith(monthFilter));
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (catFilter) rows = rows.filter((r) => r.category === catFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    const header = [
      'Expense Date',
      'Employee Number',
      'Employee Name',
      'Department',
      'Title',
      'Category',
      'Amount (IDR)',
      'Status',
      'Receipt',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.expense_date,
          r.employee_number,
          `"${r.employee_name.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          `"${r.title.replace(/"/g, '""')}"`,
          r.category,
          r.amount,
          r.status,
          `"${r.receipt_name ?? ''}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'reimbursements.csv');
    pushAudit(authed, 'EXPORT_REIMBURSEMENT', 'reimbursement', 'reimbursement', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/payroll/export') {
    const scope = requirePermission(authed, 'payroll.read');
    const period = (sp.get('period') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = payrollStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydratePayrollItem);

    if (period) rows = rows.filter((r) => r.period === period);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    const header = [
      'Period',
      'Employee Number',
      'Employee Name',
      'Department',
      'Base Salary',
      'Allowances',
      'Overtime',
      'Deductions',
      'Tax PPh21',
      'Net Salary',
      'Status',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.period,
          r.employee_number,
          `"${r.employee_name.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          r.base_salary,
          r.allowances,
          r.overtime_pay,
          r.deductions,
          r.tax_pph21,
          r.net_salary,
          r.status,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, `payroll-${period || 'all'}.csv`);
    pushAudit(authed, 'EXPORT_PAYROLL', 'payroll', 'payroll_item', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/leave/export') {
    const scope = requirePermission(authed, 'leave.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const typeFilter = (sp.get('leave_type') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();

    let rows = leaveRequestsStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateLeaveRequest);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) || r.employee_number.toLowerCase().includes(q)
      );
    }
    if (monthFilter) {
      rows = rows.filter(
        (r) => r.start_date.startsWith(monthFilter) || r.end_date.startsWith(monthFilter)
      );
    }
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (typeFilter) rows = rows.filter((r) => r.leave_type === typeFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);

    const header = [
      'Employee Number',
      'Employee Name',
      'Department',
      'Leave Type',
      'Start Date',
      'End Date',
      'Total Days',
      'Status',
      'Reason',
      'Reviewed By',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.employee_number,
          `"${r.employee_name.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          r.leave_type,
          r.start_date,
          r.end_date,
          String(r.total_days),
          r.status,
          `"${r.reason.replace(/"/g, '""')}"`,
          `"${r.reviewed_by_name ?? ''}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'leave-requests.csv');
    pushAudit(authed, 'EXPORT_LEAVE', 'leave', 'leave_request', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/attendance/export') {
    const scope = requirePermission(authed, 'attendance.read');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    const monthFilter = (sp.get('month') ?? '').trim();
    const dateFilter = (sp.get('date') ?? '').trim();
    const statusFilter = (sp.get('status') ?? '').trim();
    const deptFilter = (sp.get('department_id') ?? '').trim();
    const modeFilter = (sp.get('work_mode') ?? '').trim();

    let rows = attendanceStore
      .filter((r) => {
        const emp = employeesStore.find((e) => e.id === r.employee_id);
        return emp ? isEmployeeInScope(emp, authed, scope) : false;
      })
      .map(hydrateAttendanceRecord);

    if (q) {
      rows = rows.filter(
        (r) =>
          r.employee_name.toLowerCase().includes(q) || r.employee_number.toLowerCase().includes(q)
      );
    }
    if (monthFilter) rows = rows.filter((r) => r.attendance_date.startsWith(monthFilter));
    if (dateFilter) rows = rows.filter((r) => r.attendance_date === dateFilter);
    if (statusFilter) rows = rows.filter((r) => r.status === statusFilter);
    if (deptFilter) rows = rows.filter((r) => r.department_id === deptFilter);
    if (modeFilter) rows = rows.filter((r) => r.work_mode === modeFilter);

    const header = [
      'Date',
      'Employee Number',
      'Employee Name',
      'Department',
      'Clock In',
      'Clock Out',
      'Work Hours',
      'Status',
      'Work Mode',
      'Notes',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.attendance_date,
          r.employee_number,
          `"${r.employee_name.replace(/"/g, '""')}"`,
          `"${r.department_name}"`,
          r.clock_in ?? '',
          r.clock_out ?? '',
          r.work_hours !== null ? String(r.work_hours) : '',
          r.status,
          r.work_mode,
          `"${(r.notes ?? '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'attendance.csv');
    pushAudit(authed, 'EXPORT_ATTENDANCE', 'attendance', 'attendance', null, null, {
      exported_rows: rows.length,
    });
    return;
  }

  if (pathname === '/employees/export') {
    const scope = requirePermission(authed, 'employee.export');
    const q = (sp.get('search') ?? '').trim().toLowerCase();
    let rows = employeesStore
      .filter((e) => isEmployeeInScope(e, authed, scope))
      .map(hydrateEmployeeListItem);
    if (q) {
      rows = rows.filter(
        (e) =>
          e.employee_number.toLowerCase().includes(q) || e.full_name.toLowerCase().includes(q)
      );
    }
    if (sp.get('branch_id')) rows = rows.filter((e) => e.branch_id === sp.get('branch_id'));
    if (sp.get('department_id')) rows = rows.filter((e) => e.department_id === sp.get('department_id'));
    if (sp.get('employment_type')) rows = rows.filter((e) => e.employment_type === sp.get('employment_type'));
    if (sp.get('employment_status')) rows = rows.filter((e) => e.employment_status === sp.get('employment_status'));

    const header = [
      'Employee Number',
      'Full Name',
      'Company Email',
      'Join Date',
      'Employment Type',
      'Employment Status',
      'Branch',
      'Department',
      'Position',
      'Job Level',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((r) =>
        [
          r.employee_number,
          `"${r.full_name.replace(/"/g, '""')}"`,
          r.company_email ?? '',
          r.join_date,
          r.employment_type,
          r.employment_status,
          `"${r.branch_name}"`,
          `"${r.department_name}"`,
          `"${r.position_name}"`,
          `"${r.job_level_name}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    triggerBrowserDownload(blob, 'employees.csv');
    pushAudit(authed, 'EXPORT_EMPLOYEES', 'employees', 'employee', null, null, {
      exported_rows: rows.length,
      filters: {
        search: q || null,
        branch_id: sp.get('branch_id') || null,
        department_id: sp.get('department_id') || null,
        employment_type: sp.get('employment_type') || null,
        employment_status: sp.get('employment_status') || null,
      },
    });
    return;
  }

  const docDlMatch = pathname.match(/^\/employees\/([^/]+)\/documents\/([^/]+)\/download$/);
  if (docDlMatch) {
    const scope = requirePermission(authed, 'employee_document.read');
    const emp = employeesStore.find((e) => e.id === docDlMatch[1]);
    if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found');
    if (!isEmployeeInScope(emp, authed, scope)) throw new ApiError(403, 'FORBIDDEN', 'Forbidden');
    const doc = documentsStore.find((d) => d.id === docDlMatch[2] && d.employee_id === emp.id && !d.deleted_at);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Document not found');
    if (doc.classification === 'TERBATAS' || doc.classification === 'RAHASIA') {
      pushAudit(authed, 'DOWNLOAD_SENSITIVE_DOCUMENT', 'documents', 'employee_document', doc.id, null, {
        title: doc.title,
        classification: doc.classification,
      });
    }
    const blob =
      doc.blob ??
      new Blob(
        [`Demo HRIS Document\nTitle: ${doc.title}\nEmployee: ${emp.full_name} (${emp.employee_number})\n`],
        { type: 'text/plain;charset=utf-8' }
      );
    triggerBrowserDownload(blob, doc.file_name || fallbackFilename);
    return;
  }

  // TODO: hapus fallback setelah HRS-83 selesai — download dokumen repositori HR-04 + audit log BL-04-03
  const managedDocDlMatch = pathname.match(/^\/documents\/([^/]+)\/download$/);
  if (managedDocDlMatch) {
    requirePermission(authed, 'employee_document.read');
    const doc = managedDocumentsStore.find((d) => d.id === managedDocDlMatch[1] && !d.deleted_at);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Dokumen tidak ditemukan.');
    const hydrated = hydrateManagedDocument(doc, authed);
    if (!hydrated.can_access) {
      pushAudit(authed, 'DOWNLOAD_DENIED_DOCUMENT', 'documents', 'document', doc.id, null, {
        classification: doc.classification,
      });
      throw new ApiError(403, 'DOCUMENT_ACCESS_DENIED', hydrated.access_denied_reason ?? 'Akses unduh ditolak.');
    }
    if (doc.classification === 'TERBATAS' || doc.classification === 'RAHASIA') {
      pushAudit(authed, 'DOWNLOAD_SENSITIVE_DOCUMENT', 'documents', 'document', doc.id, null, {
        title: doc.title,
        classification: doc.classification,
        employee_id: doc.employee_id,
      });
    }
    const blob = new Blob(
      [
        `HRIS Document Export\nTitle: ${doc.title}\nClassification: ${doc.classification}\nEmployee: ${hydrated.employee_name} (${hydrated.employee_number})\nVerified MIME: ${doc.verified_mime_type}\n`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    triggerBrowserDownload(blob, doc.file_name || fallbackFilename);
    return;
  }

  throw new ApiError(404, 'NOT_FOUND', 'Download endpoint not found');
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  if (filename.endsWith('.xlsx') && blob.type.startsWith('text/csv') && typeof blob.text === 'function') {
    void blob.text().then((csvText) => {
      const workbook = XLSX.read(csvText, { type: 'string', raw: false });
      const arrayBuf = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
      const excelBlob = new Blob([arrayBuf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      triggerBrowserDownload(excelBlob, filename);
    });
    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
