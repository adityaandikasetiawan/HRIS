import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import EmploymentContractsPage from './EmploymentContractsPage';
import type { ContractPolicyVersion, EmploymentContractRecord } from '@/types/api';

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

const SAMPLE_CONTRACTS: EmploymentContractRecord[] = [
  {
    id: 'ec-1',
    contract_number: 'PKWT-2026-014',
    employee_id: 'emp-1',
    employee_number: 'EMP-2024-0004',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    position_name: 'Backend Engineer',
    branch_name: 'Jakarta HQ',
    contract_type: 'PKWT',
    employment_type: 'CONTRACT',
    start_date: '2026-01-05',
    end_date: '2027-01-04',
    probation_end_date: null,
    duration_months: 12,
    extension_sequence: 1,
    parent_contract_id: 'ec-0',
    status: 'EXPIRING',
    policy_version: 'v2026.2',
    policy_warnings: [],
    days_until_expiry: 12,
    reminder_tier_sent: 30,
    notes: null,
    created_at: '2026-01-05T08:00:00Z',
    updated_at: '2026-11-23T08:00:00Z',
  },
];

const SAMPLE_POLICIES: ContractPolicyVersion[] = [
  {
    id: 'pol-1',
    version: 'v2026.2',
    effective_date: '2026-07-01',
    is_active: true,
    updated_by: 'Super Admin',
    updated_at: '2026-11-15T09:00:00Z',
    rules: [
      {
        contract_type: 'PKWT',
        max_duration_months: 24,
        max_extensions: 2,
        probation_max_months: 0,
        enforcement_mode: 'BLOCK',
        notes: 'PKWT tanpa probation',
      },
    ],
    regulatory_parameters: [
      {
        key: 'uu27_2026_pkwt_max_total_months',
        label: 'Batas Akumulasi Total PKWT (Bulan)',
        regulation_ref: 'UU 27/2026 — Menunggu PP Turunan',
        value: '60',
        status: 'PENDING_DERIVATIVE',
        updated_at: '2026-11-15T09:00:00Z',
      },
    ],
  },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <EmploymentContractsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('EmploymentContractsPage (SCR-HR03-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockImplementation((perm: string) =>
      ['employee.read', 'employee.create', 'employee.update', 'organization.update'].includes(perm)
    );
  });

  it('renders contract list and policy version summary', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      return {
        success: true,
        data: SAMPLE_CONTRACTS,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();

    expect(await screen.findByText('PKWT-2026-014')).toBeInTheDocument();
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('v2026.2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Aturan & UU 27\/2026/i })).toBeInTheDocument();
  });

  it('renders empty state when no contracts returned', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      return {
        success: true,
        data: [],
        meta: { page: 1, per_page: 10, total: 0, total_pages: 1 },
      };
    });

    renderPage();
    expect(await screen.findByText(/Belum ada kontrak kerja/i)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      throw new Error('Network error');
    });

    renderPage();
    expect(await screen.findByText(/Gagal memuat daftar kontrak/i)).toBeInTheDocument();
  });

  it('allows Company Admin to update versioned policy & UU 27/2026 parameters (BL-03-01 & BL-03-06)', async () => {
    const user = userEvent.setup();
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/employment/policies' && opts?.method === 'POST') {
        return { success: true, data: { ...SAMPLE_POLICIES[0], version: 'v2026.3' } };
      }
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      return {
        success: true,
        data: SAMPLE_CONTRACTS,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();
    const policyBtn = await screen.findByRole('button', { name: /Aturan & UU 27\/2026/i });
    await user.click(policyBtn);

    expect(
      await screen.findByText(/Parameter Aturan Kontrak Berversi & Regulasi UU 27\/2026/i)
    ).toBeInTheDocument();

    const saveBtn = screen.getByRole('button', { name: /Simpan Versi Kebijakan/i });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employment/policies',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('hides mutation and policy actions for read-only role (AC-02 / AC-07)', async () => {
    mockHasPermission.mockImplementation((perm: string) => perm === 'employee.read');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      return {
        success: true,
        data: SAMPLE_CONTRACTS,
        meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
      };
    });

    renderPage();
    expect(await screen.findByText('PKWT-2026-014')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Buat Kontrak/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Aturan & UU 27\/2026/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Perpanjang/i })).not.toBeInTheDocument();
  });
});
