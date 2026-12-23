import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import HolidayCalendarPage from './HolidayCalendarPage';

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
          <HolidayCalendarPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleHolidays = [
  {
    id: 'hol-locked',
    date: '2026-11-10',
    name: 'Hari Pahlawan',
    type: 'COMPANY',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Periode terkunci',
    is_in_locked_period: true,
    locked_period_code: '2026-11',
    created_at: '2026-10-01T08:00:00Z',
    updated_at: '2026-10-01T08:00:00Z',
  },
  {
    id: 'hol-open',
    date: '2026-12-25',
    name: 'Hari Raya Natal',
    type: 'NATIONAL',
    applies_to_leave: true,
    applies_to_overtime: true,
    applies_to_workday: true,
    description: 'Libur Nasional',
    is_in_locked_period: false,
    locked_period_code: null,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z',
  },
];

const sampleRules = {
  pattern: 'FIVE_DAY',
  working_days: [1, 2, 3, 4, 5],
  standard_hours_per_day: 8,
  holiday_overtime_multiplier: 3,
  exclude_holidays_from_leave: true,
  updated_by: 'HR Manager',
  updated_at: '2026-11-01T08:00:00Z',
};

const sampleLocked = [
  {
    period: '2026-11',
    label: 'November 2026',
    locked_at: '2026-12-01T09:00:00Z',
    locked_by: 'HR Manager',
    snapshot_holiday_count: 1,
    snapshot_workdays: 20,
  },
];

describe('HolidayCalendarPage (SCR-HR10-04 · BL-10-03 & BL-10-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => ['attendance.read', 'attendance.update'].includes(code),
      permissionScope: () => 'ALL',
    });
  });

  it('renders holidays, workday rules, locked period protection, and creates a new holiday', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/shifts/workday-rules') return { success: true, data: sampleRules };
      if (path === '/shifts/locked-periods') return { success: true, data: sampleLocked };
      if (path === '/shifts/holidays' && opts?.method === 'POST') {
        return { success: true, data: { ...sampleHolidays[1], id: 'hol-new', name: 'Libur Akhir Tahun' } };
      }
      return { success: true, data: sampleHolidays };
    });

    renderPage();

    expect(await screen.findByText('Hari Raya Natal')).toBeInTheDocument();
    expect(screen.getByText(/Aturan Hari Kerja & Dasar Perhitungan/i)).toBeInTheDocument();
    expect(screen.getByText(/Proteksi Periode Terkunci/i)).toBeInTheDocument();
    expect(screen.getByText(/Dilindungi \(Terkunci\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tambah Hari Libur/i }));
    fireEvent.change(screen.getByLabelText(/Nama Hari Libur/i), {
      target: { value: 'Libur Akhir Tahun' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/shifts/holidays',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('hides management buttons for non-ALL scope users and shows empty state', async () => {
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => code === 'attendance.read',
      permissionScope: () => 'OWN',
    });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/shifts/workday-rules') return { success: true, data: sampleRules };
      if (path === '/shifts/locked-periods') return { success: true, data: [] };
      return { success: true, data: [] };
    });

    renderPage();

    expect(await screen.findByText(/Belum ada hari libur terdaftar/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tambah Hari Libur/i })).not.toBeInTheDocument();
  });

  it('shows error state when holiday API fails', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/shifts/workday-rules') return { success: true, data: sampleRules };
      if (path === '/shifts/locked-periods') return { success: true, data: [] };
      throw new ApiError(500, 'SERVER_ERROR', 'Gagal mengambil kalender');
    });

    renderPage();
    expect(await screen.findByText(/Gagal memuat kalender libur/i)).toBeInTheDocument();
  });
});
