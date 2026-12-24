import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileBadge2,
  Plus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  BranchItem,
  DepartmentItem,
  EmployeeListItem,
  EmploymentStatus,
  EmploymentTransactionItem,
  EmploymentTransactionType,
  JobLevelItem,
  PositionItem,
} from '@/types/api';
import {
  ActionMenu,
  DataTable,
  DatePicker,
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

const TX_TYPE_OPTIONS: Array<{ label: string; value: EmploymentTransactionType }> = [
  { label: 'Mutasi', value: 'MUTATION' },
  { label: 'Promosi', value: 'PROMOTION' },
  { label: 'Demosi', value: 'DEMOTION' },
  { label: 'Perubahan Status', value: 'STATUS_CHANGE' },
];

const TX_STATUS_OPTIONS = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
];

const EMP_STATUS_OPTIONS: Array<{ label: string; value: EmploymentStatus }> = [
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Probation', value: 'PROBATION' },
  { label: 'On Leave', value: 'ON_LEAVE' },
  { label: 'Resigned', value: 'RESIGNED' },
  { label: 'Terminated', value: 'TERMINATED' },
  { label: 'Inactive', value: 'INACTIVE' },
];

const TX_TYPE_LABELS: Record<EmploymentTransactionType, string> = {
  MUTATION: 'Mutasi',
  PROMOTION: 'Promosi',
  DEMOTION: 'Demosi',
  STATUS_CHANGE: 'Perubahan Status',
};

const TX_TYPE_TONES: Record<EmploymentTransactionType, string> = {
  MUTATION: 'bg-blue-50 text-blue-700 border-blue-200',
  PROMOTION: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DEMOTION: 'bg-rose-50 text-rose-700 border-rose-200',
  STATUS_CHANGE: 'bg-amber-50 text-amber-800 border-amber-200',
};

const createTxSchema = z.object({
  employee_id: z.string().min(1, 'Karyawan wajib dipilih'),
  transaction_type: z.enum(['MUTATION', 'PROMOTION', 'DEMOTION', 'STATUS_CHANGE']),
  effective_date: z.string().min(1, 'Tanggal efektif wajib diisi'),
  new_branch_id: z.string().min(1, 'Cabang tujuan wajib dipilih'),
  new_department_id: z.string().min(1, 'Departemen tujuan wajib dipilih'),
  new_position_id: z.string().min(1, 'Jabatan tujuan wajib dipilih'),
  new_job_level_id: z.string().min(1, 'Level jabatan tujuan wajib dipilih'),
  new_employment_status: z.enum([
    'ACTIVE',
    'PROBATION',
    'ON_LEAVE',
    'RESIGNED',
    'TERMINATED',
    'INACTIVE',
  ]),
  reason: z.string().min(5, 'Alasan transaksi minimal 5 karakter'),
});

type CreateTxFormValues = z.infer<typeof createTxSchema>;

function prevDayIso(iso: string): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '—';
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export default function EmploymentTransactionsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canMutate = hasPermission('employee.update') || hasPermission('employee.status');

  const [search, setSearch] = useState('');
  const [txType, setTxType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<EmploymentTransactionItem | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    tx: EmploymentTransactionItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');

  const txQuery = useQuery({
    queryKey: ['employment', 'transactions', { search, txType, status, page, pageSize }],
    queryFn: async () => {
      const qs = buildQueryString({
        search,
        transaction_type: txType,
        status,
        page,
        per_page: pageSize,
      });
      return apiRequest<EmploymentTransactionItem[]>(`/employment/transactions${qs}`);
    },
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'tx-options'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
    enabled: canMutate && createOpen,
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'tx-options'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
    enabled: canMutate && createOpen,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'tx-options'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: canMutate && createOpen,
  });

  const positionsQuery = useQuery({
    queryKey: ['positions', 'tx-options'],
    queryFn: async () => (await apiRequest<PositionItem[]>('/positions?per_page=100')).data,
    enabled: canMutate && createOpen,
  });

  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'tx-options'],
    queryFn: async () => (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100')).data,
    enabled: canMutate && createOpen,
  });

  const form = useForm<CreateTxFormValues>({
    resolver: zodResolver(createTxSchema),
    defaultValues: {
      employee_id: '',
      transaction_type: 'PROMOTION',
      effective_date: new Date().toISOString().slice(0, 10),
      new_branch_id: '',
      new_department_id: '',
      new_position_id: '',
      new_job_level_id: '',
      new_employment_status: 'ACTIVE',
      reason: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: CreateTxFormValues) =>
      apiRequest<EmploymentTransactionItem>('/employment/transactions', {
        method: 'POST',
        body: values,
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Transaksi diajukan',
        `${res.data.transaction_code} menunggu persetujuan.`
      );
      setCreateOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['employment', 'transactions'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal mengajukan transaksi',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async ({
      id,
      decision,
      notes,
    }: {
      id: string;
      decision: 'APPROVED' | 'REJECTED';
      notes: string;
    }) =>
      apiRequest<EmploymentTransactionItem>(`/employment/transactions/${id}/decision`, {
        method: 'PATCH',
        body: { decision, decision_notes: notes },
      }),
    onSuccess: (res, vars) => {
      notifySuccess(
        vars.decision === 'APPROVED' ? 'Transaksi disetujui' : 'Transaksi ditolak',
        vars.decision === 'APPROVED'
          ? `Catatan employment baru dibuat, catatan lama ditutup pada ${formatDateDMY(res.data.previous_employment_end_date)}, dan SK ${res.data.generated_sk_number ?? ''} diterbitkan.`
          : 'Pengajuan transaksi telah ditolak.'
      );
      setDecisionTarget(null);
      setDecisionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['employment'] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal memproses persetujuan',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const handleEmployeeSelect = (empId: string) => {
    form.setValue('employee_id', empId, { shouldValidate: true });
    const emp = (employeesQuery.data ?? []).find((e) => e.id === empId);
    if (emp) {
      form.setValue('new_branch_id', emp.branch_id, { shouldValidate: true });
      form.setValue('new_department_id', emp.department_id, { shouldValidate: true });
      form.setValue('new_position_id', emp.position_id, { shouldValidate: true });
      form.setValue('new_job_level_id', emp.job_level_id, { shouldValidate: true });
      form.setValue('new_employment_status', emp.employment_status, { shouldValidate: true });
    }
  };

  const rows = txQuery.data?.data ?? [];
  const meta = txQuery.data?.meta;

  const columns: ColumnDef<EmploymentTransactionItem>[] = [
    {
      key: 'transaction_code',
      header: 'Kode & Karyawan',
      render: (row) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">
            {row.transaction_code}
          </div>
          <Link
            to={`/employees/${row.employee_id}`}
            className="text-sm font-medium text-slate-800 hover:text-indigo-600"
          >
            {row.employee_name}
          </Link>
          <div className="text-xs text-slate-500">{row.employee_number}</div>
        </div>
      ),
    },
    {
      key: 'transaction_type',
      header: 'Jenis Transaksi',
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${TX_TYPE_TONES[row.transaction_type]}`}
        >
          {TX_TYPE_LABELS[row.transaction_type]}
        </span>
      ),
    },
    {
      key: 'changes',
      header: 'Perubahan Penempatan / Status',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-800">
            <span>{row.previous_position_name}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="text-indigo-700">{row.new_position_name}</span>
          </div>
          <div className="text-slate-500">
            {row.previous_branch_name} → {row.new_branch_name} · Status:{' '}
            {row.previous_employment_status} → {row.new_employment_status}
          </div>
        </div>
      ),
    },
    {
      key: 'effective_date',
      header: 'Tanggal Efektif & Penutupan',
      render: (row) => (
        <div className="text-xs tabular-nums">
          <div className="font-semibold text-slate-900">
            Efektif: {formatDateDMY(row.effective_date)}
          </div>
          <div className="text-slate-500">
            Tutup lama: {formatDateDMY(row.previous_employment_end_date)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status & SK',
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.status} />
          {row.generated_sk_number ? (
            <div className="font-mono text-[11px] text-indigo-700">{row.generated_sk_number}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Aksi ${row.transaction_code}`}
          items={[
            {
              label: 'Detail',
              icon: <Eye className="h-3.5 w-3.5" />,
              onClick: () => setSelectedTx(row),
            },
            {
              label: 'Setujui',
              icon: <CheckCircle2 className="h-3.5 w-3.5" />,
              tone: 'primary',
              hidden: !(canMutate && row.status === 'PENDING'),
              onClick: () => setDecisionTarget({ tx: row, decision: 'APPROVED' }),
            },
            {
              label: 'Tolak',
              icon: <XCircle className="h-3.5 w-3.5" />,
              tone: 'danger',
              hidden: !(canMutate && row.status === 'PENDING'),
              onClick: () => setDecisionTarget({ tx: row, decision: 'REJECTED' }),
            },
          ]}
        />
      ),
    },
  ];

  const watchedEffective = form.watch('effective_date');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaksi Kepegawaian"
        description="Kelola Mutasi, Promosi, Demosi, dan Perubahan Status. Persetujuan otomatis menutup catatan employment lama pada H-1 tanggal efektif (BL-03-02)."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/employment/decision-letters">
                <FileBadge2 className="h-4 w-4" />
                Surat Keputusan
              </Link>
            </Button>
            {canMutate ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Ajukan Transaksi
              </Button>
            ) : null}
          </>
        }
      />

      <FilterPanel
        onReset={() => {
          setSearch('');
          setTxType('');
          setStatus('');
          setPage(1);
        }}
        hasActiveFilters={Boolean(search || txType || status)}
      >
        <div className="min-w-[220px] flex-1">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Cari kode transaksi, nama, atau NIP karyawan..."
          />
        </div>
        <div className="w-full sm:w-48">
          <SearchableSelect
            value={txType}
            onChange={(val) => {
              setTxType(val);
              setPage(1);
            }}
            options={TX_TYPE_OPTIONS}
            placeholder="Semua Jenis"
            allowClear
          />
        </div>
        <div className="w-full sm:w-44">
          <SearchableSelect
            value={status}
            onChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            options={TX_STATUS_OPTIONS}
            placeholder="Semua Status"
            allowClear
          />
        </div>
      </FilterPanel>

      {txQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat transaksi kepegawaian..." />
      ) : txQuery.isError ? (
        <ErrorState
          title="Gagal memuat transaksi kepegawaian"
          onRetry={() => void txQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi kepegawaian"
          description="Ajukan transaksi Mutasi, Promosi, Demosi, atau Perubahan Status baru."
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

      {/* Create Transaction Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajukan Transaksi Kepegawaian</DialogTitle>
            <DialogDescription>
              Saat disetujui, catatan employment lama akan ditutup otomatis pada H-1 tanggal efektif
              ({watchedEffective ? formatDateDMY(prevDayIso(watchedEffective)) : '—'}).
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            className="space-y-4"
          >
            <FormField
              label="Karyawan"
              required
              error={form.formState.errors.employee_id?.message}
            >
              <SearchableSelect
                value={form.watch('employee_id')}
                onChange={handleEmployeeSelect}
                options={(employeesQuery.data ?? []).map((e) => ({
                  label: `${e.full_name} (${e.employee_number})`,
                  value: e.id,
                }))}
                placeholder="Pilih karyawan..."
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Jenis Transaksi"
                required
                error={form.formState.errors.transaction_type?.message}
              >
                <SearchableSelect
                  value={form.watch('transaction_type')}
                  onChange={(val) =>
                    form.setValue('transaction_type', val as EmploymentTransactionType, {
                      shouldValidate: true,
                    })
                  }
                  options={TX_TYPE_OPTIONS}
                  placeholder="Pilih jenis transaksi"
                />
              </FormField>

              <FormField
                label="Tanggal Efektif"
                required
                htmlFor="tx-effective-date"
                error={form.formState.errors.effective_date?.message}
              >
                <DatePicker
                  id="tx-effective-date"
                  value={form.watch('effective_date') ?? ''}
                  onChange={(val) =>
                    form.setValue('effective_date', val, { shouldValidate: true })
                  }
                  placeholder="Pilih tanggal efektif"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Cabang Tujuan"
                required
                error={form.formState.errors.new_branch_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_branch_id')}
                  onChange={(val) =>
                    form.setValue('new_branch_id', val, { shouldValidate: true })
                  }
                  options={(branchesQuery.data ?? []).map((b) => ({
                    label: b.branch_name,
                    value: b.id,
                  }))}
                  placeholder="Pilih cabang"
                />
              </FormField>

              <FormField
                label="Departemen Tujuan"
                required
                error={form.formState.errors.new_department_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_department_id')}
                  onChange={(val) =>
                    form.setValue('new_department_id', val, { shouldValidate: true })
                  }
                  options={(departmentsQuery.data ?? []).map((d) => ({
                    label: d.department_name,
                    value: d.id,
                  }))}
                  placeholder="Pilih departemen"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Jabatan Tujuan"
                required
                error={form.formState.errors.new_position_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_position_id')}
                  onChange={(val) =>
                    form.setValue('new_position_id', val, { shouldValidate: true })
                  }
                  options={(positionsQuery.data ?? []).map((p) => ({
                    label: p.position_name,
                    value: p.id,
                  }))}
                  placeholder="Pilih jabatan"
                />
              </FormField>

              <FormField
                label="Level Jabatan Tujuan"
                required
                error={form.formState.errors.new_job_level_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_job_level_id')}
                  onChange={(val) =>
                    form.setValue('new_job_level_id', val, { shouldValidate: true })
                  }
                  options={(jobLevelsQuery.data ?? []).map((l) => ({
                    label: `${l.level_code} · ${l.level_name}`,
                    value: l.id,
                  }))}
                  placeholder="Pilih level"
                />
              </FormField>
            </div>

            <FormField
              label="Status Kepegawaian Baru"
              required
              error={form.formState.errors.new_employment_status?.message}
            >
              <SearchableSelect
                value={form.watch('new_employment_status')}
                onChange={(val) =>
                  form.setValue('new_employment_status', val as EmploymentStatus, {
                    shouldValidate: true,
                  })
                }
                options={EMP_STATUS_OPTIONS}
                placeholder="Pilih status"
              />
            </FormField>

            <FormField
              label="Alasan & Dasar Pertimbangan"
              required
              error={form.formState.errors.reason?.message}
            >
              <Input
                placeholder="Contoh: Promosi berdasarkan evaluasi kinerja semester II"
                {...form.register('reason')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Menyimpan...' : 'Ajukan Transaksi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approval / Rejection Confirmation Dialog */}
      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDecisionTarget(null);
            setDecisionNotes('');
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.decision === 'APPROVED'
                ? 'Setujui Transaksi Kepegawaian'
                : 'Tolak Transaksi Kepegawaian'}
            </DialogTitle>
            <DialogDescription>
              {decisionTarget?.tx.transaction_code} · {decisionTarget?.tx.employee_name}
            </DialogDescription>
          </DialogHeader>

          {decisionTarget ? (
            <div className="space-y-4">
              {decisionTarget.decision === 'APPROVED' ? (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-indigo-950">
                  <p className="font-semibold">Dampak Otomatis Persetujuan (BL-03-02 &amp; BL-03-05):</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    <li>
                      Catatan employment lama ditutup otomatis pada{' '}
                      <strong>{formatDateDMY(decisionTarget.tx.previous_employment_end_date)}</strong>.
                    </li>
                    <li>
                      Catatan employment baru berlaku mulai{' '}
                      <strong>{formatDateDMY(decisionTarget.tx.effective_date)}</strong>.
                    </li>
                    <li>Nomor Surat Keputusan (SK) akan dibuat otomatis dan dikunci.</li>
                  </ul>
                </div>
              ) : null}

              <FormField label="Catatan Keputusan">
                <Input
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Tambahkan catatan persetujuan atau alasan penolakan..."
                />
              </FormField>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionTarget(null)}>
              Batal
            </Button>
            <Button
              variant={decisionTarget?.decision === 'REJECTED' ? 'destructive' : 'default'}
              disabled={decisionMutation.isPending}
              onClick={() => {
                if (decisionTarget) {
                  decisionMutation.mutate({
                    id: decisionTarget.tx.id,
                    decision: decisionTarget.decision,
                    notes: decisionNotes,
                  });
                }
              }}
            >
              {decisionMutation.isPending
                ? 'Memproses...'
                : decisionTarget?.decision === 'APPROVED'
                  ? 'Konfirmasi Setujui'
                  : 'Konfirmasi Tolak'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transaction Detail Dialog */}
      <Dialog open={Boolean(selectedTx)} onOpenChange={() => setSelectedTx(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Detail Transaksi {selectedTx?.transaction_code}</DialogTitle>
            <DialogDescription>
              {selectedTx?.employee_name} ({selectedTx?.employee_number})
            </DialogDescription>
          </DialogHeader>
          {selectedTx ? (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-1.5 font-semibold uppercase tracking-wide text-slate-400">
                    Sebelum (Ditutup {formatDateDMY(selectedTx.previous_employment_end_date)})
                  </div>
                  <div className="space-y-1 text-slate-700">
                    <div>Cabang: {selectedTx.previous_branch_name}</div>
                    <div>Departemen: {selectedTx.previous_department_name}</div>
                    <div>Jabatan: {selectedTx.previous_position_name}</div>
                    <div>Level: {selectedTx.previous_job_level_name}</div>
                    <div>Status: {selectedTx.previous_employment_status}</div>
                  </div>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/30 p-3">
                  <div className="mb-1.5 font-semibold uppercase tracking-wide text-indigo-600">
                    Sesudah (Efektif {formatDateDMY(selectedTx.effective_date)})
                  </div>
                  <div className="space-y-1 text-slate-900">
                    <div>Cabang: {selectedTx.new_branch_name}</div>
                    <div>Departemen: {selectedTx.new_department_name}</div>
                    <div>Jabatan: {selectedTx.new_position_name}</div>
                    <div>Level: {selectedTx.new_job_level_name}</div>
                    <div>Status: {selectedTx.new_employment_status}</div>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div>
                  <span className="font-semibold text-slate-700">Alasan: </span>
                  {selectedTx.reason}
                </div>
                {selectedTx.generated_sk_number ? (
                  <div className="mt-1">
                    <span className="font-semibold text-slate-700">Nomor SK Otomatis: </span>
                    <span className="font-mono text-indigo-700">
                      {selectedTx.generated_sk_number}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
