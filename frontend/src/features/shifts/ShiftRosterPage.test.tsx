import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import ShiftRosterPage from './ShiftRosterPage';

const mockUseAuth = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>
          <ShiftRosterPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleRoster = [
  {
    id: 'ros-1',
    employee_id: 'emp-1',
    employee_number: 'EMP-001',
    employee_name: 'Budi Santoso',
    department_id: 'dept-1',
    department_name: 'Operations',
    branch_id: 'br-1',
    branch_name: 'Jakarta HQ',
    work_date: '2026-12-23',
    shift_id: 'shift-1',
    shift_code: 'EXT-14',
    shift_name: 'Shift Extended 14 Jam',
    start_time: '07:00',
    end_time: '22:00',
    work_hours: 14,
    shift_color: '#DC2626',
    consecutive_hours_warning: true,
    warning_message: 'Melebihi batas 12 jam kerja berturut-turut (BL-10-01).',
    is_holiday: false,
    holiday_name: null,
    period_locked: false,
    notes: null,
    updated_at: '2026-12-20T08:00:00Z',
  },
];

describe('ShiftRosterPage (SCR-HR10-02 · BL-10-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => ['attendance.read', 'attendance.update'].includes(code),
      permissionScope: () => 'DEPARTMENT',
    });
  });

  it('renders roster and enforces BL-10-01 consecutive hours warning confirmation', async () => {
    mockApiRequest.mockImplementation(
      async (path: string, opts?: { method?: string; body?: { acknowledge_warning?: boolean } }) => {
        if (path.startsWith('/shifts/roster') && opts?.method === 'POST') {
          if (!opts.body?.acknowledge_warning) {
            throw new ApiError(
              422,
              'CONSECUTIVE_HOURS_WARNING',
              'Durasi shift 14 jam melebihi batas maksimal 12 jam berturut-turut (BL-10-01).'
            );
          }
          return { success: true, data: sampleRoster[0] };
        }
        if (path.startsWith('/shifts/roster')) return { success: true, data: sampleRoster };
        if (path.startsWith('/shifts/definitions')) {
          return {
            success: true,
            data: [
              {
                id: 'shift-1',
                code: 'EXT-14',
                name: 'Shift Extended 14 Jam',
                start_time: '07:00',
                end_time: '22:00',
                work_hours: 14,
                is_active: true,
              },
            ],
          };
        }
        if (path.startsWith('/departments')) {
          return { success: true, data: [{ id: 'dept-1', department_name: 'Operations' }] };
        }
        if (path.startsWith('/employees')) {
          return { success: true, data: [{ id: 'emp-1', full_name: 'Budi Santoso', employee_number: 'EMP-001' }] };
        }
        return { success: true, data: [] };
      }
    );

    renderPage();

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText(/Melebihi batas 12 jam kerja berturut-turut/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tugaskan Shift/i }));
    fireEvent.click(document.getElementById('roster-employee') as HTMLButtonElement);
    fireEvent.click(screen.getByText(/Budi Santoso \(EMP-001\)/i));
    fireEvent.click(document.getElementById('roster-shift') as HTMLButtonElement);
    fireEvent.click(screen.getByText(/EXT-14 — Shift Extended 14 Jam/i));
    fireEvent.click(screen.getByRole('button', { name: /Simpan Penugasan/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Peringatan Batas Jam Kerja/i);
    const confirmBtn = screen.getByRole('button', { name: /Konfirmasi & Tugaskan/i });
    expect(confirmBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(confirmBtn).not.toBeDisabled();
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/shifts/roster',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({ acknowledge_warning: true }),
        })
      );
    });
  });

  it('hides assign button for OWN scope and renders empty/error states', async () => {
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => code === 'attendance.read',
      permissionScope: () => 'OWN',
    });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/shifts/roster')) return { success: true, data: [] };
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText(/Belum ada penugasan roster/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tugaskan Shift/i })).not.toBeInTheDocument();
  });

  it('renders error state when roster request fails', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/shifts/roster')) {
        throw new ApiError(500, 'SERVER_ERROR', 'Roster gagal dimuat');
      }
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText(/Gagal memuat roster shift/i)).toBeInTheDocument();
  });
});
