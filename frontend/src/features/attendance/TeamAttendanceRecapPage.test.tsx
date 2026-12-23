import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { TeamAttendanceRecapPage } from './TeamAttendanceRecapPage';

const mockApiRequest = vi.fn();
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
    hasPermission: () => true,
    permissionScope: mockPermissionScope,
  }),
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <TeamAttendanceRecapPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('TeamAttendanceRecapPage (SCR-HR09-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPermissionScope.mockReturnValue('DEPARTMENT');
  });

  it('renders team attendance recap rows for Manager (DEPARTMENT scope)', async () => {
    mockApiRequest.mockResolvedValue({
      success: true,
      data: [
        {
          employee_id: 'e1',
          employee_number: 'EMP-001',
          employee_name: 'Budi Santoso',
          department_id: 'd1',
          department_name: 'Engineering',
          branch_name: 'HQ',
          position_name: 'Engineer',
          present_days: 18,
          late_days: 2,
          early_leave_days: 0,
          leave_days: 1,
          absent_days: 0,
          total_late_minutes: 25,
          total_early_leave_minutes: 0,
          total_work_hours: 158.5,
          out_of_geofence_count: 1,
          pending_corrections: 1,
        },
      ],
    });

    renderPage();
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText(/1 Luar Radius/i)).toBeInTheDocument();
  });

  it('blocks access for Employee (OWN scope)', async () => {
    mockPermissionScope.mockReturnValue('OWN');
    renderPage();
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });

  it('renders empty state and error state', async () => {
    mockApiRequest.mockResolvedValueOnce({ success: true, data: [] });
    const { unmount } = renderPage();
    expect(await screen.findByText(/Tidak ada data rekap tim/i)).toBeInTheDocument();
    unmount();

    mockApiRequest.mockRejectedValueOnce(new ApiError(500, 'ERR', 'Fail'));
    renderPage();
    expect(await screen.findByRole('button', { name: /Try Again|Retry|Coba Lagi/i })).toBeInTheDocument();
  });
});
