import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { AttendancePeriodLockPage } from './AttendancePeriodLockPage';

const mockApiRequest = vi.fn();
const mockHasPermission = vi.fn();
const mockPermissionScope = vi.fn();

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
    permissionScope: mockPermissionScope,
  }),
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>
          <AttendancePeriodLockPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AttendancePeriodLockPage (SCR-HR09-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionScope.mockReturnValue('ALL');
  });

  it('renders periods, INT-04 payroll snapshot, and locks an open period', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/attendance/periods') {
        return {
          success: true,
          data: [
            {
              period: '2026-12',
              label: 'Desember 2026',
              cutoff_date: '2026-12-25',
              status: 'OPEN',
              employee_count: 10,
              pending_correction_count: 1,
              locked_at: null,
              locked_by: null,
              payroll_dispatched_at: null,
              payroll_batch_ref: null,
            },
          ],
        };
      }
      if (path === '/attendance/periods/2026-12/payroll-snapshot') {
        return {
          success: true,
          data: [
            {
              employee_id: 'e1',
              employee_number: 'EMP-001',
              employee_name: 'Budi Santoso',
              department_name: 'Engineering',
              present_days: 20,
              late_days: 1,
              late_minutes: 15,
              early_leave_days: 0,
              absent_days: 0,
              leave_days: 0,
              total_work_hours: 160,
              prior_period_adjustments: 1,
            },
          ],
        };
      }
      if (path === '/attendance/periods/2026-12/lock' && opts?.method === 'POST') {
        return {
          success: true,
          data: {
            period: '2026-12',
            label: 'Desember 2026',
            status: 'LOCKED',
            payroll_batch_ref: 'INT04-202612-9999',
          },
        };
      }
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText('Desember 2026')).toBeInTheDocument();
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText(/1 penyesuaian/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Kunci & Kirim ke Payroll/i }));
    const confirmButtons = await screen.findAllByRole('button', { name: /Kunci & Kirim ke Payroll/i });
    fireEvent.click(confirmButtons[confirmButtons.length - 1]);

    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/attendance/periods/2026-12/lock',
        expect.objectContaining({ method: 'POST' })
      )
    );
  });

  it('denies access for non-ALL scope users', async () => {
    mockPermissionScope.mockReturnValue('OWN');
    renderPage();
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
