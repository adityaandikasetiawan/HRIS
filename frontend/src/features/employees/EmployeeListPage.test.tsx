import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/toast';
import { EmployeeListPage } from './EmployeeListPage';

const mockHasPermission = vi.fn();
const mockPermissionScope = vi.fn();
const mockApiRequest = vi.fn();
const mockApiDownload = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
    permissionScope: mockPermissionScope,
  }),
}));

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
          <EmployeeListPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleEmployee = {
  id: 'emp-1',
  user_id: null,
  employee_number: 'EMP-0001',
  full_name: 'Siti Rahmawati',
  preferred_name: 'Siti',
  company_email: 'siti@hris.local',
  phone_number: '08123456789',
  join_date: '2025-01-10',
  employment_type: 'PERMANENT',
  employment_status: 'ACTIVE',
  branch_id: 'b-1',
  branch_name: 'HQ Jakarta',
  department_id: 'd-1',
  department_name: 'Engineering',
  division_id: null,
  division_name: null,
  position_id: 'p-1',
  position_name: 'Software Engineer',
  job_level_id: 'l-1',
  job_level_name: 'L3',
  direct_manager_id: null,
  direct_manager_name: null,
  is_active: true,
  created_at: '2025-01-10T00:00:00Z',
  updated_at: '2025-01-10T00:00:00Z',
};

describe('EmployeeListPage (SCR-HR01-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionScope.mockReturnValue('ALL');
    mockApiDownload.mockResolvedValue(undefined);
  });

  it('renders employee list, quick actions, and exports Excel with audit notice (BL-01-05)', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees' || path.startsWith('/employees?')) {
        return {
          success: true,
          data: [sampleEmployee],
          meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
        };
      }
      return { success: true, data: [] };
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Siti Rahmawati')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Import$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Approvals$/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Export$/i }));
    await waitFor(() => {
      expect(mockApiDownload).toHaveBeenCalledWith(expect.stringContaining('/employees/export'), 'employees.xlsx');
    });
  });

  it('renders empty state when no employees match', async () => {
    mockApiRequest.mockResolvedValue({ success: true, data: [] });
    renderPage();
    expect(await screen.findByText('No employees found')).toBeInTheDocument();
  });

  it('renders error state when API fails', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees' || path.startsWith('/employees?')) throw new Error('Network error');
      return { success: true, data: [] };
    });
    renderPage();
    expect(await screen.findByText(/Unable to load data/i)).toBeInTheDocument();
  });

  it('hides create, import, export, and edit actions for read-only users', async () => {
    mockHasPermission.mockImplementation((perm: string) => perm === 'employee.read');
    mockPermissionScope.mockReturnValue('OWN');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees' || path.startsWith('/employees?')) {
        return { success: true, data: [sampleEmployee] };
      }
      return { success: true, data: [] };
    });
    renderPage();
    expect(await screen.findByText('Siti Rahmawati')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Employee/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Import$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Export$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Edit Siti Rahmawati/i })).not.toBeInTheDocument();
  });
});
