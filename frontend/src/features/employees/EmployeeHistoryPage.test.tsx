import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EmployeeHistoryPage } from './EmployeeHistoryPage';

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
      <MemoryRouter initialEntries={['/employees/emp-1/history']}>
        <Routes>
          <Route path="/employees/:id/history" element={<EmployeeHistoryPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('EmployeeHistoryPage (SCR-HR01-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders applied and scheduled (BL-01-03) history entries and filters by status', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees/emp-1') {
        return { success: true, data: { id: 'emp-1', full_name: 'Dimas Pratama', employee_number: 'EMP-0006' } };
      }
      return {
        success: true,
        data: [
          {
            id: 'h-1',
            employee_id: 'emp-1',
            change_type: 'SENSITIVE_DATA_CHANGE',
            effective_date: '2027-01-01',
            apply_status: 'SCHEDULED',
            previous_values: { marital_status: 'SINGLE' },
            new_values: { marital_status: 'MARRIED' },
            branch_id: 'b-1',
            branch_name: 'Bandung',
            department_id: 'd-1',
            department_name: 'Engineering',
            division_id: null,
            division_name: null,
            position_id: 'p-1',
            position_name: 'SWE',
            job_level_id: 'l-1',
            job_level_name: 'L2',
            direct_manager_id: null,
            direct_manager_name: null,
            employment_type: 'PERMANENT',
            employment_status: 'ACTIVE',
            reason: 'Pembaruan PTKP',
            changed_by: 'u-1',
            changed_by_name: 'Siti Rahmawati',
            created_at: '2026-12-22T09:00:00Z',
          },
          {
            id: 'h-2',
            employee_id: 'emp-1',
            change_type: 'HIRE',
            effective_date: '2026-12-01',
            apply_status: 'APPLIED',
            previous_values: {},
            new_values: { employment_status: 'ACTIVE' },
            branch_id: 'b-1',
            branch_name: 'Bandung',
            department_id: 'd-1',
            department_name: 'Engineering',
            division_id: null,
            division_name: null,
            position_id: 'p-1',
            position_name: 'SWE',
            job_level_id: 'l-1',
            job_level_name: 'L2',
            direct_manager_id: null,
            direct_manager_name: null,
            employment_type: 'PERMANENT',
            employment_status: 'ACTIVE',
            reason: 'Initial onboarding',
            changed_by: 'u-1',
            changed_by_name: 'Siti Rahmawati',
            created_at: '2026-12-01T09:00:00Z',
          },
        ],
      };
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText(/^Scheduled$/i)).toBeInTheDocument();
    expect(screen.getByText(/Initial onboarding/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Filter by apply status/i }));
    await user.click(screen.getByText(/Scheduled \(1\)/i));
    expect(screen.queryByText(/Initial onboarding/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Pembaruan PTKP/i)).toBeInTheDocument();
  });

  it('renders empty state when no history entries exist', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees/emp-1') {
        return { success: true, data: { id: 'emp-1', full_name: 'Dimas Pratama', employee_number: 'EMP-0006' } };
      }
      return { success: true, data: [] };
    });
    renderPage();
    expect(await screen.findByText(/No history entries recorded/i)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    mockApiRequest.mockRejectedValue(new Error('History error'));
    renderPage();
    expect(await screen.findByText(/Unable to load data/i)).toBeInTheDocument();
  });
});
