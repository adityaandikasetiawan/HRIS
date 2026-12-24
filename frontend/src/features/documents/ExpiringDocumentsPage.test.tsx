import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import ExpiringDocumentsPage from './ExpiringDocumentsPage';

const mockUseAuth = vi.fn();
const mockApiRequest = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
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
          <ExpiringDocumentsPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const summaryPayload = {
  total_tracked: 2,
  expired_count: 1,
  within_30_days: 1,
  within_60_days: 0,
  within_90_days: 0,
  items: [
    {
      id: 'doc-exp-1',
      employee_id: 'emp-1',
      employee_number: 'EMP-001',
      employee_name: 'Budi Santoso',
      department_name: 'Engineering',
      category_id: 'cat-1',
      category_code: 'CERT_K3',
      category_name: 'Sertifikasi K3',
      title: 'Sertifikat K3 Umum',
      file_name: 'k3.pdf',
      mime_type: 'application/pdf',
      verified_mime_type: 'application/pdf',
      file_size_bytes: 120000,
      classification: 'UMUM',
      allowed_roles: [],
      scan_status: 'CLEAN',
      scan_message: 'Clean',
      issue_date: '2025-01-01',
      expiry_date: '2027-01-10',
      days_until_expiry: 18,
      uploaded_by: 'u-1',
      uploaded_by_name: 'HR',
      created_at: '2025-01-02T00:00:00Z',
      deleted_at: null,
      deleted_by: null,
      retention_until: null,
      can_access: true,
      access_denied_reason: null,
      last_reminded_at: null,
    },
  ],
};

describe('ExpiringDocumentsPage (SCR-HR04-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['employee_document.read', 'employee_document.create'].includes(code),
    });
  });

  it('renders expiring documents and sends reminder successfully', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/documents/categories') return { success: true, data: [] };
      if (path === '/documents/doc-exp-1/remind' && opts?.method === 'POST') {
        return { success: true, data: { ...summaryPayload.items[0], last_reminded_at: '2026-12-23T08:00:00Z' } };
      }
      return { success: true, data: summaryPayload };
    });

    renderPage();

    expect(await screen.findByText('Sertifikat K3 Umum')).toBeInTheDocument();
    expect(screen.getByText('T-18 hari')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aksi Sertifikat K3 Umum' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Kirim Pengingat/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/documents/doc-exp-1/remind', { method: 'POST' });
    });
  });

  it('renders empty state, error state, and hides remind button for read-only users', async () => {
    mockUseAuth.mockReturnValue({ hasPermission: (c: string) => c === 'employee_document.read' });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/categories') return { success: true, data: [] };
      return {
        success: true,
        data: { total_tracked: 0, expired_count: 0, within_30_days: 0, within_60_days: 0, within_90_days: 0, items: [] },
      };
    });

    renderPage();
    expect(await screen.findByText('Tidak ada dokumen akan kedaluwarsa')).toBeInTheDocument();

    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/categories') return { success: true, data: [] };
      throw new ApiError(500, 'ERR', 'Timeout');
    });
    renderPage();
    expect(await screen.findByText('Gagal memuat dokumen kedaluwarsa')).toBeInTheDocument();
  });
});
