import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import DecisionLettersPage from './DecisionLettersPage';
import type { DecisionLetterFormatConfig, DecisionLetterItem } from '@/types/api';

const mockHasPermission = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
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
  ApiError: class ApiError extends Error {},
}));

const SAMPLE_FORMAT: DecisionLetterFormatConfig = {
  pattern: 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}',
  next_sequence: 104,
  sample_preview: 'SK/PROM/2026/12/0104',
  updated_at: '2026-12-01T08:00:00Z',
  updated_by: 'Super Admin',
};

const SAMPLE_LETTERS: DecisionLetterItem[] = [
  {
    id: 'sk-102',
    sk_number: 'SK/MUT/2026/12/0102',
    letter_type: 'MUTATION',
    title: 'Surat Keputusan Mutasi Cabang — Siti Rahma',
    employee_id: 'emp-3',
    employee_number: 'EMP-2023-0003',
    employee_name: 'Siti Rahma',
    department_name: 'Operations',
    position_name: 'Regional Operations Coordinator',
    source_reference: 'TRX-EMP-0002',
    effective_date: '2026-12-01',
    issued_date: '2026-11-20',
    signatory_name: 'Rina Kusuma',
    signatory_title: 'VP Human Resources',
    status: 'ISSUED',
    summary: 'Mutasi cabang Jakarta ke Bandung.',
    created_by: 'Super Admin',
    created_at: '2026-11-20T14:30:00Z',
  },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <DecisionLettersPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('DecisionLettersPage (SCR-HR03-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockImplementation((perm: string) =>
      ['employee.read', 'employee.update', 'organization.update'].includes(perm)
    );
  });

  it('renders SK list and locks auto-generated SK number input in issue dialog (BL-03-05)', async () => {
    const user = userEvent.setup();
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employment/decision-letters/format') {
        return { success: true, data: SAMPLE_FORMAT };
      }
      if (path.startsWith('/employees')) {
        return { success: true, data: [] };
      }
      return {
        success: true,
        data: SAMPLE_LETTERS,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();
    expect(await screen.findByText('SK/MUT/2026/12/0102')).toBeInTheDocument();
    expect(screen.getByText('SK/{TYPE}/{YYYY}/{MM}/{SEQ}')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Terbitkan SK/i }));

    const skNumberInput = await screen.findByLabelText('Nomor SK Otomatis');
    expect(skNumberInput).toBeDisabled();
    expect(skNumberInput).toHaveAttribute('readonly');
    expect(skNumberInput).toHaveValue('SK/PROM/2026/12/0104');
  });

  it('renders empty and error states', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employment/decision-letters/format') {
        return { success: true, data: SAMPLE_FORMAT };
      }
      return {
        success: true,
        data: [],
        meta: { page: 1, per_page: 10, total: 0, total_pages: 1 },
      };
    });
    const { unmount } = renderPage();
    expect(await screen.findByText(/Belum ada Surat Keputusan/i)).toBeInTheDocument();
    unmount();

    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employment/decision-letters/format') {
        return { success: true, data: SAMPLE_FORMAT };
      }
      throw new Error('Failed');
    });
    renderPage();
    expect(await screen.findByText(/Gagal memuat Surat Keputusan/i)).toBeInTheDocument();
  });

  it('hides issue SK and format configuration buttons for read-only role (AC-07)', async () => {
    mockHasPermission.mockImplementation((perm: string) => perm === 'employee.read');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employment/decision-letters/format') {
        return { success: true, data: SAMPLE_FORMAT };
      }
      return {
        success: true,
        data: SAMPLE_LETTERS,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();
    expect(await screen.findByText('SK/MUT/2026/12/0102')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Terbitkan SK/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Format Nomor SK/i })).not.toBeInTheDocument();
  });
});
