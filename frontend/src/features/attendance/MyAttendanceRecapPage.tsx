import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  Timer,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { currentMonthIso, formatDateDMY } from '@/lib/utils';
import type { AttendanceRecord } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  MonthYearPicker,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function MyAttendanceRecapPage() {
  const [month, setMonth] = useState(() => currentMonthIso());

  const recapQuery = useQuery({
    queryKey: ['attendance', 'my-recap', month],
    queryFn: async () =>
      (await apiRequest<AttendanceRecord[]>(`/attendance/my-recap?month=${month}`)).data,
  });

  const rows = recapQuery.data ?? [];

  const stats = useMemo(() => {
    const present = rows.filter((r) => r.status === 'PRESENT').length;
    const late = rows.filter((r) => r.status === 'LATE').length;
    const totalLateMinutes = rows.reduce((sum, r) => sum + (r.late_minutes ?? 0), 0);
    const totalEarlyMinutes = rows.reduce((sum, r) => sum + (r.early_leave_minutes ?? 0), 0);
    const totalHours =
      Math.round(rows.reduce((sum, r) => sum + (r.work_hours ?? 0), 0) * 10) / 10;
    return { present, late, totalLateMinutes, totalEarlyMinutes, totalHours };
  }, [rows]);

  const columns: ColumnDef<AttendanceRecord>[] = [
    {
      key: 'attendance_date',
      header: 'Tanggal & Shift',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">
            {formatDateDMY(r.attendance_date)}
          </p>
          <p className="text-[11px] text-slate-500">{r.shift_name ?? 'Regular Office'}</p>
        </div>
      ),
    },
    {
      key: 'clock_window',
      header: 'Jam Efektif (Asli)',
      render: (r) => (
        <div className="space-y-0.5 tabular-nums">
          <p className="font-mono text-xs font-semibold text-slate-900">
            {r.clock_in ?? '--:--'} → {r.clock_out ?? '--:--'}
          </p>
          {r.original_clock_in || r.original_clock_out ? (
            <p className="font-mono text-[11px] text-slate-500">
              Asli: {r.original_clock_in ?? '--:--'} → {r.original_clock_out ?? '--:--'}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'metrics',
      header: 'Telat / Pulang Awal',
      render: (r) => (
        <div className="space-y-0.5 text-xs">
          <p className={r.late_minutes ? 'font-medium text-amber-700' : 'text-slate-500'}>
            Telat: {r.late_minutes ?? 0} mnt
          </p>
          <p className={r.early_leave_minutes ? 'font-medium text-amber-700' : 'text-slate-500'}>
            Pulang awal: {r.early_leave_minutes ?? 0} mnt
          </p>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Sumber & Geofence',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{r.source ?? 'WEB_PWA'}</Badge>
          {r.geofence_status === 'OUT_OF_RADIUS' ? (
            <Badge variant="danger">
              <MapPin className="mr-1 h-3 w-3" />
              Luar Radius
            </Badge>
          ) : r.geofence_status === 'IN_RADIUS' ? (
            <Badge variant="success">Dalam Radius</Badge>
          ) : (
            <Badge variant="secondary">{r.work_mode}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={r.status} />
          {r.has_pending_correction ? <Badge variant="info">Koreksi Pending</Badge> : null}
          {r.is_period_locked ? <Badge variant="secondary">Terkunci</Badge> : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" asChild>
            <Link to={`/attendance/corrections?date=${r.attendance_date}`}>
              <FileCheck2 className="h-3.5 w-3.5" />
              Ajukan Koreksi
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekap Kehadiran Saya"
        description="Ringkasan bulanan keterlambatan, pulang awal, total jam kerja, dan riwayat koreksi pribadi."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/attendance">
                <Clock className="h-4 w-4" />
                Absen Hari Ini
              </Link>
            </Button>
            <Button asChild>
              <Link to="/attendance/corrections">
                <FileCheck2 className="h-4 w-4" />
                Ajukan Koreksi
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Hadir Tepat Waktu</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {stats.present} hari
                </p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Terlambat (BL-09-02)</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {stats.late} hari
                </p>
                <p className="text-[11px] text-amber-700">{stats.totalLateMinutes} menit total</p>
              </div>
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Pulang Awal</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {stats.totalEarlyMinutes} mnt
                </p>
              </div>
              <Clock className="h-5 w-5 text-slate-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Jam Kerja</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {stats.totalHours} jam
                </p>
              </div>
              <Timer className="h-5 w-5 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <FilterPanel
        hasActiveFilters={month !== currentMonthIso()}
        onReset={() => setMonth(currentMonthIso())}
      >
        <MonthYearPicker
          ariaLabel="Pilih periode bulan"
          value={month}
          onChange={setMonth}
          className="min-w-[180px]"
        />
      </FilterPanel>

      {recapQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat rekap kehadiran saya..." />
      ) : recapQuery.isError ? (
        <ErrorState onRetry={() => void recapQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada catatan kehadiran"
          description={`Tidak ada riwayat absensi untuk periode ${month}.`}
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.id} />
      )}
    </div>
  );
}

export default MyAttendanceRecapPage;
