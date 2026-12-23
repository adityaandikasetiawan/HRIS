import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/toast';
import { EmployeeDetailPage } from './EmployeeDetailPage';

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
      <MemoryRouter initialEntries={['/employees/emp-1']}>
        <ToastProvider>
          <Routes>
            <Route path="/employees/:id" element={<EmployeeDetailPage />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleDetail = {
  id: 'emp-1',
  user_id: null,
  employee_number: 'EMP-0001',
  full_name: 'Dimas Pratama',
  preferred_name: 'Dimas',
  gender: 'MALE',
  place_of_birth: 'Bandung',
  date_of_birth: '1995-04-12',
  marital_status: 'SINGLE',
  nationality: 'Indonesia',
  personal_email: 'dimas@gmail.com',
  company_email: 'dimas@hris.local',
  phone_number: '08123456789',
  has_profile_photo: false,
  join_date: '2026-12-01',
  employment_type: 'PROBATION',
  employment_status: 'PROBATION',
  branch_id: 'b-1',
  branch_name: 'Bandung Hub',
  department_id: 'd-1',
  department_name: 'Engineering',
  division_id: null,
  division_name: null,
  position_id: 'p-1',
  position_name: 'Software Engineer',
  job_level_id: 'l-1',
  job_level_name: 'L2',
  direct_manager_id: null,
  direct_manager_name: 'Budi Santoso',
  contract_start_date: '2026-12-01',
  contract_end_date: null,
  probation_end_date: '2027-03-01',
  nik: '3171010101900006',
  npwp: '09.254.294.3-001.006',
  bpjs_kesehatan_number: '0001234560006',
  bpjs_ketenagakerjaan_number: '210098760006',
  dependents_count: 1,
  family_members: [
    { id: 'fm-1', full_name: 'Dewi Pratama', relationship: 'SPOUSE', is_dependent: true },
  ],
  bank_account: {
    bank_name: 'BCA',
    account_number: '1230000006',
    account_holder_name: 'Dimas Pratama',
    branch_name: 'KCU Bandung',
  },
  is_active: true,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  addresses: [],
  contacts: [],
  contracts: [],
};

describe('EmployeeDetailPage (SCR-HR01-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
  });

  it('renders all 6 FSD tabs, masks sensitive identity by default, and reveals on toggle', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees/emp-1') return { success: true, data: sampleDetail };
      return { success: true, data: [] };
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Dimas Pratama')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Pribadi/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Pekerjaan/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Keluarga/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Rekening/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Dokumen/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Riwayat/i })).toBeInTheDocument();

    // NIK is masked by default
    expect(screen.queryByText('3171010101900006')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tampilkan Data Sensitif/i }));
    expect(screen.getByText('3171010101900006')).toBeInTheDocument();

    // Switch to Keluarga & Rekening tabs
    await user.click(screen.getByRole('tab', { name: /Keluarga/i }));
    expect(screen.getByText('Dewi Pratama')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Rekening/i }));
    expect(screen.getByText('BCA')).toBeInTheDocument();
    expect(screen.getByText('1230000006')).toBeInTheDocument();
  });

  it('submits a sensitive data change request (BL-01-02)', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/employees/emp-1') return { success: true, data: sampleDetail };
      if (path === '/employees/change-requests' && opts?.method === 'POST') {
        return { success: true, data: { id: 'cr-1' } };
      }
      return { success: true, data: [] };
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Dimas Pratama')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ajukan Perubahan Data/i }));
    await user.type(screen.getByLabelText(/Nilai Baru/i), 'Mandiri · 999888777 · Dimas');
    await user.type(screen.getByLabelText(/Alasan Perubahan/i), 'Pindah rekening payroll');
    await user.click(screen.getByRole('button', { name: /Kirim Pengajuan/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employees/change-requests',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('renders error state when employee fails to load', async () => {
    mockApiRequest.mockRejectedValue(new Error('Failed to load profile'));
    renderPage();
    expect(await screen.findByText(/Failed to load profile/i)).toBeInTheDocument();
  });

  it('hides Edit Employee button for read-only users', async () => {
    mockHasPermission.mockImplementation((p: string) => p === 'employee.read');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/employees/emp-1') return { success: true, data: sampleDetail };
      return { success: true, data: [] };
    });
    renderPage();
    expect(await screen.findByText('Dimas Pratama')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Edit Employee/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Dokumen/i })).not.toBeInTheDocument();
  });
});
