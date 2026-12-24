import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import EmploymentContractFormPage from './EmploymentContractFormPage';
import type { ContractPolicyVersion } from '@/types/api';

const mockApiRequest = vi.fn();

vi.mock('@/lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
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
        notes: 'PKWT tidak boleh memiliki masa percobaan.',
      },
      {
        contract_type: 'INTERNSHIP',
        max_duration_months: 12,
        max_extensions: 1,
        probation_max_months: 0,
        enforcement_mode: 'WARN',
        notes: 'Magang maksimal 12 bulan (peringatan).',
      },
    ],
    regulatory_parameters: [],
  },
];

function renderForm(initialPath = '/employment/contracts/new') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/employment/contracts/new" element={<EmploymentContractFormPage />} />
            <Route path="/employment/contracts/:id/renew" element={<EmploymentContractFormPage />} />
            <Route path="/employment/contracts" element={<div>Contracts List</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('EmploymentContractFormPage (SCR-HR03-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employees')) {
        return {
          success: true,
          data: [
            {
              id: 'emp-1',
              employee_number: 'EMP-001',
              full_name: 'Budi Santoso',
            },
          ],
        };
      }
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      if (path === '/employment/contracts/ec-1') {
        return {
          success: true,
          data: {
            id: 'ec-1',
            contract_number: 'PKWT-2026-014',
            employee_id: 'emp-1',
            employee_number: 'EMP-001',
            employee_name: 'Budi Santoso',
            contract_type: 'PKWT',
            start_date: '2026-01-01',
            end_date: '2026-12-31',
            extension_sequence: 1,
          },
        };
      }
      return { success: true, data: { contract_number: 'PKWT-2027-001' } };
    });
  });

  it('blocks submit when BLOCK policy rule is violated (BL-03-01)', async () => {
    const user = userEvent.setup();
    renderForm();

    expect(await screen.findByText(/Formulir Kontrak Kerja Baru/i)).toBeInTheDocument();
    expect(await screen.findByText(/Blokir \(BLOCK\)/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Tanggal Berakhir/i));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getAllByRole('button', { name: '15' })[0]!);

    await user.click(screen.getByLabelText(/Akhir Masa Percobaan/i));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getAllByRole('button', { name: '20' })[0]!);

    expect(
      await screen.findByText(/Jenis PKWT tidak memperbolehkan masa percobaan/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Simpan Kontrak/i })).toBeDisabled();
  });

  it('displays overlap conflict error when backend rejects overlapping contract (BL-03-03)', async () => {
    const user = userEvent.setup();
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/employees')) {
        return { success: true, data: [{ id: 'emp-1', employee_number: 'EMP-001', full_name: 'Budi Santoso' }] };
      }
      if (path.startsWith('/employment/policies')) {
        return { success: true, data: SAMPLE_POLICIES };
      }
      if (path === '/employment/contracts/ec-1') {
        return {
          success: true,
          data: {
            id: 'ec-1',
            contract_number: 'PKWT-2026-014',
            employee_id: 'emp-1',
            employee_number: 'EMP-001',
            employee_name: 'Budi Santoso',
            contract_type: 'PKWT',
            start_date: '2026-01-01',
            end_date: '2026-12-31',
            extension_sequence: 1,
          },
        };
      }
      if (path === '/employment/contracts/ec-1/renew' && opts?.method === 'POST') {
        throw new ApiError(
          409,
          'OVERLAPPING_CONTRACT',
          'Tanggal perpanjangan tumpang tindih dengan kontrak aktif PKWT-2026-014.'
        );
      }
      return { success: true, data: {} };
    });

    renderForm('/employment/contracts/ec-1/renew');

    expect(await screen.findByText(/Perpanjangan Kontrak Kerja/i)).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Tanggal Berakhir/i));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getAllByRole('button', { name: '15' })[0]!);

    await user.click(screen.getByRole('button', { name: /Simpan Perpanjangan/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Tanggal perpanjangan tumpang tindih dengan kontrak aktif PKWT-2026-014/i
      );
    });
  });
});
