import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/toast';
import { EmployeeImportPage } from './EmployeeImportPage';

const mockApiRequest = vi.fn();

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
          <EmployeeImportPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('EmployeeImportPage (SCR-HR01-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks apply when validation has errors unless apply_valid_only is explicitly checked (BL-01-04)', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees/import/validate') {
        return {
          success: true,
          data: {
            total_rows: 2,
            valid_rows: 1,
            error_rows: 1,
            can_apply_all: false,
            rows: [
              {
                row_number: 1,
                employee_number: 'EMP-0201',
                full_name: 'Rina Kartika',
                nik: '3171010101950201',
                company_email: 'rina@hris.local',
                branch_code: 'HQ-JKT',
                department_code: 'ENG',
                position_code: 'SWE',
                join_date: '2026-12-23',
                employment_type: 'PERMANENT',
                is_valid: true,
                errors: [],
              },
              {
                row_number: 2,
                employee_number: 'EMP-0001',
                full_name: 'Duplicate User',
                nik: '3171010101900001',
                company_email: 'dup@hris.local',
                branch_code: 'HQ-JKT',
                department_code: 'ENG',
                position_code: 'SWE',
                join_date: '2026-12-23',
                employment_type: 'PERMANENT',
                is_valid: false,
                errors: ['NIK 3171010101900001 sudah terdaftar (BL-01-01)'],
              },
            ],
          },
        };
      }
      if (path === '/employees/import/apply') {
        return {
          success: true,
          data: {
            imported_count: 1,
            skipped_count: 1,
            apply_valid_only: true,
            created_employee_numbers: ['EMP-0201'],
          },
        };
      }
      return { success: true, data: {} };
    });

    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Isi Contoh CSV/i }));
    await user.click(screen.getByRole('button', { name: /Validasi Seluruh Baris/i }));

    expect(await screen.findByText(/NIK 3171010101900001 sudah terdaftar/i)).toBeInTheDocument();

    // Apply button must be disabled when error_rows > 0 and checkbox is unchecked
    const applyBtn = screen.getByRole('button', { name: /Terapkan Impor/i });
    expect(applyBtn).toBeDisabled();

    // Explicitly check "apply_valid_only"
    await user.click(screen.getByRole('checkbox'));
    expect(applyBtn).toBeEnabled();

    await user.click(applyBtn);
    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employees/import/apply',
        expect.objectContaining({
          method: 'POST',
          body: expect.objectContaining({ apply_valid_only: true }),
        })
      );
    });
    expect(await screen.findByText(/Impor selesai: 1 karyawan berhasil ditambahkan/i)).toBeInTheDocument();
  });
});
