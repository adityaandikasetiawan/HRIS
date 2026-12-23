import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { MyAttendanceRecapPage } from './MyAttendanceRecapPage';

const mockApiRequest = vi.fn();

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
        <MyAttendanceRecapPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('MyAttendanceRecapPage (SCR-HR09-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders personal recap records with lateness, geofence, and original vs effective values', async () => {
    mockApiRequest.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'r1',
          attendance_date: '2026-12-22',
          shift_name: 'Regular Office (09:00–17:00)',
          clock_in: '09:20',
          clock_out: '17:00',
          original_clock_in: '09:30',
          original_clock_out: '17:00',
          work_hours: 7.7,
          late_minutes: 10,
          early_leave_minutes: 0,
          status: 'LATE',
          work_mode: 'WFO',
          source: 'WEB_PWA',
          geofence_status: 'OUT_OF_RADIUS',
          has_pending_correction: true,
          is_period_locked: false,
        },
      ],
    });

    renderPage();
    expect(await screen.findByText(/Luar Radius/i)).toBeInTheDocument();
    expect(screen.getByText(/Koreksi Pending/i)).toBeInTheDocument();
    expect(screen.getByText(/Asli: 09:30 → 17:00/i)).toBeInTheDocument();
  });

  it('renders empty state when no attendance records exist', async () => {
    mockApiRequest.mockResolvedValue({ success: true, data: [] });
    renderPage();
    expect(await screen.findByText(/Belum ada catatan kehadiran/i)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    mockApiRequest.mockRejectedValue(new ApiError(500, 'SERVER_ERROR', 'Error'));
    renderPage();
    expect(await screen.findByRole('button', { name: /Try Again|Retry|Coba Lagi/i })).toBeInTheDocument();
  });
});
