import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import DocumentRepositoryPage from './DocumentRepositoryPage';

const mockUseAuth = vi.fn();
const mockApiRequest = vi.fn();
const mockApiDownload = vi.fn();

vi.mock('@/app/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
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
          <DocumentRepositoryPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleCategories = [
  {
    id: 'cat-1',
    code: 'CERT_LICENSE',
    name: 'Sertifikasi & Lisensi',
    description: 'Sertifikat profesi',
    default_classification: 'UMUM',
    retention_years: 5,
    requires_expiry: true,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 1,
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const sampleDocs = [
  {
    id: 'doc-1',
    employee_id: 'emp-1',
    employee_number: 'EMP-001',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    category_id: 'cat-1',
    category_code: 'CERT_LICENSE',
    category_name: 'Sertifikasi & Lisensi',
    title: 'PKWTT Senior Engineer',
    file_name: 'pkwtt.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 204800,
    classification: 'TERBATAS',
    allowed_roles: [],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman',
    issue_date: '2026-01-01',
    expiry_date: '2027-01-01',
    days_until_expiry: 180,
    uploaded_by: 'u-1',
    uploaded_by_name: 'Nadia Kusuma',
    created_at: '2026-01-02T00:00:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    can_access: true,
    access_denied_reason: null,
    last_reminded_at: null,
  },
  {
    id: 'doc-2',
    employee_id: 'emp-1',
    employee_number: 'EMP-001',
    employee_name: 'Budi Santoso',
    department_name: 'Engineering',
    category_id: 'cat-1',
    category_code: 'MED_MCU',
    category_name: 'Rekam Medis',
    title: 'Hasil MCU Rahasia',
    file_name: 'mcu.pdf',
    mime_type: 'application/pdf',
    verified_mime_type: 'application/pdf',
    file_size_bytes: 304800,
    classification: 'RAHASIA',
    allowed_roles: ['HR Director'],
    scan_status: 'CLEAN',
    scan_message: 'Terverifikasi aman',
    issue_date: '2026-01-01',
    expiry_date: null,
    days_until_expiry: null,
    uploaded_by: 'u-1',
    uploaded_by_name: 'Super Admin',
    created_at: '2026-01-02T00:00:00Z',
    deleted_at: null,
    deleted_by: null,
    retention_until: null,
    can_access: false,
    access_denied_reason: 'Klasifikasi Rahasia hanya untuk HRD atau peran ditunjuk (BL-04-02).',
    last_reminded_at: null,
  },
];

describe('DocumentRepositoryPage (SCR-HR04-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['employee_document.read', 'employee_document.create', 'employee_document.delete'].includes(
          code
        ),
    });
  });

  it('renders documents, opens permitted sensitive document with audit log (BL-04-03), and shows denial on restricted document (BL-04-02)', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/categories') return { success: true, data: sampleCategories };
      if (path.startsWith('/documents') && !path.includes('/open')) {
        return { success: true, data: sampleDocs };
      }
      if (path === '/documents/doc-1/open') {
        return {
          success: true,
          data: {
            document: sampleDocs[0],
            preview_text: 'Isi dokumen terverifikasi',
            audit_logged: true,
            audit_log_id: 'aud-99',
          },
        };
      }
      if (path === '/documents/doc-2/open') {
        throw new ApiError(403, 'DOCUMENT_ACCESS_DENIED', 'Klasifikasi Rahasia ditolak.');
      }
      return { success: true, data: [] };
    });

    renderPage();

    expect(await screen.findByText('PKWTT Senior Engineer')).toBeInTheDocument();
    expect(screen.getByText('Hasil MCU Rahasia')).toBeInTheDocument();

    // Permitted access (BL-04-03)
    fireEvent.click(screen.getByRole('button', { name: 'Aksi PKWTT Senior Engineer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Buka' }));
    expect(await screen.findByText(/Jejak Akses Tercatat/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    // Denied access (BL-04-02)
    fireEvent.click(screen.getByRole('button', { name: 'Aksi Hasil MCU Rahasia' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Buka' }));
    expect(await screen.findByText(/Akses dokumen ditolak/i)).toBeInTheDocument();
  });

  it('performs soft delete with retention policy (BL-04-05)', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/documents/categories') return { success: true, data: sampleCategories };
      if (path === '/documents/doc-1' && opts?.method === 'DELETE') {
        return {
          success: true,
          data: { ...sampleDocs[0], deleted_at: '2026-12-23T00:00:00Z', retention_until: '2031-12-23' },
        };
      }
      return { success: true, data: sampleDocs };
    });

    renderPage();

    expect(await screen.findByText('PKWTT Senior Engineer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aksi PKWTT Senior Engineer' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Hapus' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus Lunak' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith('/documents/doc-1', { method: 'DELETE' });
    });
  });

  it('renders empty state when repository has no documents', async () => {
    mockApiRequest.mockResolvedValue({ success: true, data: [] });
    renderPage();
    expect(await screen.findByText('Belum ada dokumen ditemukan')).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/categories') return { success: true, data: [] };
      throw new ApiError(500, 'SERVER_ERROR', 'Repositori gagal dimuat');
    });
    renderPage();
    expect(await screen.findByText('Gagal memuat repositori dokumen')).toBeInTheDocument();
  });

  it('hides upload and delete controls for read-only users', async () => {
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => code === 'employee_document.read',
    });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/categories') return { success: true, data: sampleCategories };
      return { success: true, data: sampleDocs };
    });

    renderPage();
    expect(await screen.findByText('PKWTT Senior Engineer')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Unggah Dokumen/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus PKWTT Senior Engineer' })).not.toBeInTheDocument();
  });
});
