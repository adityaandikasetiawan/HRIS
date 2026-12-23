import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, Lock, Plus, Printer, Settings2 } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  DecisionLetterFormatConfig,
  DecisionLetterItem,
  DecisionLetterType,
  EmployeeListItem,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const LETTER_TYPE_OPTIONS: Array<{ label: string; value: DecisionLetterType }> = [
  { label: 'Kontrak Kerja', value: 'CONTRACT' },
  { label: 'Perpanjangan Kontrak', value: 'RENEWAL' },
  { label: 'Mutasi', value: 'MUTATION' },
  { label: 'Promosi', value: 'PROMOTION' },
  { label: 'Demosi', value: 'DEMOTION' },
  { label: 'Perubahan Status', value: 'STATUS_CHANGE' },
];

const createSkSchema = z.object({
  employee_id: z.string().min(1, 'Karyawan wajib dipilih'),
  letter_type: z.enum([
    'CONTRACT',
    'RENEWAL',
    'MUTATION',
    'PROMOTION',
    'DEMOTION',
    'STATUS_CHANGE',
  ]),
  title: z.string().min(5, 'Judul SK minimal 5 karakter'),
  source_reference: z.string().optional(),
  effective_date: z.string().min(1, 'Tanggal efektif wajib diisi'),
  signatory_name: z.string().min(2, 'Nama penandatangan wajib diisi'),
  signatory_title: z.string().min(2, 'Jabatan penandatangan wajib diisi'),
  summary: z.string().min(10, 'Ringkasan keputusan minimal 10 karakter'),
});

type CreateSkFormValues = z.infer<typeof createSkSchema>;

export default function DecisionLettersPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canIssueSk = hasPermission('employee.update') || hasPermission('employee.status');
  const canConfigureFormat =
    hasPermission('organization.update') || hasPermission('role.update');

  const [search, setSearch] = useState('');
  const [letterType, setLetterType] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [createOpen, setCreateOpen] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [patternInput, setPatternInput] = useState('');
  const [previewSk, setPreviewSk] = useState<DecisionLetterItem | null>(null);

  const lettersQuery = useQuery({
    queryKey: ['employment', 'decision-letters', { search, letterType, page, pageSize }],
    queryFn: async () => {
      const qs = buildQueryString({
        search,
        letter_type: letterType,
        page,
        per_page: pageSize,
      });
      return apiRequest<DecisionLetterItem[]>(`/employment/decision-letters${qs}`);
    },
  });

  const formatQuery = useQuery({
    queryKey: ['employment', 'decision-letters', 'format'],
    queryFn: async () =>
      (await apiRequest<DecisionLetterFormatConfig>('/employment/decision-letters/format')).data,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'sk-options'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
    enabled: canIssueSk && createOpen,
  });

  const form = useForm<CreateSkFormValues>({
    resolver: zodResolver(createSkSchema),
    defaultValues: {
      employee_id: '',
      letter_type: 'PROMOTION',
      title: '',
      source_reference: '',
      effective_date: new Date().toISOString().slice(0, 10),
      signatory_name: 'Rina Kusuma',
      signatory_title: 'VP Human Resources',
      summary: '',
    },
  });

  const issueMutation = useMutation({
    mutationFn: async (values: CreateSkFormValues) =>
      apiRequest<DecisionLetterItem>('/employment/decision-letters', {
        method: 'POST',
        body: values,
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Surat Keputusan diterbitkan',
        `Nomor SK otomatis: ${res.data.sk_number} (terkunci).`
      );
      setCreateOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['employment', 'decision-letters'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menerbitkan SK',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const updateFormatMutation = useMutation({
    mutationFn: async () =>
      apiRequest<DecisionLetterFormatConfig>('/employment/decision-letters/format', {
        method: 'PUT',
        body: { pattern: patternInput },
      }),
    onSuccess: (res) => {
      notifySuccess('Format penomoran SK diperbarui', `Contoh: ${res.data.sample_preview}`);
      setFormatOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['employment', 'decision-letters', 'format'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menyimpan format SK',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const rows = lettersQuery.data?.data ?? [];
  const meta = lettersQuery.data?.meta;

  const columns: ColumnDef<DecisionLetterItem>[] = [
    {
      key: 'sk_number',
      header: 'Nomor SK (Otomatis)',
      render: (row) => (
        <div>
          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-700">
            <Lock className="h-3 w-3 shrink-0 text-slate-400" />
            <span>{row.sk_number}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-600">{row.title}</div>
        </div>
      ),
    },
    {
      key: 'employee',
      header: 'Karyawan',
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-900">{row.employee_name}</div>
          <div className="text-slate-500">
            {row.employee_number} · {row.department_name}
          </div>
        </div>
      ),
    },
    {
      key: 'letter_type',
      header: 'Kategori',
      render: (row) => <Badge variant="info">{row.letter_type.replace(/_/g, ' ')}</Badge>,
    },
    {
      key: 'dates',
      header: 'Efektif / Terbit',
      render: (row) => (
        <div className="text-xs tabular-nums">
          <div className="font-medium text-slate-900">
            Efektif: {formatDateDMY(row.effective_date)}
          </div>
          <div className="text-slate-500">Terbit: {formatDateDMY(row.issued_date)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-right',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={() => setPreviewSk(row)}>
          <Eye className="h-3.5 w-3.5" />
          Pratinjau SK
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Surat Keputusan (SK)"
        description="Arsip dan penerbitan Surat Keputusan resmi. Nomor SK dibuat otomatis sesuai format yang dikonfigurasi dan tidak dapat diubah (BL-03-05)."
        actions={
          <>
            {canConfigureFormat ? (
              <Button
                variant="outline"
                onClick={() => {
                  setPatternInput(formatQuery.data?.pattern ?? 'SK/{TYPE}/{YYYY}/{MM}/{SEQ}');
                  setFormatOpen(true);
                }}
              >
                <Settings2 className="h-4 w-4" />
                Format Nomor SK
              </Button>
            ) : null}
            {canIssueSk ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Terbitkan SK
              </Button>
            ) : null}
          </>
        }
      />

      {formatQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-indigo-600" />
            <span className="font-semibold text-slate-700">Format Nomor SK Aktif:</span>
            <code className="rounded bg-white px-2 py-0.5 font-mono text-slate-900">
              {formatQuery.data.pattern}
            </code>
          </div>
          <div className="text-slate-500">
            Nomor berikutnya:{' '}
            <span className="font-mono font-semibold text-indigo-700">
              {formatQuery.data.sample_preview}
            </span>
          </div>
        </div>
      ) : null}

      <FilterPanel
        onReset={() => {
          setSearch('');
          setLetterType('');
          setPage(1);
        }}
        hasActiveFilters={Boolean(search || letterType)}
      >
        <div className="min-w-[220px] flex-1">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Cari nomor SK, judul, atau nama karyawan..."
          />
        </div>
        <div className="w-full sm:w-48">
          <SearchableSelect
            value={letterType}
            onChange={(val) => {
              setLetterType(val);
              setPage(1);
            }}
            options={LETTER_TYPE_OPTIONS}
            placeholder="Semua Kategori"
            allowClear
          />
        </div>
      </FilterPanel>

      {lettersQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat daftar Surat Keputusan..." />
      ) : lettersQuery.isError ? (
        <ErrorState
          title="Gagal memuat Surat Keputusan"
          onRetry={() => void lettersQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada Surat Keputusan"
          description="Terbitkan SK baru atau setujui transaksi kepegawaian untuk menerbitkan SK otomatis."
        />
      ) : (
        <>
          <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
          {meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              perPage={pageSize}
              onPerPageChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}

      {/* Issue SK Dialog (BL-03-05 immutable auto number) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Terbitkan Surat Keputusan Baru</DialogTitle>
            <DialogDescription>
              Nomor SK dibuat otomatis oleh sistem sesuai format aktif dan tidak dapat diubah manual.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((values) => issueMutation.mutate(values))}
            className="space-y-4"
          >
            <FormField
              label="Nomor SK (Otomatis & Terkunci)"
              hint="Sesuai BL-03-05, nomor SK dibuat otomatis saat penerbitan dan tidak dapat disunting."
            >
              <Input
                aria-label="Nomor SK Otomatis"
                value={formatQuery.data?.sample_preview ?? 'Otomatis saat terbit'}
                readOnly
                disabled
                className="font-mono"
              />
            </FormField>

            <FormField
              label="Karyawan"
              required
              error={form.formState.errors.employee_id?.message}
            >
              <SearchableSelect
                value={form.watch('employee_id')}
                onChange={(val) =>
                  form.setValue('employee_id', val, { shouldValidate: true })
                }
                options={(employeesQuery.data ?? []).map((e) => ({
                  label: `${e.full_name} (${e.employee_number})`,
                  value: e.id,
                }))}
                placeholder="Pilih karyawan..."
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Kategori SK"
                required
                error={form.formState.errors.letter_type?.message}
              >
                <SearchableSelect
                  value={form.watch('letter_type')}
                  onChange={(val) =>
                    form.setValue('letter_type', val as DecisionLetterType, {
                      shouldValidate: true,
                    })
                  }
                  options={LETTER_TYPE_OPTIONS}
                  placeholder="Pilih kategori"
                />
              </FormField>

              <FormField
                label="Tanggal Efektif"
                required
                error={form.formState.errors.effective_date?.message}
              >
                <Input type="date" {...form.register('effective_date')} />
              </FormField>
            </div>

            <FormField
              label="Judul Surat Keputusan"
              required
              error={form.formState.errors.title?.message}
            >
              <Input
                placeholder="Contoh: Surat Keputusan Promosi Jabatan — Andi Wijaya"
                {...form.register('title')}
              />
            </FormField>

            <FormField label="Referensi Transaksi / Kontrak (Opsional)">
              <Input placeholder="Contoh: TRX-EMP-0001" {...form.register('source_reference')} />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Nama Penandatangan"
                required
                error={form.formState.errors.signatory_name?.message}
              >
                <Input {...form.register('signatory_name')} />
              </FormField>

              <FormField
                label="Jabatan Penandatangan"
                required
                error={form.formState.errors.signatory_title?.message}
              >
                <Input {...form.register('signatory_title')} />
              </FormField>
            </div>

            <FormField
              label="Ringkasan Keputusan"
              required
              error={form.formState.errors.summary?.message}
            >
              <Input
                placeholder="Uraian singkat penetapan keputusan kepegawaian..."
                {...form.register('summary')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={issueMutation.isPending}>
                {issueMutation.isPending ? 'Menerbitkan...' : 'Terbitkan SK'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SK Format Config Dialog */}
      <Dialog open={formatOpen} onOpenChange={setFormatOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Konfigurasi Format Nomor SK</DialogTitle>
            <DialogDescription>
              Gunakan token <code>{'{TYPE}'}</code>, <code>{'{YYYY}'}</code>,{' '}
              <code>{'{MM}'}</code>, dan <code>{'{SEQ}'}</code>.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Pola Nomor SK" required>
            <Input
              aria-label="Pola Nomor SK"
              value={patternInput}
              onChange={(e) => setPatternInput(e.target.value)}
              placeholder="SK/{TYPE}/{YYYY}/{MM}/{SEQ}"
              className="font-mono"
            />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormatOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => updateFormatMutation.mutate()}
              disabled={updateFormatMutation.isPending}
            >
              {updateFormatMutation.isPending ? 'Menyimpan...' : 'Simpan Format'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview SK Document Dialog */}
      <Dialog open={Boolean(previewSk)} onOpenChange={() => setPreviewSk(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pratinjau Surat Keputusan</DialogTitle>
            <DialogDescription>
              Nomor SK terkunci: {previewSk?.sk_number}
            </DialogDescription>
          </DialogHeader>
          {previewSk ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-800">
              <div className="border-b border-slate-200 pb-3 text-center">
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Surat Keputusan Manajemen
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">{previewSk.title}</div>
                <div className="mt-1 font-mono text-xs font-semibold text-indigo-700">
                  Nomor: {previewSk.sk_number}
                </div>
              </div>
              <dl className="grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">Nama Karyawan</dt>
                  <dd className="font-semibold text-slate-900">{previewSk.employee_name}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">NIP</dt>
                  <dd className="font-medium text-slate-800">{previewSk.employee_number}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Departemen / Jabatan</dt>
                  <dd className="font-medium text-slate-800">
                    {previewSk.department_name} · {previewSk.position_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Tanggal Efektif</dt>
                  <dd className="font-medium text-slate-800">
                    {formatDateDMY(previewSk.effective_date)}
                  </dd>
                </div>
              </dl>
              <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {previewSk.summary}
              </div>
              <div className="flex items-end justify-between pt-4 text-xs">
                <div className="text-slate-500">
                  Diterbitkan: {formatDateDMY(previewSk.issued_date)}
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-900">{previewSk.signatory_name}</div>
                  <div className="text-slate-500">{previewSk.signatory_title}</div>
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewSk(null)}>
              Tutup
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Cetak SK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
