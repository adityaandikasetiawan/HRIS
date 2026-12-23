import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { AccountSecurityPage } from '@/features/auth/AccountSecurityPage';
import { UsersPage } from '@/features/users/UsersPage';
import { RolesPage } from '@/features/roles/RolesPage';
import { AuditLogsPage } from '@/features/audit/AuditLogsPage';
import { AccessReviewsPage } from './AccessReviewsPage';
import { DataSubjectRequestsPage } from './DataSubjectRequestsPage';
import { RetentionPoliciesPage } from './RetentionPoliciesPage';
import { BreakGlassPage } from './BreakGlassPage';

const mockUseAuth = vi.fn();
const mockApiRequest = vi.fn();
const mockApiDownload = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
    apiDownload: (...args: unknown[]) => mockApiDownload(...args),
  };
});

function renderPage(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function makeAuth(permissions: string[], userId = 'admin-1') {
  return {
    user: {
      id: userId,
      email: 'admin@company.local',
      full_name: 'System Super Admin',
      is_active: true,
      employee_id: null,
      department_id: null,
      roles: [{ id: 'r1', code: 'SUPER_ADMIN', name: 'Super Admin' }],
      permissions: permissions.map((code) => ({ code, data_scope: 'ALL' as const })),
    },
    isAuthenticated: true,
    isLoading: false,
    hasPermission: (code: string) => permissions.includes(code),
    permissionScope: (code: string) => (permissions.includes(code) ? 'ALL' : null),
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  };
}

describe('HRS-193 Security & Administration Screens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AccountSecurityPage: renders MFA status and completes TOTP enrollment', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(makeAuth(['dashboard.read']));
    let mfaEnabled = false;
    mockApiRequest.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (path === '/auth/sessions') {
        return { success: true, data: [] };
      }
      if (path === '/security/mfa/status') {
        return {
          success: true,
          data: {
            enabled: mfaEnabled,
            required_by_policy: true,
            method: mfaEnabled ? 'TOTP' : null,
            enrolled_at: mfaEnabled ? '2026-12-23T08:00:00Z' : null,
            recovery_codes_remaining: mfaEnabled ? 6 : 0,
          },
        };
      }
      if (path === '/security/mfa/enroll' && init?.method === 'POST') {
        return {
          success: true,
          data: {
            secret: 'JBSWY3DPEHPK3PXP',
            otpauth_uri: 'otpauth://totp/HRIS:admin',
            recovery_codes: ['HRIS-1111-AA', 'HRIS-2222-BB'],
          },
        };
      }
      if (path === '/security/mfa/verify' && init?.method === 'POST') {
        mfaEnabled = true;
        return { success: true, data: { enabled: true } };
      }
      return { success: true, data: [] };
    });

    renderPage(<AccountSecurityPage />);
    await user.click(screen.getByRole('tab', { name: /Security/i }));

    expect(await screen.findByText(/Required by Policy \(BL-39-02\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Enable MFA/i }));

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Verification Code/i), '123456');
    await user.click(screen.getByRole('button', { name: /Verify & Activate MFA/i }));

    expect(await screen.findByText(/Authenticator App \(TOTP\) is active/i)).toBeInTheDocument();
  });

  it('UsersPage: renders users with Last Login and hides actions for read-only users', async () => {
    mockUseAuth.mockReturnValue(makeAuth(['user.read']));
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/users')) {
        return {
          success: true,
          data: [
            {
              id: 'u-1',
              email: 'nadia@company.local',
              full_name: 'Nadia Kusuma',
              is_active: true,
              last_login_at: '2026-12-22T08:15:00Z',
              created_at: '2026-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              roles: [{ id: 'r2', code: 'HR_MANAGER', name: 'HR Manager' }],
              employee_id: null,
              employee_number: 'EMP-001',
            },
          ],
          meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
        };
      }
      return { success: true, data: [] };
    });

    renderPage(<UsersPage />);
    expect(await screen.findByText('Nadia Kusuma')).toBeInTheDocument();
    expect(screen.getByText('Last Login')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New User/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit/i })).not.toBeInTheDocument();
  });

  it('RolesPage & AuditLogsPage: renders empty and error states cleanly', async () => {
    mockUseAuth.mockReturnValue(makeAuth(['role.read', 'audit.read']));
    mockApiRequest.mockResolvedValueOnce({ success: true, data: [] });

    renderPage(<RolesPage />);
    expect(await screen.findByText('No roles found')).toBeInTheDocument();

    mockApiRequest.mockRejectedValueOnce(new Error('Network down'));
    renderPage(<AuditLogsPage />);
    expect(await screen.findByText(/Unable to load data/i)).toBeInTheDocument();
  });

  it('AccessReviewsPage: certifies pending access review and gates mutations by role.update', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(makeAuth(['role.read', 'role.update']));
    mockApiRequest.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (path.startsWith('/security/access-reviews') && !init?.method) {
        return {
          success: true,
          data: [
            {
              id: 'rev-1',
              cycle_name: 'Q4 2026 Review',
              user_id: 'u-2',
              user_name: 'Budi Santoso',
              user_email: 'budi@company.local',
              role_codes: ['DEPARTMENT_MANAGER'],
              department_name: 'Engineering',
              last_login_at: null,
              status: 'PENDING',
              reviewer_name: null,
              reviewed_at: null,
              decision_notes: null,
              due_date: '2026-12-31',
            },
          ],
        };
      }
      if (path === '/security/access-reviews/rev-1/decision' && init?.method === 'PATCH') {
        return { success: true, data: { id: 'rev-1', status: 'CERTIFIED' } };
      }
      return { success: true, data: [] };
    });

    renderPage(<AccessReviewsPage />);
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Certify/i }));
    await user.type(screen.getByLabelText(/Audit Justification Notes/i), 'Verified role scope');
    await user.click(screen.getByRole('button', { name: /Confirm Decision/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/security/access-reviews/rev-1/decision',
        expect.objectContaining({ method: 'PATCH' })
      );
    });
  });

  it('DataSubjectRequestsPage: displays Legal Hold indicator and hides Log Request for read-only', async () => {
    mockUseAuth.mockReturnValue(makeAuth(['audit.read']));
    mockApiRequest.mockResolvedValueOnce({
      success: true,
      data: [
        {
          id: 'dsar-1',
          request_code: 'DSAR-2026-002',
          subject_name: 'Hendra Gunawan',
          subject_email: 'hendra@company.local',
          employee_number: 'EMP-009',
          request_type: 'ERASURE',
          status: 'SUBMITTED',
          reason: 'Erasure request',
          legal_hold_blocked: true,
          submitted_at: '2026-12-20T11:00:00Z',
          sla_due_date: '2027-01-03',
          resolved_at: null,
          handler_name: null,
          resolution_notes: null,
        },
      ],
    });

    renderPage(<DataSubjectRequestsPage />);
    expect(await screen.findByText('DSAR-2026-002')).toBeInTheDocument();
    expect(screen.getByText('Legal Hold')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Log Request/i })).not.toBeInTheDocument();
  });

  it('RetentionPoliciesPage: renders policies with Legal Hold pause state', async () => {
    mockUseAuth.mockReturnValue(makeAuth(['audit.read', 'role.update']));
    mockApiRequest.mockResolvedValueOnce({
      success: true,
      data: [
        {
          id: 'ret-1',
          policy_code: 'RET-EMP-OFFBOARD',
          data_category: 'Offboarded Employee Files',
          retention_months: 60,
          action: 'PURGE',
          schedule: 'MONTHLY',
          legal_basis: 'Company Policy',
          is_active: true,
          legal_hold: true,
          legal_hold_reason: 'Audit Q4',
          last_run_at: null,
          next_run_at: '2027-01-01T00:00:00Z',
          updated_at: '2026-12-10T00:00:00Z',
        },
      ],
    });

    renderPage(<RetentionPoliciesPage />);
    expect(await screen.findByText('Offboarded Employee Files')).toBeInTheDocument();
    expect(screen.getByText(/Paused \(Legal Hold\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Configure/i })).toBeInTheDocument();
  });

  it('BreakGlassPage: enforces maker-checker (disables self-approval) and allows approving others', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(makeAuth(['audit.read', 'role.update', 'user.update'], 'admin-1'));
    mockApiRequest.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (path.startsWith('/security/break-glass') && !init?.method) {
        return {
          success: true,
          data: [
            {
              id: 'bg-self',
              incident_ticket: 'INC-SELF-01',
              requester_id: 'admin-1',
              requester_name: 'System Super Admin',
              requester_email: 'admin@company.local',
              target_scope: 'Payroll Override',
              reason: 'Self request',
              duration_hours: 2,
              status: 'PENDING_APPROVAL',
              approver_name: null,
              approved_at: null,
              expires_at: null,
              revoked_at: null,
              revoke_reason: null,
              audit_tag: 'BG-INC-SELF-01',
              created_at: '2026-12-22T07:00:00Z',
            },
            {
              id: 'bg-other',
              incident_ticket: 'INC-OTHER-02',
              requester_id: 'hr-2',
              requester_name: 'Nadia Kusuma',
              requester_email: 'nadia@company.local',
              target_scope: 'Tax Override',
              reason: 'Other request',
              duration_hours: 1,
              status: 'PENDING_APPROVAL',
              approver_name: null,
              approved_at: null,
              expires_at: null,
              revoked_at: null,
              revoke_reason: null,
              audit_tag: 'BG-INC-OTHER-02',
              created_at: '2026-12-22T08:00:00Z',
            },
          ],
        };
      }
      if (path === '/security/break-glass/bg-other/approve' && init?.method === 'PATCH') {
        return { success: true, data: { id: 'bg-other', status: 'ACTIVE' } };
      }
      return { success: true, data: [] };
    });

    renderPage(<BreakGlassPage />);
    expect(await screen.findByText('INC-SELF-01')).toBeInTheDocument();

    const approveButtons = screen.getAllByRole('button', { name: /Approve/i });
    expect(approveButtons[0]).toBeDisabled();
    expect(approveButtons[1]).toBeEnabled();

    await user.click(approveButtons[1]!);
    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/security/break-glass/bg-other/approve', {
        method: 'PATCH',
      });
    });
  });
});
