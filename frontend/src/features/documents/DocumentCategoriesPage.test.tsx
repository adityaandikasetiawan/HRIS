import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import DocumentCategoriesPage from './DocumentCategoriesPage';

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
          <DocumentCategoriesPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const categories = [
  {
    id: 'cat-1',
    code: 'EMP_CONTRACT',
    name: 'Perjanjian Kerja & SK',
    description: 'PKWT dan PKWTT',
    default_classification: 'TERBATAS',
    retention_years: 10,
    requires_expiry: false,
    allowed_mime_types: ['application/pdf'],
    is_active: true,
    document_count: 3,
    updated_at: '2026-01-10T08:00:00Z',
  },
];

describe('DocumentCategoriesPage (SCR-HR04-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['employee_document.read', 'employee_document.create'].includes(code),
    });
  });

  it('renders categories and creates a new category', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/documents/categories' && opts?.method === 'POST') {
        return { success: true, data: { ...categories[0], id: 'cat-2', code: 'CERT_K3', name: 'Sertifikat K3' } };
      }
      return { success: true, data: categories };
    });

    renderPage();

    expect(await screen.findByText('Perjanjian Kerja & SK')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tambah Kategori/i }));
    fireEvent.change(screen.getByLabelText(/Kode Kategori/i), { target: { value: 'CERT_K3' } });
    fireEvent.change(screen.getByLabelText(/Nama Kategori/i), { target: { value: 'Sertifikat K3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/documents/categories',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('renders empty state, error state, and hides create button for read-only users', async () => {
    mockUseAuth.mockReturnValue({ hasPermission: (c: string) => c === 'employee_document.read' });
    mockApiRequest.mockResolvedValueOnce({ success: true, data: [] });

    renderPage();
    expect(await screen.findByText('Belum ada kategori dokumen')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tambah Kategori/i })).not.toBeInTheDocument();

    mockApiRequest.mockRejectedValueOnce(new ApiError(500, 'ERR', 'DB error'));
    renderPage();
    expect(await screen.findByText('Gagal memuat kategori dokumen')).toBeInTheDocument();
  });
});
