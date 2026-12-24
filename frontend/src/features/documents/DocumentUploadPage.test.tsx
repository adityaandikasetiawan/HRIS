import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import DocumentUploadPage from './DocumentUploadPage';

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
          <DocumentUploadPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const employees = [
  { id: 'emp-1', employee_number: 'EMP-001', full_name: 'Budi Santoso' },
];
const categories = [
  {
    id: 'cat-1',
    code: 'CERT_K3',
    name: 'Sertifikasi K3',
    description: 'K3',
    default_classification: 'UMUM',
    retention_years: 5,
    requires_expiry: false,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 0,
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('DocumentUploadPage (SCR-HR04-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) => code === 'employee_document.create',
    });
  });

  it('blocks access when user lacks employee_document.create permission', () => {
    mockUseAuth.mockReturnValue({ hasPermission: () => false });
    renderPage();
    expect(screen.getByText('Akses Unggah Ditolak')).toBeInTheDocument();
  });

  it('submits valid file and handles scan/content rejection error (BL-04-01)', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/employees')) return { success: true, data: employees };
      if (path === '/documents/categories') return { success: true, data: categories };
      if (path === '/documents' && opts?.method === 'POST') {
        throw new ApiError(
          422,
          'CONTENT_VALIDATION_FAILED',
          'Berkas ditolak: magic bytes tidak cocok dengan ekstensi (BL-04-01).'
        );
      }
      return { success: true, data: [] };
    });

    renderPage();

    const empSelect = await screen.findByLabelText(/Karyawan/i);
    fireEvent.click(empSelect);
    fireEvent.click(screen.getByText('Budi Santoso'));

    fireEvent.click(screen.getByLabelText(/Kategori Dokumen/i));
    fireEvent.click(screen.getByText('Sertifikasi K3'));

    fireEvent.change(screen.getByLabelText(/Judul Dokumen/i), { target: { value: 'Sertifikat K3' } });

    const file = new File(['MZ_FAKE_EXE'], 'spoofed.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Berkas Dokumen/i), { target: { files: [file] } });

    fireEvent.click(screen.getByRole('button', { name: /Pindai & Unggah Dokumen/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/magic bytes tidak cocok/i);
  });

  it('uploads clean document successfully and displays designated roles when RAHASIA selected', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path.startsWith('/employees')) return { success: true, data: employees };
      if (path === '/documents/categories') return { success: true, data: categories };
      if (path === '/documents' && opts?.method === 'POST') {
        return {
          success: true,
          data: {
            id: 'doc-new',
            title: 'Hasil MCU 2026',
            verified_mime_type: 'application/pdf',
          },
        };
      }
      return { success: true, data: [] };
    });

    renderPage();

    fireEvent.click(await screen.findByLabelText(/Karyawan/i));
    fireEvent.click(screen.getByText('Budi Santoso'));

    fireEvent.click(screen.getByLabelText(/Kategori Dokumen/i));
    fireEvent.click(screen.getByText('Sertifikasi K3'));

    fireEvent.change(screen.getByLabelText(/Judul Dokumen/i), { target: { value: 'Hasil MCU 2026' } });

    fireEvent.click(screen.getByLabelText(/Klasifikasi Akses/i));
    fireEvent.click(screen.getByText(/Rahasia — HRD & Peran Ditunjuk/i));

    expect(screen.getByText(/Peran yang Diizinkan Membaca Dokumen Rahasia/i)).toBeInTheDocument();

    const pdfFile = new File(['%PDF-1.4'], 'mcu.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Berkas Dokumen/i), { target: { files: [pdfFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Pindai & Unggah Dokumen/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/documents',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });
});
