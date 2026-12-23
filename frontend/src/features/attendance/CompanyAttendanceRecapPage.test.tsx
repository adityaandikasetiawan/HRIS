import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { CompanyAttendanceRecapPage } from './CompanyAttendanceRecapPage';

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
          <CompanyAttendanceRecapPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CompanyAttendanceRecapPage (SCR-HR09-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionScope.mockReturnValue('ALL');
  });

  it('renders company recap and updates attendance policy', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/attendance/company-recap')) {
        return {
          success: true,
          data: [
            {
              employee_id: 'e1',
              employee_number: 'EMP-001',
              employee_name: 'Siti Rahayu',
              department_id: 'd1',
              department_name: 'HR',
              branch_name: 'Jakarta HQ',
              position_name: 'HR Manager',
              present_days: 20,
              late_days: 0,
              early_leave_days: 0,
              leave_days: 0,
              absent_days: 0,
              total_late_minutes: 0,
              total_early_leave_minutes: 0,
              total_work_hours: 160,
              out_of_geofence_count: 0,
              pending_corrections: 0,
            },
          ],
        };
      }
      if (path === '/attendance/policy' && (!opts?.method || opts.method === 'GET')) {
        return {
          success: true,
          data: {
            duplicate_window_minutes: 5,
            default_grace_period_minutes: 10,
            geofence_enabled: true,
            geofence_radius_meters: 150,
            geofence_enforcement: 'REJECT',
            require_photo_for_wfh_field: false,
            cutoff_day_of_month: 25,
            updated_by: 'Super Admin',
            updated_at: '2026-12-01T00:00:00Z',
          },
        };
      }
      if (path === '/attendance/policy' && opts?.method === 'PUT') {
        return { success: true, data: {} };
      }
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText('Siti Rahayu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Kebijakan Absensi/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Simpan Kebijakan/i }));
    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/attendance/policy',
        expect.objectContaining({ method: 'PUT' })
      )
    );
  });

  it('denies access when scope is not ALL', async () => {
    mockPermissionScope.mockReturnValue('DEPARTMENT');
    renderPage();
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
