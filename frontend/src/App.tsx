import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingState } from '@/components/shared';
import { LoginPage } from '@/features/auth/LoginPage';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const AccountSecurityPage = lazy(() => import('@/features/auth/AccountSecurityPage'));
const AuditLogsPage = lazy(() => import('@/features/audit/AuditLogsPage'));
const UsersPage = lazy(() => import('@/features/users/UsersPage'));
const RolesPage = lazy(() => import('@/features/roles/RolesPage'));
const PermissionsPage = lazy(() => import('@/features/roles/PermissionsPage'));
const AccessReviewsPage = lazy(() => import('@/features/security/AccessReviewsPage'));
const DataSubjectRequestsPage = lazy(() => import('@/features/security/DataSubjectRequestsPage'));
const RetentionPoliciesPage = lazy(() => import('@/features/security/RetentionPoliciesPage'));
const BreakGlassPage = lazy(() => import('@/features/security/BreakGlassPage'));
const BranchesPage = lazy(() => import('@/features/organization/BranchesPage'));
const DepartmentsPage = lazy(() => import('@/features/organization/DepartmentsPage'));
const DivisionsPage = lazy(() => import('@/features/organization/DivisionsPage'));
const PositionsPage = lazy(() => import('@/features/organization/PositionsPage'));
const JobLevelsPage = lazy(() => import('@/features/organization/JobLevelsPage'));
const OrgStructurePage = lazy(() => import('@/features/organization/OrgStructurePage'));
const OrgPlacementPage = lazy(() => import('@/features/organization/OrgPlacementPage'));
const EmployeeListPage = lazy(() => import('@/features/employees/EmployeeListPage'));
const EmployeeDetailPage = lazy(() => import('@/features/employees/EmployeeDetailPage'));
const CreateEmployeePage = lazy(() => import('@/features/employees/CreateEmployeePage'));
const EditEmployeePage = lazy(() => import('@/features/employees/EditEmployeePage'));
const EmployeePlacementPage = lazy(() => import('@/features/employees/EmployeePlacementPage'));
const EmployeeHistoryPage = lazy(() => import('@/features/employees/EmployeeHistoryPage'));
const EmployeeChangeRequestsPage = lazy(
  () => import('@/features/employees/EmployeeChangeRequestsPage')
);
const EmployeeImportPage = lazy(() => import('@/features/employees/EmployeeImportPage'));
const EmploymentContractsPage = lazy(
  () => import('@/features/employment/EmploymentContractsPage')
);
const EmploymentContractFormPage = lazy(
  () => import('@/features/employment/EmploymentContractFormPage')
);
const EmploymentTransactionsPage = lazy(
  () => import('@/features/employment/EmploymentTransactionsPage')
);
const ExpiringContractsDashboardPage = lazy(
  () => import('@/features/employment/ExpiringContractsDashboardPage')
);
const DecisionLettersPage = lazy(
  () => import('@/features/employment/DecisionLettersPage')
);
const DocumentRepositoryPage = lazy(
  () => import('@/features/documents/DocumentRepositoryPage')
);
const DocumentUploadPage = lazy(
  () => import('@/features/documents/DocumentUploadPage')
);
const DocumentCategoriesPage = lazy(
  () => import('@/features/documents/DocumentCategoriesPage')
);
const LetterTemplatesPage = lazy(
  () => import('@/features/documents/LetterTemplatesPage')
);
const GenerateLetterPage = lazy(
  () => import('@/features/documents/GenerateLetterPage')
);
const ExpiringDocumentsPage = lazy(
  () => import('@/features/documents/ExpiringDocumentsPage')
);
const AttendanceTodayPage = lazy(() => import('@/features/attendance/AttendanceTodayPage'));
const MyAttendanceRecapPage = lazy(
  () => import('@/features/attendance/MyAttendanceRecapPage')
);
const TeamAttendanceRecapPage = lazy(
  () => import('@/features/attendance/TeamAttendanceRecapPage')
);
const CompanyAttendanceRecapPage = lazy(
  () => import('@/features/attendance/CompanyAttendanceRecapPage')
);
const AttendanceCorrectionsPage = lazy(
  () => import('@/features/attendance/AttendanceCorrectionsPage')
);
const BiometricMappingPage = lazy(() => import('@/features/attendance/BiometricMappingPage'));
const AttendancePeriodLockPage = lazy(
  () => import('@/features/attendance/AttendancePeriodLockPage')
);
const ShiftDefinitionsPage = lazy(() => import('@/features/shifts/ShiftDefinitionsPage'));
const ShiftRosterPage = lazy(() => import('@/features/shifts/ShiftRosterPage'));
const ShiftSwapsPage = lazy(() => import('@/features/shifts/ShiftSwapsPage'));
const HolidayCalendarPage = lazy(() => import('@/features/shifts/HolidayCalendarPage'));
const LeavePage = lazy(() => import('@/features/leave/LeavePage'));
const OvertimePage = lazy(() => import('@/features/overtime/OvertimePage'));
const PayrollPage = lazy(() => import('@/features/payroll/PayrollPage'));
const ReimbursementPage = lazy(() => import('@/features/reimbursement/ReimbursementPage'));
const AssetsPage = lazy(() => import('@/features/assets/AssetsPage'));
const AssetHistoryPage = lazy(() => import('@/features/assets/AssetHistoryPage'));
const TasksPage = lazy(() => import('@/features/tasks/TasksPage'));
const CareerPage = lazy(() => import('@/features/career/CareerPage'));
const RecruitmentPage = lazy(() => import('@/features/recruitment/RecruitmentPage'));

function LazyRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<LoadingState label="Loading view..." />}>{children}</Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute requiredPermission="dashboard.read">
              <LazyRoute>
                <DashboardPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="organization/branches"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <BranchesPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/departments"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <DepartmentsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/divisions"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <DivisionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/positions"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <PositionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/job-levels"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <JobLevelsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/structure"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <OrgStructurePage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/placements"
          element={
            <ProtectedRoute requiredPermission="organization.read">
              <LazyRoute>
                <OrgPlacementPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="employees"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmployeeListPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/new"
          element={
            <ProtectedRoute requiredPermission="employee.create">
              <LazyRoute>
                <CreateEmployeePage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/import"
          element={
            <ProtectedRoute requiredPermission="employee.create">
              <LazyRoute>
                <EmployeeImportPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/change-requests"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmployeeChangeRequestsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/:id"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmployeeDetailPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/:id/edit"
          element={
            <ProtectedRoute requiredPermission="employee.update">
              <LazyRoute>
                <EditEmployeePage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/:id/placement"
          element={
            <ProtectedRoute requiredPermission="employee.update">
              <LazyRoute>
                <EmployeePlacementPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employees/:id/history"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmployeeHistoryPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="employment/contracts"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmploymentContractsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employment/contracts/new"
          element={
            <ProtectedRoute requiredPermission="employee.create">
              <LazyRoute>
                <EmploymentContractFormPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employment/contracts/:id/renew"
          element={
            <ProtectedRoute requiredPermission="employee.update">
              <LazyRoute>
                <EmploymentContractFormPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employment/transactions"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <EmploymentTransactionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employment/expiring"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <ExpiringContractsDashboardPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="employment/decision-letters"
          element={
            <ProtectedRoute requiredPermission="employee.read">
              <LazyRoute>
                <DecisionLettersPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="documents"
          element={
            <ProtectedRoute requiredPermission="employee_document.read">
              <LazyRoute>
                <DocumentRepositoryPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="documents/upload"
          element={
            <ProtectedRoute requiredPermission="employee_document.create">
              <LazyRoute>
                <DocumentUploadPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="documents/categories"
          element={
            <ProtectedRoute requiredPermission="employee_document.read">
              <LazyRoute>
                <DocumentCategoriesPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="documents/templates"
          element={
            <ProtectedRoute requiredPermission="employee_document.read">
              <LazyRoute>
                <LetterTemplatesPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="documents/letters"
          element={
            <ProtectedRoute requiredPermission="employee_document.read">
              <LazyRoute>
                <GenerateLetterPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="documents/expiring"
          element={
            <ProtectedRoute requiredPermission="employee_document.read">
              <LazyRoute>
                <ExpiringDocumentsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="attendance"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <AttendanceTodayPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/my-recap"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <MyAttendanceRecapPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/team"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <TeamAttendanceRecapPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/company"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <CompanyAttendanceRecapPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/corrections"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <AttendanceCorrectionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/biometric"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <BiometricMappingPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="attendance/period-lock"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <AttendancePeriodLockPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="shifts/definitions"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <ShiftDefinitionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="shifts/roster"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <ShiftRosterPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="shifts/swaps"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <ShiftSwapsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="shifts/holidays"
          element={
            <ProtectedRoute requiredPermission="attendance.read">
              <LazyRoute>
                <HolidayCalendarPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="leave"
          element={
            <ProtectedRoute requiredPermission="leave.read">
              <LazyRoute>
                <LeavePage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="overtime"
          element={
            <ProtectedRoute requiredPermission="overtime.read">
              <LazyRoute>
                <OvertimePage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="payroll"
          element={
            <ProtectedRoute requiredPermission="payroll.read">
              <LazyRoute>
                <PayrollPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="reimbursement"
          element={
            <ProtectedRoute requiredPermission="reimbursement.read">
              <LazyRoute>
                <ReimbursementPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="inventory"
          element={
            <ProtectedRoute requiredPermission="asset.read">
              <LazyRoute>
                <AssetsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="inventory/:id/history"
          element={
            <ProtectedRoute requiredPermission="asset.read">
              <LazyRoute>
                <AssetHistoryPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="tasks"
          element={
            <ProtectedRoute requiredPermission="task.read">
              <LazyRoute>
                <TasksPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="career"
          element={
            <ProtectedRoute requiredPermission="career.read">
              <LazyRoute>
                <CareerPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="recruitment"
          element={
            <ProtectedRoute requiredPermission="recruitment.read">
              <LazyRoute>
                <RecruitmentPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />

        <Route
          path="settings/users"
          element={
            <ProtectedRoute requiredPermission="user.read">
              <LazyRoute>
                <UsersPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/roles"
          element={
            <ProtectedRoute requiredPermission="role.read">
              <LazyRoute>
                <RolesPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/permissions"
          element={
            <ProtectedRoute requiredPermission="permission.read">
              <LazyRoute>
                <PermissionsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/audit-logs"
          element={
            <ProtectedRoute requiredPermission="audit.read">
              <LazyRoute>
                <AuditLogsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/access-reviews"
          element={
            <ProtectedRoute requiredPermission="role.read">
              <LazyRoute>
                <AccessReviewsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/dsar"
          element={
            <ProtectedRoute requiredPermission="audit.read">
              <LazyRoute>
                <DataSubjectRequestsPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/retention-policies"
          element={
            <ProtectedRoute requiredPermission="audit.read">
              <LazyRoute>
                <RetentionPoliciesPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="settings/break-glass"
          element={
            <ProtectedRoute requiredPermission="audit.read">
              <LazyRoute>
                <BreakGlassPage />
              </LazyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="profile"
          element={
            <LazyRoute>
              <AccountSecurityPage />
            </LazyRoute>
          }
        />
        <Route
          path="settings/security"
          element={
            <LazyRoute>
              <AccountSecurityPage />
            </LazyRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
