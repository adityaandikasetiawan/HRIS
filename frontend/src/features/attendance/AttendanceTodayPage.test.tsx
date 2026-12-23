import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import { AttendanceTodayPage } from './AttendanceTodayPage';

const mockApiRequest = vi.fn();
const mockHasPermission = vi.fn();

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
    permissionScope: () => 'OWN',
  }),
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>
          <AttendanceTodayPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const baseTodayContext = {
  date: '2026-12-23',
  active_shift: {
    shift_code: 'REG-0917',
    shift_name: 'Regular Office',
    start_time: '09:00',
    end_time: '17:00',
    grace_period_minutes: 10,
  },
  policy: {
    duplicate_window_minutes: 5,
    default_grace_period_minutes: 10,
    geofence_enabled: true,
    geofence_radius_meters: 150,
    geofence_enforcement: 'REJECT',
    require_photo_for_wfh_field: false,
    cutoff_day_of_month: 25,
    updated_by: 'Admin',
    updated_at: '2026-12-01T00:00:00Z',
  },
  record: null,
  pending_correction: null,
  is_period_locked: false,
  recent_punches: [],
};

describe('AttendanceTodayPage (SCR-HR09-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
  });

  it('renders not-clocked-in state and allows successful clock-in', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/attendance/today') return { success: true, data: baseTodayContext };
      if (path === '/attendance/clock-in' && opts?.method === 'POST') {
        return {
          success: true,
          data: { id: 'a1', clock_in: '08:50', clock_out: null, work_mode: 'WFO', status: 'PRESENT' },
        };
      }
      return { success: true, data: null };
    });

    renderPage();
    expect(await screen.findByText(/Belum Masuk/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clock In Sekarang/i }));
    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/attendance/clock-in',
        expect.objectContaining({ method: 'POST' })
      )
    );
  });

  it('shows duplicate punch rejection error (BL-09-01) and pending correction notice', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/attendance/today') {
        return {
          success: true,
          data: {
            ...baseTodayContext,
            pending_correction: {
              id: 'c1',
              requested_clock_in: '08:50',
              requested_clock_out: '17:00',
              status: 'PENDING',
            },
          },
        };
      }
      if (path === '/attendance/clock-in') {
        throw new ApiError(409, 'DUPLICATE_PUNCH', 'Catatan masuk ganda terdeteksi (BL-09-01).');
      }
      return { success: true, data: null };
    });

    renderPage();
    expect(await screen.findByText(/Koreksi kehadiran hari ini menunggu persetujuan/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clock In Sekarang/i }));
    expect(await screen.findByText(/Pencatatan Ditolak/i)).toBeInTheDocument();
  });

  it('hides clock-in actions when user lacks attendance.create permission', async () => {
    mockHasPermission.mockImplementation((code: string) => code !== 'attendance.create');
    mockApiRequest.mockResolvedValue({ success: true, data: baseTodayContext });

    renderPage();
    expect(await screen.findByText(/Mode baca saja/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Clock In Sekarang/i })).not.toBeInTheDocument();
  });

  it('shows error state when API fails', async () => {
    mockApiRequest.mockRejectedValue(new ApiError(500, 'SERVER_ERROR', 'Gagal'));
    renderPage();
    expect(await screen.findByRole('button', { name: /Try Again|Retry|Coba Lagi/i })).toBeInTheDocument();
  });
});
