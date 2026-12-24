import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import EmploymentTransactionsPage from './EmploymentTransactionsPage';
import type { EmploymentTransactionItem } from '@/types/api';

const mockHasPermission = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
    permissionScope: () => 'ALL',
  }),
}));

vi.mock('@/lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  buildQueryString: (params: Record<string, unknown>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
    });
    const str = sp.toString();
    return str ? `?${str}` : '';
  },
  ApiError: class ApiError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

const SAMPLE_TX: EmploymentTransactionItem[] = [
  {
    id: 'tx-1',
    transaction_code: 'TRX-EMP-0001',
    employee_id: 'emp-2',
    employee_number: 'EMP-2023-0002',
    employee_name: 'Andi Wijaya',
    transaction_type: 'PROMOTION',
    effective_date: '2027-01-01',
    previous_employment_end_date: '2026-12-31',
    previous_branch_name: 'Jakarta HQ',
    previous_department_name: 'Engineering',
    previous_position_name: 'Senior Engineer',
    previous_job_level_name: 'L4',
    previous_employment_status: 'ACTIVE',
    new_branch_id: 'b-1',
    new_branch_name: 'Jakarta HQ',
    new_department_id: 'd-1',
    new_department_name: 'Engineering',
    new_position_id: 'p-2',
    new_position_name: 'Engineering Lead',
    new_job_level_id: 'l-5',
    new_job_level_name: 'L5',
    new_employment_status: 'ACTIVE',
    reason: 'Promosi kinerja tahunan',
    status: 'PENDING',
    submitted_by: 'Rina Kusuma',
    submitted_at: '2026-12-18T10:00:00Z',
    reviewed_by: null,
    reviewed_at: null,
    decision_notes: null,
    generated_sk_number: null,
  },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <EmploymentTransactionsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('EmploymentTransactionsPage (SCR-HR03-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockImplementation((perm: string) =>
      ['employee.read', 'employee.update', 'employee.status'].includes(perm)
    );
  });

  it('renders transactions list with effective & previous close dates (BL-03-02)', async () => {
    mockApiRequest.mockResolvedValue({
      success: true,
      data: SAMPLE_TX,
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
    });

    renderPage();
    expect(await screen.findByText('TRX-EMP-0001')).toBeInTheDocument();
    expect(screen.getByText('Andi Wijaya')).toBeInTheDocument();
    expect(screen.getByText(/Tutup lama:/i)).toBeInTheDocument();
  });

  it('approves transaction and shows automatic close/SK impact (BL-03-02 & BL-03-05)', async () => {
    const user = userEvent.setup();
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/employment/transactions/tx-1/decision' && opts?.method === 'PATCH') {
        return {
          success: true,
          data: {
            ...SAMPLE_TX[0],
            status: 'APPROVED',
            generated_sk_number: 'SK/PROM/2027/01/0104',
          },
        };
      }
      return {
        success: true,
        data: SAMPLE_TX,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Aksi TRX-EMP-0001' }));
    const approveBtn = await screen.findByRole('menuitem', { name: /Setujui/i });
    await user.click(approveBtn);

    expect(
      await screen.findByText(/Catatan employment lama ditutup otomatis/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Konfirmasi Setujui/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employment/transactions/tx-1/decision',
        expect.objectContaining({ method: 'PATCH' })
      );
    });
  });

  it('renders empty and error states', async () => {
    mockApiRequest.mockResolvedValueOnce({
      success: true,
      data: [],
      meta: { page: 1, per_page: 10, total: 0, total_pages: 1 },
    });
    const { unmount } = renderPage();
    expect(await screen.findByText(/Belum ada transaksi kepegawaian/i)).toBeInTheDocument();
    unmount();

    mockApiRequest.mockRejectedValueOnce(new Error('Failed'));
    renderPage();
    expect(await screen.findByText(/Gagal memuat transaksi kepegawaian/i)).toBeInTheDocument();
  });

  it('hides create and decision buttons for read-only role (AC-07)', async () => {
    mockHasPermission.mockImplementation((perm: string) => perm === 'employee.read');
    mockApiRequest.mockResolvedValue({
      success: true,
      data: SAMPLE_TX,
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
    });

    renderPage();
    expect(await screen.findByText('TRX-EMP-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ajukan Transaksi/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Setujui/i })).not.toBeInTheDocument();
  });
});
