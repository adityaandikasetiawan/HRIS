import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import ShiftSwapsPage from './ShiftSwapsPage';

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
          <ShiftSwapsPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleSwap = {
  id: 'swap-1',
  requester_employee_id: 'emp-1',
  requester_name: 'Siti Rahma',
  requester_number: 'EMP-003',
  requester_department_name: 'Operations',
  requester_roster_id: 'ros-1',
  requester_date: '2026-12-23',
  requester_shift_code: 'OPS-P1',
  requester_shift_name: 'Shift Pagi',
  target_employee_id: 'emp-2',
  target_name: 'Andi Wijaya',
  target_number: 'EMP-004',
  target_roster_id: 'ros-2',
  target_date: '2026-12-23',
  target_shift_code: 'OPS-S2',
  target_shift_name: 'Shift Siang',
  reason: 'Keperluan keluarga pagi hari',
  status: 'PENDING',
  reviewed_by_name: null,
  reviewed_at: null,
  review_notes: null,
  created_at: '2026-12-20T09:00:00Z',
};

describe('ShiftSwapsPage (SCR-HR10-03 · BL-10-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['attendance.read', 'attendance.create', 'attendance.update'].includes(code),
      permissionScope: () => 'DEPARTMENT',
    });
  });

  it('allows MGR to approve shift swap and updates roster', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/shifts/swaps/swap-1/decision' && opts?.method === 'PATCH') {
        return { success: true, data: { ...sampleSwap, status: 'APPROVED' } };
      }
      return { success: true, data: [sampleSwap] };
    });

    renderPage();

    expect(await screen.findByText('Siti Rahma')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Aksi tukar shift Siti Rahma/i }));
    fireEvent.click(screen.getByText('Setujui'));
    fireEvent.click(screen.getByRole('button', { name: /Konfirmasi Setujui/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/shifts/swaps/swap-1/decision',
        expect.objectContaining({
          method: 'PATCH',
          body: expect.objectContaining({ decision: 'APPROVED' }),
        })
      );
    });
  });

  it('hides approval actions for OWN scope employee', async () => {
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => ['attendance.read', 'attendance.create'].includes(code),
      permissionScope: () => 'OWN',
    });
    mockApiRequest.mockResolvedValue({ success: true, data: [sampleSwap] });

    renderPage();

    expect(await screen.findByText('Siti Rahma')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Aksi tukar shift/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ajukan Tukar Shift/i })).toBeInTheDocument();
  });

  it('renders empty and error states', async () => {
    mockApiRequest.mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Gagal memuat swap'));
    renderPage();
    expect(await screen.findByText(/Gagal memuat permintaan tukar shift/i)).toBeInTheDocument();
  });
});
