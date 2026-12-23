import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, FilePenLine, XCircle } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY, formatDateTimeDMY } from '@/lib/utils';
import type {
  EmployeeChangeRequestItem,
  EmployeeChangeRequestStatus,
  EmployeeListItem,
  SensitiveEmployeeField,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  SearchInput,
  SegmentedFilter,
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

function applyStatusBadge(status: EmployeeChangeRequestItem['apply_status']) {
  switch (status) {
    case 'APPLIED':
      return <Badge variant="success">Applied</Badge>;
    case 'SCHEDULED':
      return <Badge variant="warning">Scheduled (BL-01-03)</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    default:
      return <Badge variant="info">Pending HRM</Badge>;
  }
}

export function EmployeeChangeRequestsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canApprove = hasPermission('employee.update');

  const [statusFilter, setStatusFilter] = useState<'ALL' | EmployeeChangeRequestStatus>('ALL');
  const [search, setSearch] = useState('');

  // Decision dialog state
  const [decisionTarget, setDecisionTarget] = useState<{
    item: EmployeeChangeRequestItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  // New request dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [fieldName, setFieldName] = useState<SensitiveEmployeeField>('bank_account');
  const [newValue, setNewValue] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  const qs = buildQueryString({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    search: search.trim() || undefined,
  });

  const requestsQuery = useQuery({
    queryKey: ['employee-change-requests', statusFilter, search],
    queryFn: async () =>
      (await apiRequest<EmployeeChangeRequestItem[]>(`/employees/change-requests${qs}`)).data,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'change-request-lookup'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
    enabled: createOpen,
  });

  const decisionMutation = useMutation({
    mutationFn: async () => {
      if (!decisionTarget) throw new Error('No target selected');
      return apiRequest<EmployeeChangeRequestItem>(
        `/employees/change-requests/${decisionTarget.item.id}/decision`,
        {
          method: 'PATCH',
          body: {
            decision: decisionTarget.decision,
            review_notes: reviewNotes.trim() || undefined,
          },
        }
      );
    },
    onSuccess: (res) => {
      const msg =
        res.data.apply_status === 'SCHEDULED'
          ? `Disetujui dan dijadwalkan untuk tanggal efektif ${res.data.effective_date} (BL-01-03).`
          : res.data.status === 'APPROVED'
            ? 'Perubahan data sensitif disetujui dan langsung diterapkan.'
            : 'Pengajuan perubahan data ditolak.';
      notifySuccess('Keputusan tersimpan', msg);
      setDecisionTarget(null);
      setReviewNotes('');
      void queryClient.invalidateQueries({ queryKey: ['employee-change-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError('Gagal memproses keputusan', err instanceof ApiError ? err.message : undefined);
    },
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest<EmployeeChangeRequestItem>('/employees/change-requests', {
        method: 'POST',
        body: {
          employee_id: selectedEmployeeId,
          field_name: fieldName,
          new_value: newValue.trim(),
          effective_date: effectiveDate,
          reason: reason.trim(),
        },
      }),
    onSuccess: () => {
      notifySuccess(
        'Pengajuan berhasil dibuat',
        'Perubahan atribut sensitif menunggu persetujuan HRM (BL-01-02).'
      );
      setCreateOpen(false);
      setSelectedEmployeeId('');
      setNewValue('');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['employee-change-requests'] });
    },
    onError: (err) => {
      notifyError('Gagal mengirim pengajuan', err instanceof ApiError ? err.message : undefined);
    },
  });

  const columns: ColumnDef<EmployeeChangeRequestItem>[] = [
    {
      key: 'employee',
      header: 'Karyawan',
      render: (r) => (
        <div className="text-xs">
          <Link
            to={`/employees/${r.employee_id}`}
            className="font-semibold text-slate-900 hover:text-indigo-600"
          >
            {r.employee_name}
          </Link>
          <p className="font-mono text-slate-500">{r.employee_number}</p>
        </div>
      ),
    },
    {
      key: 'field',
      header: 'Atribut & Perubahan',
      render: (r) => (
        <div className="space-y-1 text-xs">
          <Badge variant="outline">{r.field_label}</Badge>
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 line-through">
              {r.old_value}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" />
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
              {r.new_value}
            </span>
          </div>
          <p className="text-slate-500">Alasan: {r.reason}</p>
        </div>
      ),
    },
    {
      key: 'effective_date',
      header: 'Tanggal Efektif',
      render: (r) => (
        <div className="text-xs tabular-nums">
          <p className="font-semibold text-slate-900">{formatDateDMY(r.effective_date)}</p>
          <p className="text-slate-500">Diajukan {formatDateTimeDMY(r.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="space-y-1">
          {applyStatusBadge(r.apply_status)}
          {r.reviewed_by_name ? (
            <p className="text-[11px] text-slate-500">Oleh {r.reviewed_by_name}</p>
          ) : null}
          {r.review_notes ? (
            <p className="text-[11px] italic text-slate-500">"{r.review_notes}"</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-right',
      render: (r) => {
        if (!canApprove || r.status !== 'PENDING') {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              onClick={() => setDecisionTarget({ item: r, decision: 'APPROVED' })}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-rose-200 text-rose-700 hover:bg-rose-50"
              onClick={() => setDecisionTarget({ item: r, decision: 'REJECTED' })}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Change Approval Queue"
        description="Antrean persetujuan HRM untuk perubahan atribut sensitif karyawan (NIK, NPWP, rekening, status perkawinan, tanggungan, alamat — BL-01-02)."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/employees">
                <ArrowLeft className="h-4 w-4" />
                Back to Employees
              </Link>
            </Button>
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <FilePenLine className="h-4 w-4" />
              Ajukan Perubahan
            </Button>
          </>
        }
      />

      <FilterPanel
        hasActiveFilters={statusFilter !== 'ALL' || Boolean(search)}
        onReset={() => {
          setStatusFilter('ALL');
          setSearch('');
        }}
      >
        <SegmentedFilter
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as 'ALL' | EmployeeChangeRequestStatus)}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'PENDING', label: 'Pending' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari karyawan, atribut, alasan..."
        />
      </FilterPanel>

      {requestsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading change requests..." />
      ) : requestsQuery.isError ? (
        <ErrorState onRetry={() => void requestsQuery.refetch()} />
      ) : !requestsQuery.data?.length ? (
        <EmptyState
          title="Tidak ada antrean perubahan data"
          description="Belum ada pengajuan perubahan atribut sensitif yang sesuai filter."
        />
      ) : (
        <DataTable
          columns={columns}
          data={requestsQuery.data}
          rowKey={(r) => r.id}
        />
      )}

      {/* Decision Dialog */}
      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDecisionTarget(null);
            setReviewNotes('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.decision === 'APPROVED'
                ? 'Setujui Perubahan Data Sensitif'
                : 'Tolak Perubahan Data Sensitif'}
            </DialogTitle>
            <DialogDescription>
              {decisionTarget
                ? `${decisionTarget.item.employee_name} — ${decisionTarget.item.field_label} (Efektif ${formatDateDMY(decisionTarget.item.effective_date)})`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Catatan Reviewer (Opsional)" htmlFor="review_notes">
              <Input
                id="review_notes"
                placeholder="Contoh: Dokumen pendukung telah diverifikasi"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDecisionTarget(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant={decisionTarget?.decision === 'REJECTED' ? 'destructive' : 'default'}
              disabled={decisionMutation.isPending}
              onClick={() => decisionMutation.mutate()}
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

      {/* New Change Request Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Perubahan Data Sensitif</DialogTitle>
            <DialogDescription>
              Perubahan akan masuk ke antrean persetujuan HRM sebelum diterapkan (BL-01-02).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Karyawan" htmlFor="req_employee_id" required>
              <SearchableSelect
                id="req_employee_id"
                value={selectedEmployeeId}
                onChange={setSelectedEmployeeId}
                placeholder="Pilih karyawan..."
                searchPlaceholder="Cari karyawan..."
                options={(employeesQuery.data ?? []).map((e) => ({
                  value: e.id,
                  label: e.full_name,
                  description: e.employee_number,
                }))}
              />
            </FormField>
            <FormField label="Atribut Sensitif" htmlFor="req_field_name" required>
              <SearchableSelect
                id="req_field_name"
                value={fieldName}
                onChange={(v) => setFieldName(v as SensitiveEmployeeField)}
                options={[
                  { value: 'nik', label: 'NIK (KTP)' },
                  { value: 'npwp', label: 'NPWP' },
                  { value: 'bank_account', label: 'Rekening Bank' },
                  { value: 'marital_status', label: 'Status Perkawinan' },
                  { value: 'dependents_count', label: 'Jumlah Tanggungan' },
                  { value: 'residential_address', label: 'Alamat Domisili' },
                ]}
              />
            </FormField>
            <FormField label="Nilai Baru" htmlFor="req_new_value" required>
              <Input
                id="req_new_value"
                placeholder="Masukkan nilai baru"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
              />
            </FormField>
            <FormField label="Tanggal Efektif" htmlFor="req_effective_date">
              <Input
                id="req_effective_date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
              />
            </FormField>
            <FormField label="Alasan Perubahan" htmlFor="req_reason" required>
              <Input
                id="req_reason"
                placeholder="Jelaskan alasan perubahan data"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={
                !selectedEmployeeId || !newValue.trim() || !reason.trim() || createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default EmployeeChangeRequestsPage;
