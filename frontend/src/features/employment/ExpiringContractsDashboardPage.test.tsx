import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import ExpiringContractsDashboardPage from './ExpiringContractsDashboardPage';
import type { ContractReminderConfig, ExpiringContractsSummary } from '@/types/api';

const mockHasPermission = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
  }),
}));

vi.mock('@/lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  ApiError: class ApiError extends Error {},
}));

const SAMPLE_SUMMARY: ExpiringContractsSummary = {
  total_expiring: 1,
  critical_14d: 1,
  soon_30d: 0,
  upcoming_60d: 0,
  upcoming_90d: 0,
  items: [
    {
      id: 'ec-2',
      contract_number: 'PKWT-2026-014',
      employee_id: 'emp-4',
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
      parent_contract_id: null,
      status: 'EXPIRING',
      policy_version: 'v2026.2',
      policy_warnings: [],
      days_until_expiry: 12,
      reminder_tier_sent: null,
      notes: null,
      created_at: '2026-01-05T08:00:00Z',
      updated_at: '2026-11-23T08:00:00Z',
    },
  ],
};

const SAMPLE_CONFIG: ContractReminderConfig = {
  tiers: [
    {
      days_before: 30,
      label: 'T-30 · Keputusan Perpanjangan',
      channels: ['IN_APP', 'EMAIL'],
      recipients: ['HR_ADMIN', 'DIRECT_MANAGER'],
      enabled: true,
    },
    {
      days_before: 14,
      label: 'T-14 · Eskalasi Mendesak',
      channels: ['IN_APP', 'EMAIL', 'WHATSAPP'],
      recipients: ['HR_ADMIN', 'DIRECT_MANAGER', 'EMPLOYEE'],
      enabled: true,
    },
  ],
  updated_at: '2026-11-10T09:00:00Z',
  updated_by: 'Super Admin',
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <ExpiringContractsDashboardPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('ExpiringContractsDashboardPage (SCR-HR03-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockImplementation((perm: string) =>
      ['employee.read', 'employee.update', 'organization.update'].includes(perm)
    );
  });

  it('renders expiring summary, T-N reminder tiers, and sends manual reminder (BL-03-04)', async () => {
    const user = userEvent.setup();
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/employment/reminder-config')) {
        return { success: true, data: SAMPLE_CONFIG };
      }
      if (path === '/employment/contracts/ec-2/remind' && opts?.method === 'POST') {
        return { success: true, data: { ...SAMPLE_SUMMARY.items[0], reminder_tier_sent: 12 } };
      }
      return { success: true, data: SAMPLE_SUMMARY };
    });

    renderPage();
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('T-30 hari')).toBeInTheDocument();
    expect(screen.getByText('T-14 hari')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Aksi Budi Santoso' }));
    await user.click(screen.getByRole('menuitem', { name: /Kirim Pengingat/i }));
    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/employment/contracts/ec-2/remind',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('renders empty state and error state', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/reminder-config')) {
        return { success: true, data: SAMPLE_CONFIG };
      }
      return {
        success: true,
        data: { ...SAMPLE_SUMMARY, total_expiring: 0, critical_14d: 0, items: [] },
      };
    });
    const { unmount } = renderPage();
    expect(await screen.findByText(/Tidak ada kontrak akan berakhir/i)).toBeInTheDocument();
    unmount();

    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/reminder-config')) {
        return { success: true, data: SAMPLE_CONFIG };
      }
      throw new Error('Boom');
    });
    renderPage();
    expect(await screen.findByText(/Gagal memuat dasbor kontrak akan berakhir/i)).toBeInTheDocument();
  });

  it('hides reminder configuration and action buttons for read-only role (AC-07)', async () => {
    mockHasPermission.mockImplementation((perm: string) => perm === 'employee.read');
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path.startsWith('/employment/reminder-config')) {
        return { success: true, data: SAMPLE_CONFIG };
      }
      return { success: true, data: SAMPLE_SUMMARY };
    });

    renderPage();
    expect(await screen.findByText('Budi Santoso')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Konfigurasi T-N Hari/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kirim Pengingat/i })).not.toBeInTheDocument();
  });
});
