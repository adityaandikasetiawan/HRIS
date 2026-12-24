import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { ApiError } from '@/lib/api-client';
import GenerateLetterPage from './GenerateLetterPage';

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
          <GenerateLetterPage />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const templates = [
  {
    id: 'tpl-1',
    code: 'SK-PROMOSI',
    name: 'SK Promosi',
    category: 'SK',
    description: '',
    current_version: 2,
    body_template: 'Kepada {{employee_name}} - {{purpose}}',
    placeholders: ['employee_name', 'purpose'],
    is_active: true,
    updated_by: 'HR',
    updated_at: '2026-01-01T00:00:00Z',
    versions: [],
  },
];

const employees = [
  {
    id: 'emp-1',
    employee_number: 'EMP-001',
    full_name: 'Rina Wijaya',
    department_name: 'Engineering',
    position_name: 'Senior Engineer',
  },
];

const letters = [
  {
    id: 'let-1',
    letter_number: 'DOC/SK-PROMOSI/2026/001',
    title: 'SK Promosi — Rina Wijaya',
    template_id: 'tpl-1',
    template_code: 'SK-PROMOSI',
    template_name: 'SK Promosi',
    template_version: 1,
    employee_id: 'emp-1',
    employee_number: 'EMP-001',
    employee_name: 'Rina Wijaya',
    department_name: 'Engineering',
    position_name: 'Senior Engineer',
    issued_date: '2026-03-01',
    effective_date: '2026-03-15',
    classification: 'TERBATAS',
    rendered_content: 'Isi surat versi 1 terkunci',
    data_snapshot: { employee_name: 'Rina Wijaya', effective_date: '2026-03-15' },
    created_by: 'Nadia Kusuma',
    created_at: '2026-03-01T09:00:00Z',
  },
];

describe('GenerateLetterPage (SCR-HR04-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      hasPermission: (code: string) =>
        ['employee_document.read', 'employee_document.create'].includes(code),
    });
  });

  it('displays immutable letter snapshots (BL-04-04) and generates a new letter', async () => {
    mockApiRequest.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === '/documents/templates') return { success: true, data: templates };
      if (path.startsWith('/employees')) return { success: true, data: employees };
      if (path === '/documents/letters' && opts?.method === 'POST') {
        return { success: true, data: { ...letters[0], id: 'let-2', letter_number: 'DOC/SK-PROMOSI/2026/002', template_version: 2 } };
      }
      if (path === '/documents/letters') return { success: true, data: letters };
      return { success: true, data: [] };
    });

    renderPage();

    expect(await screen.findByText('DOC/SK-PROMOSI/2026/001')).toBeInTheDocument();
    expect(screen.getByText(/v1 \(Immutable\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aksi DOC/SK-PROMOSI/2026/001' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Lihat Snapshot/i }));
    expect(await screen.findByText('Isi surat versi 1 terkunci')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    fireEvent.click(screen.getByLabelText(/Template Surat/i));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('SK Promosi'));

    fireEvent.click(screen.getByLabelText(/Karyawan/i));
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Rina Wijaya'));

    fireEvent.click(screen.getByRole('button', { name: /Terbitkan Surat/i }));

    await waitFor(() => {
      expect(mockApiRequest).toHaveBeenCalledWith(
        '/documents/letters',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('hides generation form for read-only users and handles empty/error states', async () => {
    mockUseAuth.mockReturnValue({ hasPermission: (c: string) => c === 'employee_document.read' });
    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/letters') return { success: true, data: [] };
      return { success: true, data: [] };
    });

    renderPage();
    expect(await screen.findByText('Belum ada surat diterbitkan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Terbitkan Surat/i })).not.toBeInTheDocument();

    mockApiRequest.mockImplementation(async (path: string) => {
      if (path === '/documents/letters') throw new ApiError(500, 'ERR', 'Failed');
      return { success: true, data: [] };
    });
    renderPage();
    expect(await screen.findByText('Gagal memuat riwayat surat')).toBeInTheDocument();
  });
});
