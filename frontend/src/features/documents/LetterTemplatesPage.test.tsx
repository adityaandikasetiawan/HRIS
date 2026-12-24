import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import LetterTemplatesPage from './LetterTemplatesPage';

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
          <LetterTemplatesPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const sampleTemplates = [
  {
    id: 'tpl-1',
    code: 'SK-PROMOSI',
    name: 'Surat Keputusan Promosi',
    category: 'SK',
    description: 'Template SK promosi',
    current_version: 2,
    body_template: 'Nama: {{employee_name}}',
    placeholders: ['employee_name'],
    is_active: true,
    updated_by: 'Nadia Kusuma',
    updated_at: '2026-06-15T09:00:00Z',
    versions: [
      {
        version: 2,
        body_template: 'Nama: {{employee_name}}',
        placeholders: ['employee_name'],
        change_note: 'Update v2',
        created_by: 'Nadia Kusuma',
        created_at: '2026-06-15T09:00:00Z',
      },
      {
        version: 1,
        body_template: 'Old: {{employee_name}}',
        placeholders: ['employee_name'],
        change_note: 'Versi awal',
        created_by: 'Super Admin',
        created_at: '2026-01-01T09:00:00Z',
      },
    ],
  },
];

describe('LetterTemplatesPage (SCR-HR04-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['employee_document.read', 'employee_document.create'].includes(code),
    });
  });

  it('renders templates, shows version history, and publishes a new version (BL-04-04)', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/documents/templates/tpl-1' && opts?.method === 'PUT') {
        return { success: true, data: { ...sampleTemplates[0], current_version: 3 } };
      }
      return { success: true, data: sampleTemplates };
    });

    renderPage();

    expect(await screen.findByText('Surat Keputusan Promosi')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aksi Surat Keputusan Promosi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Versi/i }));
    expect(await screen.findByText(/Riwayat Versi — Surat Keputusan Promosi/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    fireEvent.click(screen.getByRole('button', { name: 'Aksi Surat Keputusan Promosi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Ubah/i }));
    fireEvent.change(screen.getByLabelText(/Isi Template/i), {
      target: { value: 'Revisi v3: {{employee_name}}' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Terbitkan Versi Baru/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/documents/templates/tpl-1',
        expect.objectContaining({ method: 'PUT' })
      );
    });
  });

  it('renders empty state, error state, and enforces read-only guard', async () => {
    mockUseAuth.mockReturnValue({ hasPermission: (c: string) => c === 'employee_document.read' });
    mockApiRequest.mockResolvedValueOnce({ success: true, data: [] });

    renderPage();
    expect(await screen.findByText('Belum ada template surat')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Buat Template Baru/i })).not.toBeInTheDocument();

    mockApiRequest.mockRejectedValueOnce(new ApiError(500, 'ERR', 'Load failed'));
    renderPage();
    expect(await screen.findByText('Gagal memuat template surat')).toBeInTheDocument();
  });
});
