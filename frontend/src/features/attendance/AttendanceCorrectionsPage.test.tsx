import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { AttendanceCorrectionsPage } from './AttendanceCorrectionsPage';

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
          <AttendanceCorrectionsPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AttendanceCorrectionsPage (SCR-HR09-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionScope.mockReturnValue('ALL');
  });

  it('displays original vs proposed values (BL-09-04), locked-period BRL-03 badge, and allows approval', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/attendance/corrections') && (!opts?.method || opts.method === 'GET')) {
        return {
          success: true,
          data: [
            {
              id: 'c1',
              employee_id: 'e1',
              employee_number: 'EMP-001',
              employee_name: 'Budi Santoso',
              department_id: 'd1',
              department_name: 'Engineering',
              attendance_date: '2026-11-18',
              original_clock_in: '09:30',
              original_clock_out: null,
              requested_clock_in: '08:50',
              requested_clock_out: '17:15',
              effective_clock_in: '09:30',
              effective_clock_out: null,
              work_mode: 'WFO',
              reason: 'Lupa clock out',
              attachment_name: null,
              status: 'PENDING',
              is_locked_period_adjustment: true,
              adjustment_target_period: '2026-12',
              reviewed_by_name: null,
              reviewed_at: null,
              review_notes: null,
              created_at: '2026-12-01T00:00:00Z',
            },
          ],
        };
      }
      if (path === '/attendance/corrections/c1/decision' && opts?.method === 'PATCH') {
        return {
          success: true,
          data: { status: 'APPROVED', is_locked_period_adjustment: true, adjustment_target_period: '2026-12' },
        };
      }
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText(/Asli: 09:30 → --:--/i)).toBeInTheDocument();
    expect(screen.getByText(/Penyesuaian Periode 2026-12/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Setujui$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Konfirmasi/i }));
    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/attendance/corrections/c1/decision',
        expect.objectContaining({ method: 'PATCH' })
      )
    );
  });

  it('hides approve/reject buttons for Employee (OWN scope)', async () => {
    mockPermissionScope.mockReturnValue('OWN');
    mockApiRequest.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'c1',
          employee_id: 'e1',
          employee_number: 'EMP-001',
          employee_name: 'Budi Santoso',
          department_id: 'd1',
          department_name: 'Engineering',
          attendance_date: '2026-12-22',
          original_clock_in: '09:00',
          original_clock_out: null,
          requested_clock_in: '09:00',
          requested_clock_out: '17:00',
          effective_clock_in: '09:00',
          effective_clock_out: null,
          work_mode: 'WFO',
          reason: 'Lupa clock out',
          attachment_name: null,
          status: 'PENDING',
          is_locked_period_adjustment: false,
          adjustment_target_period: null,
          reviewed_by_name: null,
          reviewed_at: null,
          review_notes: null,
          created_at: '2026-12-22T10:00:00Z',
        },
      ],
    });

    renderPage();
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Setujui$/i })).not.toBeInTheDocument();
  });
});
