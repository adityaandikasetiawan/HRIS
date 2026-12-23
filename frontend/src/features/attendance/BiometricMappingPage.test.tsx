import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { BiometricMappingPage } from './BiometricMappingPage';

const mockApiRequest = vi.fn();
const mockHasPermission = vi.fn();
const mockPermissionScope = vi.fn();

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return {
    ...actual,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});

vi.mock('@/app/auth-context', () => ({
  useAuth: () => ({
    hasPermission: mockHasPermission,
    permissionScope: mockPermissionScope,
  }),
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ToastProvider>
          <BiometricMappingPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('BiometricMappingPage (SCR-HR09-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHasPermission.mockReturnValue(true);
    mockPermissionScope.mockReturnValue('ALL');
  });

  it('renders devices, employee mappings, duplicate logs, and triggers sync', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/attendance/biometric/devices') {
        return {
          success: true,
          data: [
            {
              id: 'dev1',
              device_code: 'BIO-JKT-01',
              device_name: 'ZKTeco Lobby',
              branch_id: 'b1',
              branch_name: 'Jakarta HQ',
              adapter_type: 'ZKTECO',
              endpoint_address: '10.10.1.21:4370',
              is_active: true,
              last_synced_at: '2026-12-23T08:00:00Z',
              mapped_employee_count: 1,
            },
          ],
        };
      }
      if (path === '/attendance/biometric/mappings') {
        return {
          success: true,
          data: [
            {
              id: 'm1',
              device_id: 'dev1',
              device_code: 'BIO-JKT-01',
              device_name: 'ZKTeco Lobby',
              device_user_id: 'BIO-1001',
              employee_id: 'e1',
              employee_number: 'EMP-001',
              employee_name: 'Budi Santoso',
              department_name: 'Engineering',
              created_at: '2026-10-01T00:00:00Z',
            },
          ],
        };
      }
      if (path === '/attendance/biometric/logs') {
        return {
          success: true,
          data: [
            {
              id: 'l1',
              device_code: 'BIO-JKT-01',
              device_user_id: 'BIO-1001',
              employee_name: 'Budi Santoso',
              punched_at: '2026-12-23T08:43:00Z',
              punch_type: 'IN',
              result: 'REJECTED_DUPLICATE',
              message: 'Duplikat ditolak (BL-09-01).',
            },
          ],
        };
      }
      if (path === '/attendance/biometric/devices/dev1/sync' && opts?.method === 'POST') {
        return { success: true, data: { imported_count: 1, duplicate_rejected_count: 1 } };
      }
      return { success: true, data: [] };
    });

    renderPage();
    expect((await screen.findAllByText('ZKTeco Lobby')).length).toBeGreaterThan(0);
    expect(screen.getByText('BIO-1001')).toBeInTheDocument();
    expect(screen.getByText('REJECTED_DUPLICATE')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sinkronkan/i }));
    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/attendance/biometric/devices/dev1/sync',
        expect.objectContaining({ method: 'POST' })
      )
    );
  });

  it('denies access when scope is not ALL', async () => {
    mockPermissionScope.mockReturnValue('OWN');
    renderPage();
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
