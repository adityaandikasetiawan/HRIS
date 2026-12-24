import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import type {
  BranchItem,
  DepartmentItem,
  DivisionItem,
  EmployeeListItem,
  JobLevelItem,
  PositionItem,
} from '@/types/api';
import { BranchesPage } from './BranchesPage';
import { JobLevelsPage } from './JobLevelsPage';
import { OrgPlacementPage } from './OrgPlacementPage';
import { OrgStructurePage } from './OrgStructurePage';

const mockHasPermission = vi.fn<(code: string) => boolean>();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
  }),
}));

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

const SAMPLE_BRANCHES: BranchItem[] = [
  {
    id: 'branch-1',
    branch_code: 'JKT-HQ',
    branch_name: 'Jakarta Head Office',
    address: 'Jl. Sudirman',
    city: 'Jakarta Selatan',
    province: 'DKI Jakarta',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_DEPARTMENTS: DepartmentItem[] = [
  {
    id: 'dept-1',
    department_code: 'ENG',
    department_name: 'Engineering',
    description: 'Product and platform engineering',
    head_of_department_id: 'emp-1',
    head_of_department_name: 'Budi Santoso',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_DIVISIONS: DivisionItem[] = [
  {
    id: 'div-1',
    department_id: 'dept-1',
    department_code: 'ENG',
    department_name: 'Engineering',
    division_code: 'PLAT',
    division_name: 'Platform Engineering',
    description: 'Cloud and core infra',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_JOB_LEVELS: JobLevelItem[] = [
  {
    id: 'lvl-1',
    level_code: 'L3',
    level_name: 'Senior',
    description: 'Senior IC',
    sort_order: 3,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_POSITIONS: PositionItem[] = [
  {
    id: 'pos-1',
    position_code: 'SR-SWE',
    position_name: 'Senior Software Engineer',
    job_level_id: 'lvl-1',
    level_code: 'L3',
    level_name: 'Senior',
    description: 'Senior engineer',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_EMPLOYEES: EmployeeListItem[] = [
  {
    id: 'emp-1',
    user_id: null,
    employee_number: 'EMP-001',
    full_name: 'Budi Santoso',
    preferred_name: null,
    company_email: 'budi@company.local',
    phone_number: null,
    join_date: '2025-01-10',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: 'branch-1',
    branch_name: 'Jakarta Head Office',
    department_id: 'dept-1',
    department_name: 'Engineering',
    division_id: 'div-1',
    division_name: 'Platform Engineering',
    position_id: 'pos-1',
    position_name: 'Senior Software Engineer',
    job_level_id: 'lvl-1',
    job_level_name: 'Senior',
    direct_manager_id: null,
    direct_manager_name: null,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'emp-2',
    user_id: null,
    employee_number: 'EMP-002',
    full_name: 'Siti Rahma',
    preferred_name: null,
    company_email: 'siti@company.local',
    phone_number: null,
    join_date: '2025-03-01',
    employment_type: 'PERMANENT',
    employment_status: 'ACTIVE',
    branch_id: 'branch-1',
    branch_name: 'Jakarta Head Office',
    department_id: 'dept-1',
    department_name: 'Engineering',
    division_id: 'div-1',
    division_name: 'Platform Engineering',
    position_id: 'pos-1',
    position_name: 'Senior Software Engineer',
    job_level_id: 'lvl-1',
    job_level_name: 'Senior',
    direct_manager_id: 'emp-1',
    direct_manager_name: 'Budi Santoso',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('HRS-78 Organization Structure & Placement pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders OrgStructurePage hierarchy, inspects selected node, and respects update permission', async () => {
    mockHasPermission.mockImplementation(
      (perm) => perm === 'organization.read' || perm === 'employee.read'
    );
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/branches')) return { success: true, data: SAMPLE_BRANCHES };
      if (path.startsWith('/departments')) return { success: true, data: SAMPLE_DEPARTMENTS };
      if (path.startsWith('/divisions')) return { success: true, data: SAMPLE_DIVISIONS };
      if (path.startsWith('/employees')) return { success: true, data: SAMPLE_EMPLOYEES };
      return { success: true, data: [] };
    });

    const user = userEvent.setup();
    renderWithProviders(<OrgStructurePage />);

    expect(await screen.findByText('Jakarta Head Office')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('Platform Engineering')).toBeInTheDocument();

    // Read-only user should not see Manage Placements link
    expect(screen.queryByText('Manage Placements')).not.toBeInTheDocument();

    // Clicking a division displays its parent department in the detail panel
    await user.click(screen.getByText('Platform Engineering'));
    expect(screen.getByText('Parent Department')).toBeInTheDocument();
    expect(screen.getByText('Engineering (ENG)')).toBeInTheDocument();
  });

  it('renders EmptyState and ErrorState in OrgStructurePage', async () => {
    mockHasPermission.mockImplementation((perm) => perm === 'organization.read');
    mockApiRequest.mockResolvedValue({ success: true, data: [] });

    renderWithProviders(<OrgStructurePage />);
    expect(await screen.findByText('No organization units found')).toBeInTheDocument();

    mockApiRequest.mockRejectedValue(new ApiError(500, 'SERVER_ERROR', 'Backend unavailable'));
    renderWithProviders(<OrgStructurePage />);
    expect(await screen.findByText('Unable to load organization structure')).toBeInTheDocument();
  });

  it('allows updating employee placement with organization.update permission alone and handles success/error', async () => {
    // Only organization.read + organization.update (NO employee.update)
    mockHasPermission.mockImplementation(
      (perm) => perm === 'organization.read' || perm === 'organization.update'
    );
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (opts?.method === 'PATCH' && path === '/employees/emp-2/placement') {
        return { success: true, data: SAMPLE_EMPLOYEES[1] };
      }
      if (path.startsWith('/branches')) return { success: true, data: SAMPLE_BRANCHES };
      if (path.startsWith('/departments')) return { success: true, data: SAMPLE_DEPARTMENTS };
      if (path.startsWith('/divisions')) return { success: true, data: SAMPLE_DIVISIONS };
      if (path.startsWith('/positions')) return { success: true, data: SAMPLE_POSITIONS };
      if (path.startsWith('/job-levels')) return { success: true, data: SAMPLE_JOB_LEVELS };
      if (path.startsWith('/employees')) {
        return {
          success: true,
          data: SAMPLE_EMPLOYEES,
          meta: { page: 1, per_page: 10, total: 2, total_pages: 1 },
        };
      }
      return { success: true, data: [] };
    });

    const user = userEvent.setup();
    renderWithProviders(<OrgPlacementPage />);

    expect(await screen.findByText('Siti Rahma')).toBeInTheDocument();
    const actionButtons = screen.getAllByRole('button', { name: /actions for/i });
    expect(actionButtons.length).toBe(2);

    await user.click(actionButtons[1]!);
    await user.click(await screen.findByRole('menuitem', { name: /edit placement/i }));
    expect(await screen.findByText('Update Placement & Direct Manager')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save placement/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employees/emp-2/placement',
        expect.objectContaining({ method: 'PATCH' })
      );
    });
    expect(await screen.findByText(/Placement updated for Siti Rahma/i)).toBeInTheDocument();
  });

  it('shows Read-only in OrgPlacementPage when user lacks update permissions and handles EmptyState', async () => {
    mockHasPermission.mockImplementation((perm) => perm === 'organization.read');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employees')) {
        return {
          success: true,
          data: [SAMPLE_EMPLOYEES[0]],
          meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
        };
      }
      return { success: true, data: [] };
    });

    renderWithProviders(<OrgPlacementPage />);

    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('Read-only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /actions for/i })).not.toBeInTheDocument();
  });

  it('renders Company Profile placeholder in BranchesPage, hides Actions column for read-only users, and handles Empty/Error states', async () => {
    mockHasPermission.mockImplementation((perm) => perm === 'organization.read');
    mockApiRequest.mockResolvedValue({
      success: true,
      data: SAMPLE_BRANCHES,
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
    });

    renderWithProviders(<BranchesPage />);

    expect(screen.getByText('PT Smartify Enterprise Indonesia')).toBeInTheDocument();
    expect(await screen.findByText('Jakarta Head Office')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new branch/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /actions/i })).not.toBeInTheDocument();

    mockApiRequest.mockResolvedValue({
      success: true,
      data: [],
      meta: { page: 1, per_page: 10, total: 0, total_pages: 1 },
    });
    renderWithProviders(<BranchesPage />);
    expect(await screen.findByText('No company & branches found')).toBeInTheDocument();

    mockApiRequest.mockRejectedValue(new ApiError(500, 'SERVER_ERROR', 'Failed'));
    renderWithProviders(<BranchesPage />);
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('enforces sort_order >= 1 validation in JobLevelsPage matching backend DTO', async () => {
    mockHasPermission.mockImplementation(
      (perm) => perm === 'organization.read' || perm === 'organization.create'
    );
    mockApiRequest.mockResolvedValue({
      success: true,
      data: SAMPLE_JOB_LEVELS,
      meta: { page: 1, per_page: 10, total: 1, total_pages: 1 },
    });

    const user = userEvent.setup();
    renderWithProviders(<JobLevelsPage />);

    expect(await screen.findByText('Senior')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /new job level/i }));

    await user.type(screen.getByLabelText(/level code/i), 'L0');
    await user.type(screen.getByLabelText(/level name/i), 'Intern');
    const sortInput = screen.getByLabelText(/sort order/i);
    await user.clear(sortInput);
    await user.type(sortInput, '0');
    await user.click(screen.getByRole('button', { name: /create job level/i }));

    expect(await screen.findByText('Sort order must be at least 1')).toBeInTheDocument();
    expect(mockApiRequest).not.toHaveBeenCalledWith(
      '/job-levels',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
