import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Lock, Plus, X } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { AttendanceCorrectionItem, WorkMode } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchInput,
  SegmentedFilter,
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

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AttendanceCorrectionsPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const canCreate = hasPermission('attendance.create');
  const updateScope = permissionScope('attendance.update');
  const canDecide =
    hasPermission('attendance.update') && (updateScope === 'DEPARTMENT' || updateScope === 'ALL');

  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [attDate, setAttDate] = useState(() => searchParams.get('date') || todayIso());
  const [reqIn, setReqIn] = useState('08:55');
  const [reqOut, setReqOut] = useState('17:15');
  const [workMode, setWorkMode] = useState<WorkMode>('WFO');
  const [reason, setReason] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const [decisionTarget, setDecisionTarget] = useState<{
    item: AttendanceCorrectionItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const correctionsQuery = useQuery({
    queryKey: ['attendance', 'corrections', statusFilter, search],
    queryFn: async () =>
      (
        await apiRequest<AttendanceCorrectionItem[]>(
          `/attendance/corrections${buildQueryString({
            status: statusFilter || undefined,
            search: search || undefined,
          })}`
        )
      ).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendanceCorrectionItem>('/attendance/corrections', {
        method: 'POST',
        body: {
          attendance_date: attDate,
          requested_clock_in: reqIn || null,
          requested_clock_out: reqOut || null,
          work_mode: workMode,
          reason,
          attachment_name: attachmentName || null,
        },
      }),
    onSuccess: (res) => {
      const msg = res.data.is_locked_period_adjustment
        ? `Periode terkunci — dicatat sebagai penyesuaian periode ${res.data.adjustment_target_period} (BRL-03).`
        : 'Nilai asli tetap tersimpan hingga koreksi disetujui (BL-09-04).';
      notifySuccess('Pengajuan koreksi dikirim', msg);
      setCreateOpen(false);
      setReason('');
      setAttachmentName('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      notifyError('Gagal mengajukan koreksi', err instanceof ApiError ? err.message : undefined);
    },
  });

  const decideMutation = useMutation({
    mutationFn: async () => {
      if (!decisionTarget) throw new Error('No target');
      return apiRequest<AttendanceCorrectionItem>(
        `/attendance/corrections/${decisionTarget.item.id}/decision`,
        {
          method: 'PATCH',
          body: {
            decision: decisionTarget.decision,
            review_notes: reviewNotes || undefined,
          },
        }
      );
    },
    onSuccess: (res) => {
      notifySuccess(
        res.data.status === 'APPROVED' ? 'Koreksi disetujui' : 'Koreksi ditolak',
        res.data.is_locked_period_adjustment && res.data.status === 'APPROVED'
          ? `Dicatat sebagai penyesuaian periode ${res.data.adjustment_target_period}.`
          : undefined
      );
      setDecisionTarget(null);
      setReviewNotes('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      notifyError('Gagal memproses koreksi', err instanceof ApiError ? err.message : undefined);
    },
  });

  const rows = correctionsQuery.data ?? [];

  const columns: ColumnDef<AttendanceCorrectionItem>[] = [
    {
      key: 'employee',
      header: 'Karyawan & Tanggal',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.employee_name}</p>
          <p className="text-xs text-slate-500">
            {r.employee_number} · {formatDateDMY(r.attendance_date)}
          </p>
        </div>
      ),
    },
    {
      key: 'values',
      header: 'Nilai Asli → Usulan (BL-09-04)',
      render: (r) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          <p className="text-slate-500">
            Asli: {r.original_clock_in ?? '--:--'} → {r.original_clock_out ?? '--:--'}
          </p>
          <p className="font-semibold text-slate-900">
            Usulan: {r.requested_clock_in ?? '--:--'} → {r.requested_clock_out ?? '--:--'}
          </p>
          {r.status === 'APPROVED' ? (
            <p className="text-emerald-700">
              Efektif: {r.effective_clock_in ?? '--:--'} → {r.effective_clock_out ?? '--:--'}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Alasan & Dampak Periode',
      render: (r) => (
        <div className="max-w-xs space-y-1 text-xs">
          <p className="text-slate-700">{r.reason}</p>
          {r.is_locked_period_adjustment ? (
            <Badge variant="warning">
              <Lock className="mr-1 h-3 w-3" />
              Penyesuaian Periode {r.adjustment_target_period} (BRL-03)
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status} />
          {r.reviewed_by_name ? (
            <p className="text-[11px] text-slate-500">Oleh {r.reviewed_by_name}</p>
          ) : null}
        </div>
      ),
    },
    ...(canDecide
      ? [
          {
            key: 'actions',
            header: 'Persetujuan',
            className: 'text-right',
            render: (r: AttendanceCorrectionItem) =>
              r.status === 'PENDING' ? (
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDecisionTarget({ item: r, decision: 'APPROVED' });
                      setReviewNotes('');
                    }}
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Setujui
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDecisionTarget({ item: r, decision: 'REJECTED' });
                      setReviewNotes('');
                    }}
                  >
                    <X className="h-3.5 w-3.5 text-rose-600" />
                    Tolak
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-slate-400">Selesai</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengajuan Koreksi Kehadiran"
        description="Koreksi jam masuk/pulang dengan penyimpanan nilai asli (BL-09-04) dan penyesuaian periode terkunci (BL-09-05 / BRL-03)."
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Ajukan Koreksi
            </Button>
          ) : null
        }
      />

      <FilterPanel
        hasActiveFilters={Boolean(statusFilter || search)}
        onReset={() => {
          setStatusFilter('');
          setSearch('');
        }}
      >
        <SegmentedFilter
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: 'Semua', value: '' },
            { label: 'Pending', value: 'PENDING' },
            { label: 'Disetujui', value: 'APPROVED' },
            { label: 'Ditolak', value: 'REJECTED' },
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari nama karyawan atau alasan..."
        />
      </FilterPanel>

      {correctionsQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat daftar koreksi kehadiran..." />
      ) : correctionsQuery.isError ? (
        <ErrorState onRetry={() => void correctionsQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada pengajuan koreksi"
          description="Tidak ada permintaan koreksi kehadiran pada filter ini."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.id} />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Koreksi Kehadiran</DialogTitle>
            <DialogDescription>
              Nilai asli kehadiran tetap disimpan untuk audit. Jika tanggal berada di periode
              terkunci, koreksi akan menjadi penyesuaian periode berikutnya (BRL-03).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Tanggal Kehadiran" htmlFor="corr-date" required>
                <Input
                  id="corr-date"
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                />
              </FormField>
              <FormField label="Mode Kerja" htmlFor="corr-mode">
                <select
                  id="corr-mode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="WFO">WFO</option>
                  <option value="WFH">WFH</option>
                  <option value="FIELD">Field</option>
                </select>
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Jam Masuk Usulan" htmlFor="corr-in">
                <Input
                  id="corr-in"
                  type="time"
                  value={reqIn}
                  onChange={(e) => setReqIn(e.target.value)}
                />
              </FormField>
              <FormField label="Jam Pulang Usulan" htmlFor="corr-out">
                <Input
                  id="corr-out"
                  type="time"
                  value={reqOut}
                  onChange={(e) => setReqOut(e.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Alasan Koreksi" htmlFor="corr-reason" required>
              <Input
                id="corr-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Lupa clock out setelah rapat klien..."
              />
            </FormField>
            <FormField label="Lampiran Bukti (Opsional)" htmlFor="corr-attach">
              <Input
                id="corr-attach"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="contoh: screenshot-absen.png"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button
              disabled={createMutation.isPending || !reason.trim()}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(decisionTarget)} onOpenChange={(o) => (!o ? setDecisionTarget(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.decision === 'APPROVED' ? 'Setujui Koreksi' : 'Tolak Koreksi'}
            </DialogTitle>
            <DialogDescription>
              {decisionTarget?.item.employee_name} ·{' '}
              {decisionTarget ? formatDateDMY(decisionTarget.item.attendance_date) : ''}
            </DialogDescription>
          </DialogHeader>
          <FormField label="Catatan Peninjau (Opsional)" htmlFor="corr-review-notes">
            <Input
              id="corr-review-notes"
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Catatan persetujuan / alasan penolakan..."
            />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionTarget(null)}>
              Batal
            </Button>
            <Button
              variant={decisionTarget?.decision === 'REJECTED' ? 'destructive' : 'default'}
              disabled={decideMutation.isPending}
              onClick={() => decideMutation.mutate()}
            >
              {decideMutation.isPending ? 'Memproses...' : 'Konfirmasi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AttendanceCorrectionsPage;
