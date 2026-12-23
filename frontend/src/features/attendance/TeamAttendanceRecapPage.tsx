import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileCheck2, ShieldAlert, Users } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, buildQueryString } from '@/lib/api-client';
import { currentMonthIso } from '@/lib/utils';
import type { AttendanceRecapRow } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  MonthYearPicker,
  PageHeader,
  SearchInput,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function TeamAttendanceRecapPage() {
  const { permissionScope } = useAuth();
  const readScope = permissionScope('attendance.read');
  const isAllowed = readScope === 'DEPARTMENT' || readScope === 'ALL';

  const [month, setMonth] = useState(() => currentMonthIso());
  const [search, setSearch] = useState('');

  const teamQuery = useQuery({
    queryKey: ['attendance', 'team-recap', month, search],
    queryFn: async () =>
      (
        await apiRequest<AttendanceRecapRow[]>(
          `/attendance/team-recap${buildQueryString({ month, search: search || undefined })}`
        )
      ).data,
    enabled: isAllowed,
  });

  if (!isAllowed) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Rekap Kehadiran Tim"
          description="Ringkasan kehadiran bulanan untuk anggota tim / departemen Anda."
        />
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="flex items-start gap-3 p-6">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold text-rose-900">Akses Ditolak</p>
              <p className="mt-1 text-sm text-rose-700">
                Halaman Rekap Kehadiran Tim hanya dapat diakses oleh Manager (scope DEPARTMENT) atau
                HR Admin (scope ALL).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const rows = teamQuery.data ?? [];
  const totalLate = rows.reduce((s, r) => s + r.late_days, 0);
  const totalPending = rows.reduce((s, r) => s + r.pending_corrections, 0);
  const totalOutGeo = rows.reduce((s, r) => s + r.out_of_geofence_count, 0);

  const columns: ColumnDef<AttendanceRecapRow>[] = [
    {
      key: 'employee',
      header: 'Karyawan',
      render: (r) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={r.employee_name} size="sm" />
          <div>
            <Link
              to={`/employees/${r.employee_id}`}
              className="font-semibold text-slate-900 hover:text-blue-600"
            >
              {r.employee_name}
            </Link>
            <p className="text-xs text-slate-500">
              {r.employee_number} · {r.department_name}
            </p>
          </div>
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
      header: 'Terlambat',
      render: (r) => (
        <span className="font-mono text-xs text-amber-700">
          {r.late_days}x ({r.total_late_minutes} mnt)
        </span>
      ),
    },
    {
      key: 'early_leave',
      header: 'Pulang Awal',
      render: (r) => (
        <span className="font-mono text-xs text-slate-700">
          {r.early_leave_days}x ({r.total_early_leave_minutes} mnt)
        </span>
      ),
    },
    {
      key: 'absent_leave',
      header: 'Cuti / Alpha',
      render: (r) => (
        <span className="font-mono text-xs text-slate-700">
          {r.leave_days} / {r.absent_days}
        </span>
      ),
    },
    {
      key: 'flags',
      header: 'Anomali & Koreksi',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.out_of_geofence_count > 0 ? (
            <Badge variant="danger">{r.out_of_geofence_count} Luar Radius</Badge>
          ) : null}
          {r.pending_corrections > 0 ? (
            <Badge variant="info">{r.pending_corrections} Koreksi Pending</Badge>
          ) : null}
          {r.out_of_geofence_count === 0 && r.pending_corrections === 0 ? (
            <span className="text-xs text-slate-400">Normal</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'hours',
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
        title="Rekap Kehadiran Tim"
        description="Pantau kedisiplinan, anomali geofence, dan koreksi menunggu persetujuan anggota tim."
        actions={
          <Button asChild>
            <Link to="/attendance/corrections">
              <FileCheck2 className="h-4 w-4" />
              Tinjau Koreksi Tim ({totalPending})
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Anggota Tim</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{rows.length}</p>
            </div>
            <Users className="h-5 w-5 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Keterlambatan</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{totalLate}</p>
            </div>
            <AlertTriangle className="h-5 w-5 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Flag Luar Geofence</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{totalOutGeo}</p>
            </div>
            <ShieldAlert className="h-5 w-5 text-rose-600" />
          </CardContent>
        </Card>
      </div>

      <FilterPanel
        hasActiveFilters={Boolean(search || month !== currentMonthIso())}
        onReset={() => {
          setSearch('');
          setMonth(currentMonthIso());
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari nama karyawan atau NIP..."
        />
        <MonthYearPicker
          ariaLabel="Pilih periode bulan tim"
          value={month}
          onChange={setMonth}
          className="min-w-[180px]"
        />
      </FilterPanel>

      {teamQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat rekap kehadiran tim..." />
      ) : teamQuery.isError ? (
        <ErrorState onRetry={() => void teamQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Tidak ada data rekap tim"
          description="Belum ada anggota tim yang cocok dengan filter periode ini."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.employee_id} />
      )}
    </div>
  );
}

export default TeamAttendanceRecapPage;
