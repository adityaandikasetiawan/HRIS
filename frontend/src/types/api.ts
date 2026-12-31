export type DataScope = 'ALL' | 'DEPARTMENT' | 'TEAM' | 'OWN' | 'ASSIGNED';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type MaritalStatus = 'SINGLE' | 'MARRIED' | 'DIVORCED' | 'WIDOWED';
export type EmploymentType = 'PERMANENT' | 'CONTRACT' | 'PROBATION' | 'INTERNSHIP' | 'PART_TIME';
export type EmploymentStatus = 'ACTIVE' | 'PROBATION' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED' | 'INACTIVE';
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ON_LEAVE' | 'ABSENT';
export type WorkMode = 'WFO' | 'WFH' | 'FIELD';
export type LeaveType = 'ANNUAL' | 'SICK' | 'MATERNITY' | 'UNPAID' | 'EMERGENCY';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type PayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID';
export type ReimbursementCategory = 'TRAVEL' | 'MEDICAL' | 'MEAL' | 'EQUIPMENT' | 'OTHER';
export type ReimbursementStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
export type OvertimeRateType = 'WEEKDAY' | 'WEEKEND' | 'HOLIDAY';
export type OvertimeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type AssetCategory = 'LAPTOP' | 'MONITOR' | 'MOBILE' | 'VEHICLE' | 'FURNITURE' | 'OTHER';
export type AssetStatus = 'AVAILABLE' | 'ASSIGNED' | 'MAINTENANCE' | 'RETIRED';
export type AssetCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: PaginationMeta | null;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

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

export interface UserListItem {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  roles: RoleSummary[];
  employee_id: string | null;
  employee_number: string | null;
}

export interface PermissionItem {
  id: string;
  module: string;
  action: string;
  code: string;
  description: string | null;
}

export interface RolePermissionItem {
  permission_id: string;
  code: string;
  module: string;
  action: string;
  description: string | null;
  data_scope: DataScope;
}

export interface RoleDetail {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_active: boolean;
  user_count: number;
  permission_count: number;
  created_at: string;
  updated_at: string;
  permissions: RolePermissionItem[];
}

export interface BranchItem {
  id: string;
  branch_code: string;
  branch_name: string;
  address: string | null;
  city: string | null;
  province: string | null;
  division_id?: string | null;
  division_code?: string | null;
  division_name?: string | null;
  head_of_branch_id?: string | null;
  head_of_branch_name?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface DepartmentItem {
  id: string;
  department_code: string;
  department_name: string;
  description: string | null;
  head_of_department_id: string | null;
  head_of_department_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface DivisionItem {
  id: string;
  department_id: string;
  department_code: string;
  department_name: string;
  division_code: string;
  division_name: string;
  description: string | null;
  head_of_division_id?: string | null;
  head_of_division_name?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface JobLevelItem {
  id: string;
  level_code: string;
  level_name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface PositionItem {
  id: string;
  position_code: string;
  position_name: string;
  job_level_id: string;
  level_code: string;
  level_name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface EmployeeListItem {
  id: string;
  user_id: string | null;
  employee_number: string;
  full_name: string;
  preferred_name: string | null;
  company_email: string | null;
  phone_number: string | null;
  join_date: string;
  employment_type: EmploymentType;
  employment_status: EmploymentStatus;
  branch_id: string;
  branch_name: string;
  department_id: string;
  department_name: string;
  division_id: string | null;
  division_name: string | null;
  position_id: string;
  position_name: string;
  job_level_id: string;
  job_level_name: string;
  direct_manager_id: string | null;
  direct_manager_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpiringContractItem {
  id: string;
  employee_number: string;
  full_name: string;
  department_name: string;
  position_name: string;
  employment_type: EmploymentType;
  contract_end_date: string;
  days_remaining: number;
}

export interface EmployeeAddressDto {
  id?: string;
  address_type: string;
  street_address: string;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  country?: string | null;
  is_primary: boolean;
}

export interface EmployeeContactDto {
  id?: string;
  contact_type: string;
  contact_name: string;
  relationship?: string | null;
  phone_number: string;
  email?: string | null;
  is_primary: boolean;
}

export interface EmploymentContractDto {
  id: string;
  contract_number: string | null;
  employment_type: EmploymentType;
  start_date: string;
  end_date: string | null;
  probation_end_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

export interface EmployeeFamilyMemberDto {
  id?: string;
  full_name: string;
  relationship: string;
  date_of_birth?: string | null;
  is_dependent: boolean;
  notes?: string | null;
}

export interface EmployeeBankAccountDto {
  bank_name: string;
  account_number: string;
  account_holder_name: string;
  branch_name?: string | null;
}

export type EmployeeChangeRequestStatus =
  | 'PENDING_APPROVAL'
  | 'SCHEDULED'
  | 'APPLIED'
  | 'REJECTED'
  | 'PENDING'
  | 'APPROVED';

export type SensitiveEmployeeField =
  | 'nik'
  | 'npwp'
  | 'bank_account'
  | 'marital_status'
  | 'dependents_count'
  | 'residential_address';

export interface EmployeeChangeRequestItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  status: EmployeeChangeRequestStatus;
  effective_date: string;
  sensitive_changes?: Record<string, unknown>;
  non_sensitive_changes?: Record<string, unknown>;
  reason: string | null;
  requested_by?: string;
  requested_by_name: string | null;
  reviewed_by?: string | null;
  reviewed_by_name: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  rejection_reason?: string | null;
  field_name?: SensitiveEmployeeField;
  field_label?: string;
  old_value?: string;
  new_value?: string;
  apply_status?: 'PENDING_APPROVAL' | 'APPLIED' | 'SCHEDULED' | 'REJECTED';
  created_at: string;
}

export interface BulkImportEmployeesResult {
  total_rows: number;
  valid_count: number;
  error_count: number;
  applied_count: number;
  blocked_by_errors: boolean;
  errors: Array<{ row: number; employee_number: string; field: string; message: string }>;
}

export interface EmployeeDetail extends EmployeeListItem {
  gender: Gender | null;
  place_of_birth: string | null;
  date_of_birth: string | null;
  marital_status: MaritalStatus | null;
  nationality: string | null;
  personal_email: string | null;
  nik?: string | null;
  npwp?: string | null;
  bpjs_kesehatan?: string | null;
  bpjs_ketenagakerjaan?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;
  has_profile_photo: boolean;
  contract_start_date: string | null;
  contract_end_date: string | null;
  probation_end_date: string | null;
  bpjs_kesehatan_number?: string | null;
  bpjs_ketenagakerjaan_number?: string | null;
  dependents_count?: number;
  bank_account?: EmployeeBankAccountDto | null;
  addresses: EmployeeAddressDto[];
  contacts: EmployeeContactDto[];
  family_members?: EmployeeFamilyMemberDto[];
  contracts: EmploymentContractDto[];
}

export type EmployeeHistoryApplyStatus = 'APPLIED' | 'SCHEDULED';

export interface EmployeeHistoryItem {
  id: string;
  employee_id: string;
  change_type: string;
  effective_date: string;
  apply_status?: EmployeeHistoryApplyStatus;
  previous_values: Record<string, unknown>;
  new_values: Record<string, unknown>;
  branch_id: string | null;
  branch_name: string | null;
  department_id: string | null;
  department_name: string | null;
  division_id: string | null;
  division_name: string | null;
  position_id: string | null;
  position_name: string | null;
  job_level_id: string | null;
  job_level_name: string | null;
  direct_manager_id: string | null;
  direct_manager_name: string | null;
  employment_type: EmploymentType | null;
  employment_status: EmploymentStatus | null;
  reason: string | null;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface EmployeeImportRowValidation {
  row_number: number;
  employee_number: string;
  full_name: string;
  nik: string;
  company_email: string;
  branch_code: string;
  department_code: string;
  position_code: string;
  join_date: string;
  employment_type: string;
  is_valid: boolean;
  errors: string[];
}

export interface EmployeeImportValidationResult {
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  can_apply_all: boolean;
  rows: EmployeeImportRowValidation[];
}

export interface EmployeeImportApplyResult {
  imported_count: number;
  skipped_count: number;
  apply_valid_only: boolean;
  created_employee_numbers: string[];
}

export interface EmployeeDocumentItem {
  id: string;
  employee_id: string;
  document_type: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  uploaded_by: string | null;
  uploaded_by_name: string | null;
  created_at: string;
}

export interface DashboardOverview {
  metrics: {
    total_employees: number;
    active_employees: number;
    inactive_employees: number;
    new_hires_30d: number;
  };
  by_department: Array<{
    department_id: string;
    department_name: string;
    count: number;
  }>;
  by_employment_status: Array<{
    employment_status: string;
    count: number;
  }>;
  recent_activities: Array<{
    id: string;
    employee_id: string;
    employee_number: string;
    employee_name: string;
    change_type: string;
    effective_date: string;
    reason: string | null;
    changed_by_name: string | null;
    created_at: string;
  }>;
  pending_approvals: {
    leave: number;
    overtime: number;
    reimbursement: number;
    payroll_draft: number;
    shift_swap?: number;
  };
  attendance_today_by_department: Array<{
    department_name: string;
    present: number;
    late: number;
    leave_or_absent: number;
    total_employees: number;
  }>;
  compensation_trend_6m: Array<{
    month: string;
    payroll_net: number;
    overtime_and_reimb: number;
  }>;
  overtime_by_department: Array<{
    department_name: string;
    hours: number;
    estimated_pay: number;
  }>;
  kpi_ranking: Array<{
    rank: number;
    employee_id: string;
    employee_number: string;
    employee_name: string;
    department_name: string;
    position_name: string;
    kpi_score: number;
    attendance_score: number;
    task_completion_rate: number;
  }>;
}

export interface AuditLogItem {
  id: string;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  action: string;
  module: string;
  entity_type: string;
  entity_id: string | null;
  previous_value: unknown;
  new_value: unknown;
  ip_address: string | null;
  user_agent: string | null;
  request_id: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  branch_id?: string;
  branch_name: string;
  position_name: string;
  attendance_date: string;
  shift_name?: string;
  shift_start?: string;
  shift_end?: string;
  grace_period_minutes?: number;
  clock_in: string | null;
  clock_out: string | null;
  original_clock_in?: string | null;
  original_clock_out?: string | null;
  work_hours: number | null;
  late_minutes?: number;
  early_leave_minutes?: number;
  status: AttendanceStatus;
  work_mode: WorkMode;
  source?: AttendanceSource;
  geofence_status?: GeofenceStatus;
  geofence_distance_m?: number | null;
  location_label?: string | null;
  photo_name?: string | null;
  has_pending_correction?: boolean;
  is_period_locked?: boolean;
  notes: string | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export type AttendanceSource = 'WEB_PWA' | 'BIOMETRIC' | 'MANUAL';
export type GeofenceStatus = 'NOT_APPLICABLE' | 'IN_RADIUS' | 'OUT_OF_RADIUS';
export type GeofenceEnforcementMode = 'REJECT' | 'FLAG';
export type AttendanceCorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AttendancePolicyConfig {
  duplicate_window_minutes: number;
  default_grace_period_minutes: number;
  geofence_enabled: boolean;
  geofence_radius_meters: number;
  geofence_enforcement: GeofenceEnforcementMode;
  require_photo_for_wfh_field: boolean;
  cutoff_day_of_month: number;
  updated_by: string;
  updated_at: string;
}

export interface AttendanceTodayContext {
  date: string;
  active_shift: {
    shift_code: string;
    shift_name: string;
    start_time: string;
    end_time: string;
    grace_period_minutes: number;
  };
  policy: AttendancePolicyConfig;
  record: AttendanceRecord | null;
  pending_correction: AttendanceCorrectionItem | null;
  is_period_locked: boolean;
  recent_punches: Array<{
    id: string;
    type: 'CLOCK_IN' | 'CLOCK_OUT';
    punched_at: string;
    source: AttendanceSource;
    geofence_status: GeofenceStatus;
    distance_m: number | null;
    status: 'ACCEPTED' | 'REJECTED_DUPLICATE' | 'REJECTED_GEOFENCE';
    message: string;
  }>;
}

export interface AttendanceRecapRow {
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  branch_name: string;
  position_name: string;
  present_days: number;
  late_days: number;
  early_leave_days: number;
  leave_days: number;
  absent_days: number;
  total_late_minutes: number;
  total_early_leave_minutes: number;
  total_work_hours: number;
  out_of_geofence_count: number;
  pending_corrections: number;
}

export interface AttendanceCorrectionItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  attendance_date: string;
  original_clock_in: string | null;
  original_clock_out: string | null;
  requested_clock_in: string | null;
  requested_clock_out: string | null;
  effective_clock_in: string | null;
  effective_clock_out: string | null;
  work_mode: WorkMode;
  reason: string;
  attachment_name: string | null;
  status: AttendanceCorrectionStatus;
  is_locked_period_adjustment: boolean;
  adjustment_target_period: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

export type BiometricAdapterType = 'ZKTECO' | 'FINGERSPOT' | 'GENERIC_WEBHOOK';

export interface BiometricDeviceItem {
  id: string;
  device_code: string;
  device_name: string;
  branch_id: string;
  branch_name: string;
  adapter_type: BiometricAdapterType;
  endpoint_address: string;
  is_active: boolean;
  last_synced_at: string | null;
  mapped_employee_count: number;
}

export interface BiometricMappingItem {
  id: string;
  device_id: string;
  device_code: string;
  device_name: string;
  device_user_id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  created_at: string;
}

export interface BiometricSyncLogItem {
  id: string;
  device_code: string;
  device_user_id: string;
  employee_name: string | null;
  punched_at: string;
  punch_type: 'IN' | 'OUT';
  result: 'ACCEPTED' | 'REJECTED_DUPLICATE' | 'UNMAPPED_USER';
  message: string;
}

export type AttendancePeriodStatus = 'OPEN' | 'LOCKED';

export interface AttendancePeriodItem {
  period: string;
  label: string;
  cutoff_date: string;
  status: AttendancePeriodStatus;
  employee_count: number;
  pending_correction_count: number;
  locked_at: string | null;
  locked_by: string | null;
  payroll_dispatched_at: string | null;
  payroll_batch_ref: string | null;
}

export interface PayrollAttendanceSnapshotItem {
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  present_days: number;
  late_days: number;
  late_minutes: number;
  early_leave_days: number;
  absent_days: number;
  leave_days: number;
  total_work_hours: number;
  prior_period_adjustments: number;
}

export interface AttendanceSummary {
  date: string;
  total_tracked: number;
  present_count: number;
  late_count: number;
  absent_or_leave_count: number;
  avg_work_hours: number;
  my_today: AttendanceRecord | null;
}

export interface LeaveBalanceItem {
  leave_type: LeaveType;
  label: string;
  entitled_days: number;
  used_days: number;
  pending_days: number;
  remaining_days: number;
}

export interface LeaveRequestItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  position_name: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaveOverview {
  pending_count: number;
  approved_this_month: number;
  on_leave_today: number;
  total_requests: number;
  my_balances: LeaveBalanceItem[];
}

export interface PayrollItem {
  id: string;
  period: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  position_name: string;
  base_salary: number;
  allowances: number;
  overtime_pay: number;
  deductions: number;
  tax_pph21: number;
  net_salary: number;
  status: PayrollStatus;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayrollOverview {
  period: string;
  total_gross: number;
  total_deductions: number;
  total_net: number;
  employee_count: number;
  draft_count: number;
  approved_count: number;
  paid_count: number;
}

export interface ReimbursementItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  position_name: string;
  title: string;
  category: ReimbursementCategory;
  expense_date: string;
  amount: number;
  description: string | null;
  receipt_name: string | null;
  status: ReimbursementStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReimbursementOverview {
  pending_count: number;
  pending_amount: number;
  approved_amount: number;
  paid_amount: number;
  total_claims: number;
}

export interface OvertimeItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  position_name: string;
  overtime_date: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  rate_type: OvertimeRateType;
  estimated_pay: number;
  reason: string;
  status: OvertimeStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface OvertimeOverview {
  pending_count: number;
  approved_hours_month: number;
  total_estimated_pay: number;
  total_requests: number;
}

export interface AssetItem {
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
  assigned_to_number: string | null;
  assigned_to_name: string | null;
  assigned_department_name: string | null;
  assigned_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssetOverview {
  total_assets: number;
  assigned_count: number;
  available_count: number;
  maintenance_count: number;
  total_value: number;
}

export interface AssetHistoryItem {
  id: string;
  asset_id: string;
  event_type: 'REGISTERED' | 'UPDATED' | 'ASSIGNED' | 'RETURNED' | string;
  event_date: string;
  employee_id: string | null;
  employee_number: string | null;
  employee_name: string | null;
  condition: string | null;
  status: string | null;
  notes: string | null;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface AssetHistoryResponse {
  asset: AssetItem;
  history: AssetHistoryItem[];
}

export interface TaskItem {
  id: string;
  task_code: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  assignee_number: string | null;
  assignee_name: string | null;
  department_id: string;
  department_name: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskOverview {
  total_tasks: number;
  todo_count: number;
  in_progress_count: number;
  done_count: number;
  overdue_count: number;
}

export type CareerMovementType =
  | 'PROMOTION'
  | 'TRANSFER'
  | 'JOB_LEVEL_CHANGE'
  | 'ROLE_CHANGE'
  | 'CONTRACT_RENEWAL'
  | 'CONFIRMATION';

export type CareerMovementStatus = 'PLANNED' | 'EFFECTIVE' | 'CANCELLED';

export interface CareerMovementItem {
  id: string;
  movement_code: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  movement_type: CareerMovementType;
  effective_date: string;
  status: CareerMovementStatus;
  previous_department_id: string;
  previous_department_name: string;
  new_department_id: string;
  new_department_name: string;
  previous_position_id: string;
  previous_position_name: string;
  new_position_id: string;
  new_position_name: string;
  previous_job_level_id: string;
  previous_job_level_name: string;
  new_job_level_id: string;
  new_job_level_name: string;
  previous_branch_id: string | null;
  previous_branch_name: string | null;
  new_branch_id: string | null;
  new_branch_name: string | null;
  reason: string | null;
  notes: string | null;
  approved_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface CareerOverview {
  total_movements: number;
  promotions_count: number;
  transfers_count: number;
  planned_count: number;
  effective_count: number;
}

export type RecruitmentJobStatus = 'DRAFT' | 'OPEN' | 'PAUSED' | 'CLOSED';

export type RecruitmentCandidateStage =
  | 'APPLIED'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED';

export interface JobPostingItem {
  id: string;
  job_code: string;
  title: string;
  department_id: string;
  department_name: string;
  position_id: string;
  position_name: string;
  branch_id: string | null;
  branch_name: string | null;
  employment_type: EmploymentType;
  work_mode: WorkMode;
  headcount: number;
  hired_count: number;
  applicant_count: number;
  status: RecruitmentJobStatus;
  closing_date: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecruitmentApplicantItem {
  id: string;
  applicant_code: string;
  job_posting_id: string;
  job_code: string;
  job_title: string;
  department_id: string;
  department_name: string;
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

export interface RecruitmentOverview {
  open_positions: number;
  total_applicants: number;
  in_interview_count: number;
  hired_count: number;
}

// HR-39 Security & Administration
export type MfaMethod = 'TOTP' | 'EMAIL_OTP';

export interface MfaStatus {
  enabled: boolean;
  required_by_policy: boolean;
  method: MfaMethod | null;
  enrolled_at: string | null;
  recovery_codes_remaining: number;
}

export interface MfaEnrollmentResponse {
  secret: string;
  otpauth_uri: string;
  recovery_codes: string[];
}

export type AccessReviewStatus = 'PENDING' | 'CERTIFIED' | 'REVOKED';

export interface AccessReviewItem {
  id: string;
  cycle_name: string;
  user_id: string;
  user_name: string;
  user_email: string;
  role_codes: string[];
  department_name: string;
  last_login_at: string | null;
  status: AccessReviewStatus;
  reviewer_name: string | null;
  reviewed_at: string | null;
  decision_notes: string | null;
  due_date: string;
}

export type DsarRequestType = 'ACCESS' | 'RECTIFICATION' | 'ERASURE' | 'PORTABILITY';
export type DsarStatus = 'SUBMITTED' | 'IN_REVIEW' | 'COMPLETED' | 'REJECTED';

export interface DataSubjectRequestItem {
  id: string;
  request_code: string;
  subject_name: string;
  subject_email: string;
  employee_number: string | null;
  request_type: DsarRequestType;
  status: DsarStatus;
  reason: string;
  legal_hold_blocked: boolean;
  submitted_at: string;
  sla_due_date: string;
  resolved_at: string | null;
  handler_name: string | null;
  resolution_notes: string | null;
}

export type RetentionAction = 'ARCHIVE' | 'ANONYMIZE' | 'PURGE';
export type RetentionSchedule = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface RetentionPolicyItem {
  id: string;
  policy_code: string;
  data_category: string;
  retention_months: number;
  action: RetentionAction;
  schedule: RetentionSchedule;
  legal_basis: string;
  is_active: boolean;
  legal_hold: boolean;
  legal_hold_reason: string | null;
  last_run_at: string | null;
  next_run_at: string | null;
  updated_at: string;
}

export type BreakGlassStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface BreakGlassSessionItem {
  id: string;
  incident_ticket: string;
  requester_id: string;
  requester_name: string;
  requester_email: string;
  target_scope: string;
  reason: string;
  duration_hours: number;
  status: BreakGlassStatus;
  approver_name: string | null;
  approved_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
  audit_tag: string;
  created_at: string;
}

// HR-03 Employment Management (HRS-86 / HRS-6)
export type ContractCategory = 'PKWT' | 'PKWTT' | 'PROBATION' | 'INTERNSHIP' | 'OUTSOURCE';
export type ContractLifecycleStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'CLOSED' | 'DRAFT';
export type PolicyEnforcementMode = 'WARN' | 'BLOCK';

export interface EmploymentContractRecord {
  id: string;
  contract_number: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  position_name: string;
  branch_name: string;
  contract_type: ContractCategory;
  employment_type: EmploymentType;
  start_date: string;
  end_date: string | null;
  probation_end_date: string | null;
  duration_months: number | null;
  extension_sequence: number;
  parent_contract_id: string | null;
  status: ContractLifecycleStatus;
  policy_version: string;
  policy_warnings: string[];
  days_until_expiry: number | null;
  reminder_tier_sent: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContractPolicyRule {
  contract_type: ContractCategory;
  max_duration_months: number | null;
  max_extensions: number | null;
  probation_max_months: number | null;
  enforcement_mode: PolicyEnforcementMode;
  notes: string;
}

export interface RegulatoryParameter {
  key: string;
  label: string;
  regulation_ref: string;
  value: string;
  status: 'PENDING_DERIVATIVE' | 'ACTIVE_OVERRIDE';
  updated_at: string;
}

export interface ContractPolicyVersion {
  id: string;
  version: string;
  effective_date: string;
  is_active: boolean;
  updated_by: string;
  updated_at: string;
  rules: ContractPolicyRule[];
  regulatory_parameters: RegulatoryParameter[];
}

export type EmploymentTransactionType = 'MUTATION' | 'PROMOTION' | 'DEMOTION' | 'STATUS_CHANGE';
export type EmploymentTransactionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface EmploymentTransactionItem {
  id: string;
  transaction_code: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  transaction_type: EmploymentTransactionType;
  effective_date: string;
  previous_employment_end_date: string;
  previous_branch_name: string;
  previous_department_name: string;
  previous_position_name: string;
  previous_job_level_name: string;
  previous_employment_status: EmploymentStatus;
  new_branch_id: string;
  new_branch_name: string;
  new_department_id: string;
  new_department_name: string;
  new_position_id: string;
  new_position_name: string;
  new_job_level_id: string;
  new_job_level_name: string;
  new_employment_status: EmploymentStatus;
  reason: string;
  status: EmploymentTransactionStatus;
  submitted_by: string;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  decision_notes: string | null;
  generated_sk_number: string | null;
}

export interface ContractReminderTier {
  days_before: number;
  label: string;
  channels: Array<'EMAIL' | 'IN_APP' | 'WHATSAPP'>;
  recipients: Array<'HR_ADMIN' | 'DIRECT_MANAGER' | 'EMPLOYEE'>;
  enabled: boolean;
}

export interface ContractReminderConfig {
  tiers: ContractReminderTier[];
  updated_at: string;
  updated_by: string;
}

export interface ExpiringContractsSummary {
  total_expiring: number;
  critical_14d: number;
  soon_30d: number;
  upcoming_60d: number;
  upcoming_90d: number;
  items: EmploymentContractRecord[];
}

export type DecisionLetterType =
  | 'CONTRACT'
  | 'RENEWAL'
  | 'MUTATION'
  | 'PROMOTION'
  | 'DEMOTION'
  | 'STATUS_CHANGE';
export type DecisionLetterStatus = 'DRAFT' | 'ISSUED' | 'REVOKED';

export interface DecisionLetterItem {
  id: string;
  sk_number: string;
  letter_type: DecisionLetterType;
  title: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  position_name: string;
  source_reference: string | null;
  effective_date: string;
  issued_date: string;
  signatory_name: string;
  signatory_title: string;
  status: DecisionLetterStatus;
  summary: string;
  created_by: string;
  created_at: string;
}

export interface DecisionLetterFormatConfig {
  pattern: string;
  next_sequence: number;
  sample_preview: string;
  updated_at: string;
  updated_by: string;
}

// HR-04 — Document Management
export type DocumentClassification = 'UMUM' | 'TERBATAS' | 'RAHASIA';
export type DocumentScanStatus = 'PENDING' | 'CLEAN' | 'REJECTED';
export type LetterTemplateCategory = 'SK' | 'CONTRACT' | 'CERTIFICATE' | 'WARNING' | 'OTHER';

export interface DocumentCategoryItem {
  id: string;
  code: string;
  name: string;
  description: string;
  default_classification: DocumentClassification;
  retention_years: number;
  requires_expiry: boolean;
  allowed_mime_types: string[];
  is_active: boolean;
  document_count: number;
  updated_at: string;
}

export interface ManagedDocumentItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  category_id: string;
  category_code: string;
  category_name: string;
  title: string;
  file_name: string;
  mime_type: string;
  verified_mime_type: string;
  file_size_bytes: number;
  classification: DocumentClassification;
  allowed_roles: string[];
  scan_status: DocumentScanStatus;
  scan_message: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  days_until_expiry: number | null;
  uploaded_by: string;
  uploaded_by_name: string;
  created_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
  retention_until: string | null;
  can_access: boolean;
  access_denied_reason: string | null;
  last_reminded_at: string | null;
}

export interface DocumentOpenResponse {
  document: ManagedDocumentItem;
  preview_text: string;
  audit_logged: boolean;
  audit_log_id: string | null;
}

export interface LetterTemplateVersionItem {
  version: number;
  body_template: string;
  placeholders: string[];
  change_note: string;
  created_by: string;
  created_at: string;
}

export interface LetterTemplateItem {
  id: string;
  code: string;
  name: string;
  category: LetterTemplateCategory;
  description: string;
  current_version: number;
  body_template: string;
  placeholders: string[];
  is_active: boolean;
  updated_by: string;
  updated_at: string;
  versions: LetterTemplateVersionItem[];
}

export interface GeneratedLetterItem {
  id: string;
  letter_number: string;
  title: string;
  template_id: string;
  template_code: string;
  template_name: string;
  template_version: number;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_name: string;
  position_name: string;
  issued_date: string;
  effective_date: string | null;
  classification: DocumentClassification;
  rendered_content: string;
  data_snapshot: Record<string, string>;
  created_by: string;
  created_at: string;
}

export interface ExpiringDocumentsSummary {
  total_tracked: number;
  expired_count: number;
  within_30_days: number;
  within_60_days: number;
  within_90_days: number;
  items: ManagedDocumentItem[];
}

// HR-10: Shift & Roster (HRS-101 / Parent HRS-18)
export interface ShiftDefinitionItem {
  id: string;
  code: string;
  name: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  work_hours: number;
  is_overnight: boolean;
  grace_period_minutes: number;
  color: string;
  is_active: boolean;
  description: string | null;
  updated_at: string;
}

export interface ShiftPolicyConfig {
  max_consecutive_hours: number;
  max_consecutive_days: number;
  min_rest_hours_between_shifts: number;
  updated_by: string;
  updated_at: string;
}

export interface RosterAssignmentItem {
  id: string;
  employee_id: string;
  employee_number: string;
  employee_name: string;
  department_id: string;
  department_name: string;
  branch_id: string;
  branch_name: string;
  work_date: string;
  shift_id: string;
  shift_code: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  work_hours: number;
  shift_color: string;
  consecutive_hours_warning: boolean;
  warning_message: string | null;
  is_holiday: boolean;
  holiday_name: string | null;
  period_locked: boolean;
  notes: string | null;
  updated_at: string;
}

export type ShiftSwapStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ShiftSwapRequestItem {
  id: string;
  requester_employee_id: string;
  requester_name: string;
  requester_number: string;
  requester_department_name: string;
  requester_roster_id: string;
  requester_date: string;
  requester_shift_code: string;
  requester_shift_name: string;
  target_employee_id: string;
  target_name: string;
  target_number: string;
  target_roster_id: string;
  target_date: string;
  target_shift_code: string;
  target_shift_name: string;
  reason: string;
  status: ShiftSwapStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

export type HolidayType = 'NATIONAL' | 'JOINT_LEAVE' | 'COMPANY';

export interface HolidayItem {
  id: string;
  date: string;
  name: string;
  type: HolidayType;
  applies_to_leave: boolean;
  applies_to_overtime: boolean;
  applies_to_workday: boolean;
  description: string | null;
  is_in_locked_period: boolean;
  locked_period_code: string | null;
  created_at: string;
  updated_at: string;
}

export type WorkdayPattern = 'FIVE_DAY' | 'SIX_DAY' | 'CUSTOM';

export interface WorkdayRuleConfig {
  pattern: WorkdayPattern;
  working_days: number[];
  standard_hours_per_day: number;
  holiday_overtime_multiplier: number;
  exclude_holidays_from_leave: boolean;
  updated_by: string;
  updated_at: string;
}

export interface LockedPeriodItem {
  period: string;
  label: string;
  locked_at: string;
  locked_by: string;
  snapshot_holiday_count: number;
  snapshot_workdays: number;
}
