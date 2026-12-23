import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/toast';
import { EmployeeChangeRequestsPage } from './EmployeeChangeRequestsPage';

const mockHasPermission = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
  }),
}));

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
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
          <EmployeeChangeRequestsPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const pendingItem = {
  id: 'cr-1',
  employee_id: 'emp-1',
  employee_number: 'EMP-0006',
  employee_name: 'Dimas Pratama',
  field_name: 'bank_account',
  field_label: 'Rekening Bank',
  old_value: 'BCA · 1230004567',
  new_value: 'Mandiri · 1300099887766',
  effective_date: '2026-12-25',
  apply_status: 'PENDING_APPROVAL',
  status: 'PENDING',
  reason: 'Ganti rekening payroll',
  requested_by: 'u-1',
  requested_by_name: 'Dimas Pratama',
  reviewed_by: null,
  reviewed_by_name: null,
  reviewed_at: null,
  review_notes: null,
  created_at: '2026-12-22T09:15:00Z',
};

describe('EmployeeChangeRequestsPage (SCR-HR01-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
  });

  it('renders pending sensitive change requests and approves via HRM action (BL-01-02)', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.includes('/decision') && opts?.method === 'PATCH') {
        return {
          success: true,
          data: { ...pendingItem, status: 'APPROVED', apply_status: 'SCHEDULED' },
        };
      }
      return { success: true, data: [pendingItem] };
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Dimas Pratama')).toBeInTheDocument();
    expect(screen.getByText('Rekening Bank')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Approve$/i }));
    await user.type(screen.getByLabelText(/Catatan Reviewer/i), 'Terverifikasi');
    await user.click(screen.getByRole('button', { name: /Konfirmasi Setujui/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employees/change-requests/cr-1/decision',
        expect.objectContaining({
          method: 'PATCH',
          body: { decision: 'APPROVED', review_notes: 'Terverifikasi' },
        })
      );
    });
  });

  it('renders empty state when queue is empty', async () => {
    mockApiRequest.mockResolvedValue({ success: true, data: [] });
    renderPage();
    expect(await screen.findByText(/Tidak ada antrean perubahan data/i)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    mockApiRequest.mockRejectedValue(new Error('Queue error'));
    renderPage();
    expect(await screen.findByText(/Unable to load data/i)).toBeInTheDocument();
  });

  it('hides Approve and Reject buttons when user lacks employee.update permission', async () => {
    mockHasPermission.mockImplementation((p: string) => p === 'employee.read');
    mockApiRequest.mockResolvedValue({ success: true, data: [pendingItem] });
    renderPage();
    expect(await screen.findByText('Dimas Pratama')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Approve$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reject$/i })).not.toBeInTheDocument();
  });
});
