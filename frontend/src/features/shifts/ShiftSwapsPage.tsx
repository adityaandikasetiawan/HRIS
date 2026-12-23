import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, XCircle } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import type { RosterAssignmentItem, ShiftSwapRequestItem, ShiftSwapStatus } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SegmentedFilter,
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

export default function ShiftSwapsPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('attendance.create');
  const canApprove =
    hasPermission('attendance.update') && permissionScope('attendance.update') !== 'OWN';

  const [statusFilter, setStatusFilter] = useState<'ALL' | ShiftSwapStatus>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [requesterRosterId, setRequesterRosterId] = useState('');
  const [targetRosterId, setTargetRosterId] = useState('');
  const [reason, setReason] = useState('');

  const [decisionTarget, setDecisionTarget] = useState<{
    item: ShiftSwapRequestItem;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const swapsQuery = useQuery({
    queryKey: ['shifts', 'swaps', statusFilter],
    queryFn: async () => {
      const qs = buildQueryString({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      const res = await apiRequest<ShiftSwapRequestItem[]>(`/shifts/swaps${qs}`);
      return res.data ?? [];
    },
  });

  const rosterQuery = useQuery({
    queryKey: ['shifts', 'roster', 'for-swap'],
    enabled: createOpen,
    queryFn: async () => {
      const res = await apiRequest<RosterAssignmentItem[]>('/shifts/roster');
      return res.data ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest<ShiftSwapRequestItem>('/shifts/swaps', {
        method: 'POST',
        body: {
          requester_roster_id: requesterRosterId,
          target_roster_id: targetRosterId,
          reason,
        },
      }),
    onSuccess: () => {
      notifySuccess('Pengajuan tukar shift terkirim. Menunggu persetujuan Manager (BL-10-02).');
      setCreateOpen(false);
      setRequesterRosterId('');
      setTargetRosterId('');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'swaps'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal mengajukan tukar shift.');
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async () => {
      if (!decisionTarget) throw new Error('Target tidak ditemukan');
      return apiRequest<ShiftSwapRequestItem>(
        `/shifts/swaps/${decisionTarget.item.id}/decision`,
        {
          method: 'PATCH',
          body: {
            decision: decisionTarget.decision,
            review_notes: reviewNotes || undefined,
          },
        }
      );
    },
    onSuccess: () => {
      const approved = decisionTarget?.decision === 'APPROVED';
      notifySuccess(
        approved
          ? 'Tukar shift disetujui dan roster otomatis diperbarui (BL-10-02).'
          : 'Permintaan tukar shift ditolak.'
      );
      setDecisionTarget(null);
      setReviewNotes('');
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'swaps'] });
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'roster'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal memproses keputusan tukar shift.');
    },
  });

  const items = swapsQuery.data ?? [];

  const columns = useMemo<ColumnDef<ShiftSwapRequestItem>[]>(
    () => [
      {
        key: 'requester',
        header: 'Pemohon & Jadwal Asal',
        render: (row) => (
          <div>
            <div className="font-medium text-slate-900">{row.requester_name}</div>
            <div className="text-xs text-slate-500">
              {row.requester_date} · {row.requester_shift_code} ({row.requester_shift_name})
            </div>
          </div>
        ),
      },
      {
        key: 'target',
        header: 'Rekan Pengganti & Jadwal Target',
        render: (row) => (
          <div>
            <div className="font-medium text-slate-900">{row.target_name}</div>
            <div className="text-xs text-slate-500">
              {row.target_date} · {row.target_shift_code} ({row.target_shift_name})
            </div>
          </div>
        ),
      },
      {
        key: 'reason',
        header: 'Alasan',
        render: (row) => (
          <div className="max-w-xs text-xs text-slate-700">
            <p>{row.reason}</p>
            {row.review_notes && (
              <p className="mt-1 text-slate-500">Catatan peninjau: {row.review_notes}</p>
            )}
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => (
          <div>
            <StatusBadge status={row.status} />
            {row.reviewed_by_name && (
              <div className="mt-1 text-xs text-slate-500">Oleh {row.reviewed_by_name}</div>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        header: 'Persetujuan MGR',
        render: (row) => {
          if (row.status !== 'PENDING') {
            return <span className="text-xs text-slate-400">Selesai</span>;
          }
          if (!canApprove) {
            return <span className="text-xs text-slate-400">Menunggu MGR</span>;
          }
          return (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                onClick={() => {
                  setReviewNotes('');
                  setDecisionTarget({ item: row, decision: 'APPROVED' });
                }}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                Setujui
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-rose-200 text-rose-700 hover:bg-rose-50"
                onClick={() => {
                  setReviewNotes('');
                  setDecisionTarget({ item: row, decision: 'REJECTED' });
                }}
              >
                <XCircle className="mr-1 h-3.5 w-3.5" />
                Tolak
              </Button>
            </div>
          );
        },
      },
    ],
    [canApprove]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tukar Shift"
        description="Ajukan pertukaran jadwal antar karyawan. Persetujuan Manager otomatis memperbarui roster kedua karyawan (SCR-HR10-03 · BL-10-02)."
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Ajukan Tukar Shift
            </Button>
          ) : undefined
        }
      />

      <FilterPanel>
        <SegmentedFilter
          value={statusFilter}
          onChange={(val) => setStatusFilter(val as 'ALL' | ShiftSwapStatus)}
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: 'PENDING', label: 'Menunggu MGR' },
            { value: 'APPROVED', label: 'Disetujui' },
            { value: 'REJECTED', label: 'Ditolak' },
          ]}
        />
      </FilterPanel>

      {swapsQuery.isLoading ? (
        <LoadingState variant="table" />
      ) : swapsQuery.isError ? (
        <ErrorState
          title="Gagal memuat permintaan tukar shift"
          message={
            swapsQuery.error instanceof Error
              ? swapsQuery.error.message
              : 'Terjadi kesalahan saat mengambil data tukar shift.'
          }
          onRetry={() => void swapsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada permintaan tukar shift"
          description="Pengajuan tukar shift antar karyawan akan muncul di sini untuk ditinjau Manager."
          action={
            canCreate ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Ajukan Tukar Shift
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable columns={columns} data={items} rowKey={(row) => row.id} />
      )}

      {/* Create Swap Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajukan Tukar Shift</DialogTitle>
            <DialogDescription>
              Pilih jadwal asal dan jadwal rekan pengganti. Roster baru aktif setelah disetujui
              Manager (BL-10-02).
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
          >
            <FormField label="Jadwal Asal (Pemohon)" htmlFor="swap-requester-roster" required>
              <select
                id="swap-requester-roster"
                value={requesterRosterId}
                onChange={(e) => setRequesterRosterId(e.target.value)}
                required
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Pilih jadwal asal...</option>
                {(rosterQuery.data ?? [])
                  .filter((r) => !r.period_locked)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.work_date} · {r.employee_name} — {r.shift_code} ({r.shift_name})
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label="Jadwal Rekan Pengganti" htmlFor="swap-target-roster" required>
              <select
                id="swap-target-roster"
                value={targetRosterId}
                onChange={(e) => setTargetRosterId(e.target.value)}
                required
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Pilih jadwal pengganti...</option>
                {(rosterQuery.data ?? [])
                  .filter((r) => !r.period_locked && r.id !== requesterRosterId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.work_date} · {r.employee_name} — {r.shift_code} ({r.shift_name})
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label="Alasan Pertukaran" htmlFor="swap-reason" required>
              <Input
                id="swap-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Jelaskan alasan tukar shift..."
                required
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Dialog */}
      <Dialog open={Boolean(decisionTarget)} onOpenChange={(open) => !open && setDecisionTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.decision === 'APPROVED'
                ? 'Setujui Tukar Shift'
                : 'Tolak Tukar Shift'}
            </DialogTitle>
            <DialogDescription>
              {decisionTarget?.decision === 'APPROVED'
                ? `Menyetujui permintaan ini akan otomatis menukar shift antara ${decisionTarget?.item.requester_name} dan ${decisionTarget?.item.target_name} di Roster (BL-10-02).`
                : `Tolak permintaan tukar shift dari ${decisionTarget?.item.requester_name}.`}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              decisionMutation.mutate();
            }}
          >
            <FormField label="Catatan Peninjau" htmlFor="swap-review-notes">
              <Input
                id="swap-review-notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Catatan keputusan opsional..."
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDecisionTarget(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={decisionMutation.isPending}>
                {decisionMutation.isPending
                  ? 'Memproses...'
                  : decisionTarget?.decision === 'APPROVED'
                    ? 'Konfirmasi Setujui'
                    : 'Konfirmasi Tolak'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
