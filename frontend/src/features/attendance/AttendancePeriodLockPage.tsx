import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Lock, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { AttendancePeriodItem, PayrollAttendanceSnapshotItem } from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

export function AttendancePeriodLockPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const readScope = permissionScope('attendance.read');
  const isAllowed = readScope === 'ALL';
  const canLock = hasPermission('attendance.update') && readScope === 'ALL';

  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [lockTarget, setLockTarget] = useState<AttendancePeriodItem | null>(null);

  const periodsQuery = useQuery({
    queryKey: ['attendance', 'periods'],
    queryFn: async () => (await apiRequest<AttendancePeriodItem[]>('/attendance/periods')).data,
    enabled: isAllowed,
  });

  const activePeriodCode = selectedPeriod ?? periodsQuery.data?.[0]?.period ?? null;

  const snapshotQuery = useQuery({
    queryKey: ['attendance', 'periods', activePeriodCode, 'payroll-snapshot'],
    queryFn: async () =>
      (
        await apiRequest<PayrollAttendanceSnapshotItem[]>(
          `/attendance/periods/${activePeriodCode}/payroll-snapshot`
        )
      ).data,
    enabled: isAllowed && Boolean(activePeriodCode),
  });

  const lockMutation = useMutation({
    mutationFn: async (period: string) =>
      apiRequest<AttendancePeriodItem>(`/attendance/periods/${period}/lock`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      notifySuccess(
        `Periode ${res.data.label} dikunci & dikirim ke Payroll (INT-04)`,
        `Referensi batch: ${res.data.payroll_batch_ref}`
      );
      setLockTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'locked-periods'] });
    },
    onError: (err) => {
      notifyError('Gagal mengunci periode', err instanceof ApiError ? err.message : undefined);
    },
  });

  if (!isAllowed) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Penguncian Periode Kehadiran"
          description="Kunci periode cut-off kehadiran dan kirim rekap efektif per karyawan ke Payroll (INT-04)."
        />
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="flex items-start gap-3 p-6">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold text-rose-900">Akses Ditolak</p>
              <p className="mt-1 text-sm text-rose-700">
                Penguncian Periode Kehadiran hanya tersedia untuk HR/Payroll Admin (scope ALL).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const periods = periodsQuery.data ?? [];
  const snapshots = snapshotQuery.data ?? [];

  const snapshotColumns: ColumnDef<PayrollAttendanceSnapshotItem>[] = [
    {
      key: 'employee',
      header: 'Karyawan',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.employee_name}</p>
          <p className="text-xs text-slate-500">
            {r.employee_number} · {r.department_name}
          </p>
        </div>
      ),
    },
    {
      key: 'present_days',
      header: 'Hadir',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.present_days}</span>,
    },
    {
      key: 'late',
      header: 'Telat',
      render: (r) => (
        <span className="font-mono text-xs text-amber-700">
          {r.late_days}x ({r.late_minutes} mnt)
        </span>
      ),
    },
    {
      key: 'absent_leave',
      header: 'Cuti / Alpha',
      render: (r) => (
        <span className="font-mono text-xs">
          {r.leave_days} / {r.absent_days}
        </span>
      ),
    },
    {
      key: 'prior_period_adjustments',
      header: 'Penyesuaian Periode Lalu (BRL-03)',
      render: (r) =>
        r.prior_period_adjustments > 0 ? (
          <Badge variant="info">{r.prior_period_adjustments} penyesuaian</Badge>
        ) : (
          <span className="text-xs text-slate-400">0</span>
        ),
    },
    {
      key: 'total_work_hours',
      header: 'Total Jam',
      className: 'text-right',
      render: (r) => (
        <span className="font-mono text-xs font-semibold tabular-nums">
          {r.total_work_hours} jam
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penguncian Periode Kehadiran"
        description="Kunci cut-off periode (BL-09-05) dan kirim snapshot rekap efektif ke Payroll (INT-04 / BL-09-06)."
      />

      {periodsQuery.isLoading ? (
        <LoadingState label="Memuat daftar periode kehadiran..." />
      ) : periodsQuery.isError ? (
        <ErrorState onRetry={() => void periodsQuery.refetch()} />
      ) : periods.length === 0 ? (
        <EmptyState
          title="Belum ada periode kehadiran"
          description="Periode kehadiran bulanan belum tersedia."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {periods.map((per) => {
            const isSelected = activePeriodCode === per.period;
            return (
              <Card
                key={per.period}
                className={isSelected ? 'border-blue-400 ring-1 ring-blue-200' : ''}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{per.label}</CardTitle>
                      <CardDescription>
                        Periode <span className="font-mono">{per.period}</span> · Cut-off{' '}
                        {formatDateDMY(per.cutoff_date)}
                      </CardDescription>
                    </div>
                    <Badge variant={per.status === 'LOCKED' ? 'success' : 'warning'}>
                      {per.status === 'LOCKED' ? 'Terkunci' : 'Terbuka'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>{per.employee_count} karyawan</span>
                    {per.pending_correction_count > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {per.pending_correction_count} koreksi masih pending
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Tidak ada koreksi pending
                      </span>
                    )}
                  </div>

                  {per.payroll_batch_ref ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-800">
                      <p className="font-semibold">
                        Terkirim ke Payroll (INT-04) · Batch {per.payroll_batch_ref}
                      </p>
                      <p className="text-[11px]">
                        Dikunci oleh {per.locked_by} pada{' '}
                        {per.locked_at ? per.locked_at.slice(0, 16).replace('T', ' ') : '-'}
                      </p>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedPeriod(per.period)}
                    >
                      Lihat Snapshot INT-04
                    </Button>
                    {per.status === 'OPEN' && canLock ? (
                      <Button size="sm" onClick={() => setLockTarget(per)}>
                        <Lock className="h-3.5 w-3.5" />
                        Kunci & Kirim ke Payroll
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activePeriodCode ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Pratinjau Rekap Pengiriman Payroll INT-04 ({activePeriodCode})
            </h2>
          </div>
          {snapshotQuery.isLoading ? (
            <LoadingState variant="table" label="Memuat snapshot payroll..." />
          ) : snapshotQuery.isError ? (
            <ErrorState onRetry={() => void snapshotQuery.refetch()} />
          ) : snapshots.length === 0 ? (
            <EmptyState
              title="Snapshot kosong"
              description="Belum ada rekap karyawan untuk periode ini."
            />
          ) : (
            <DataTable
              columns={snapshotColumns}
              data={snapshots}
              rowKey={(r) => r.employee_id}
            />
          )}
        </div>
      ) : null}

      <ConfirmationDialog
        open={Boolean(lockTarget)}
        onOpenChange={(o) => (!o ? setLockTarget(null) : null)}
        title={`Kunci Periode ${lockTarget?.label ?? ''}?`}
        description="Setelah dikunci (BL-09-05), rekap kehadiran per karyawan akan langsung dikirim ke modul Payroll (INT-04 / BL-09-06). Koreksi setelah penguncian akan dicatat sebagai penyesuaian periode berikutnya (BRL-03)."
        confirmLabel="Kunci & Kirim ke Payroll"
        isPending={lockMutation.isPending}
        onConfirm={() => {
          if (lockTarget) lockMutation.mutate(lockTarget.period);
        }}
      />
    </div>
  );
}

export default AttendancePeriodLockPage;
