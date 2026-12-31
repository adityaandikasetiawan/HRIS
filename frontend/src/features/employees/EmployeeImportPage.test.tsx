import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { ToastProvider } from '@/components/ui/toast';
import { EmployeeImportPage } from './EmployeeImportPage';

const mockApiRequest = vi.fn();
const mockApiDownload = vi.fn();

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
    apiDownload: (...args: unknown[]) => mockApiDownload(...args),
  };
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>
          <EmployeeImportPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const VALID_HEADERS = [
  'employee_number',
  'nik',
  'full_name',
  'npwp',
  'gender',
  'place_of_birth',
  'date_of_birth',
  'marital_status',
  'nationality',
  'phone_number',
  'company_email',
  'personal_email',
  'join_date',
  'employment_type',
  'employment_status',
  'branch_code',
  'department_code',
  'division_code',
  'position_code',
  'job_level_code',
  'direct_manager_number',
  'contract_start_date',
  'contract_end_date',
  'probation_end_date',
  'street_address',
  'city',
  'province',
  'postal_code',
  'country',
  'emergency_contact_name',
  'emergency_relationship',
  'emergency_phone',
  'bpjs_kesehatan',
  'bpjs_ketenagakerjaan',
  'bank_name',
  'bank_account_number',
  'bank_account_holder',
];

describe('EmployeeImportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiDownload.mockResolvedValue(undefined);
  });

  it('downloads Excel template and runs bulk import with valid file', async () => {
    mockApiRequest.mockResolvedValue({
      success: true,
      data: {
        total_rows: 1,
        valid_count: 1,
        error_count: 0,
        applied_count: 1,
        blocked_by_errors: false,
        errors: [],
      },
    });

    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Download Template/i }));
    await waitFor(() => {
      expect(mockApiDownload).toHaveBeenCalledWith(
        '/employees/import/template',
        'employees-import-template.xlsx'
      );
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      VALID_HEADERS,
      ['20261231160000', '3171010101950201', 'Rina Kartika'],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Employees');
    const raw = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | Uint8Array;
    const buf = raw instanceof ArrayBuffer ? raw : new Uint8Array(raw).buffer;
    const file = new File([buf], 'employees.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    if (typeof file.arrayBuffer !== 'function') {
      Object.defineProperty(file, 'arrayBuffer', {
        value: async () => buf,
      });
    }

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, file);

    expect(await screen.findByText('Rina Kartika')).toBeInTheDocument();

    const runBtn = screen.getByRole('button', { name: /Run Import/i });
    expect(runBtn).toBeEnabled();
    await user.click(runBtn);

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employees/import',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({ apply_valid_only: false }),
        })
      );
    });
  });
});
