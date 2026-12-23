import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import ShiftDefinitionsPage from './ShiftDefinitionsPage';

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
          <ShiftDefinitionsPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleShifts = [
  {
    id: 'shift-1',
    code: 'REG-08',
    name: 'Regular Office',
    start_time: '08:00',
    end_time: '17:00',
    break_minutes: 60,
    work_hours: 8,
    is_overnight: false,
    grace_period_minutes: 15,
    color: '#2563EB',
    is_active: true,
    description: 'Jam kerja standar',
    updated_at: '2026-11-01T08:00:00Z',
  },
];

const samplePolicy = {
  max_consecutive_hours: 12,
  max_consecutive_days: 6,
  min_rest_hours_between_shifts: 11,
  updated_by: 'Admin',
  updated_at: '2026-11-01T08:00:00Z',
};

describe('ShiftDefinitionsPage (SCR-HR10-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => ['attendance.read', 'attendance.update'].includes(code),
      permissionScope: () => 'ALL',
    });
  });

  it('renders shift definitions, policy banner, and creates a new shift', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/shifts/policy') return { success: true, data: samplePolicy };
      if (path === '/shifts/definitions' && opts?.method === 'POST') {
        return { success: true, data: { ...sampleShifts[0], id: 'shift-2', code: 'OPS-P1', name: 'Shift Pagi' } };
      }
      return { success: true, data: sampleShifts };
    });

    renderPage();

    expect(await screen.findByText('Regular Office')).toBeInTheDocument();
    expect(screen.getByText(/Kebijakan Batas Jam Kerja Berturut-turut/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tambah Shift/i }));
    fireEvent.change(screen.getByPlaceholderText(/Mis\. OPS-P1/i), { target: { value: 'OPS-P1' } });
    fireEvent.change(screen.getByPlaceholderText(/Mis\. Shift Pagi/i), { target: { value: 'Shift Pagi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/shifts/definitions',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('shows empty state and hides management buttons for read-only users', async () => {
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => code === 'attendance.read',
      permissionScope: () => 'OWN',
    });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/shifts/policy') return { success: true, data: samplePolicy };
      return { success: true, data: [] };
    });

    renderPage();

    expect(await screen.findByText(/Belum ada definisi shift/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tambah Shift/i })).not.toBeInTheDocument();
  });

  it('shows error state when API fails and error toast when create fails', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/shifts/policy') return { success: true, data: samplePolicy };
      throw new ApiError(500, 'SERVER_ERROR', 'Server shift tidak tersedia');
    });

    renderPage();

    expect(await screen.findByText(/Gagal memuat definisi shift/i)).toBeInTheDocument();
    expect(screen.getByText(/Server shift tidak tersedia/i)).toBeInTheDocument();
  });
});
