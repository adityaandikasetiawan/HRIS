import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Lock, Settings2, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { currentMonthIso } from '@/lib/utils';
import type {
  AttendancePolicyConfig,
  AttendanceRecapRow,
  BranchItem,
  DepartmentItem,
  GeofenceEnforcementMode,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  MonthYearPicker,
  PageHeader,
  SearchableSelect,
  SearchInput,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

export function CompanyAttendanceRecapPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const readScope = permissionScope('attendance.read');
  const isAllowed = readScope === 'ALL';
  const canUpdatePolicy = hasPermission('attendance.update') && readScope === 'ALL';

  const [month, setMonth] = useState(() => currentMonthIso());
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [policyOpen, setPolicyOpen] = useState(false);

  const [dupWindow, setDupWindow] = useState('5');
  const [graceMin, setGraceMin] = useState('10');
  const [geoEnabled, setGeoEnabled] = useState(true);
  const [geoRadius, setGeoRadius] = useState('150');
  const [geoMode, setGeoMode] = useState<GeofenceEnforcementMode>('REJECT');

  const recapQuery = useQuery({
    queryKey: ['attendance', 'company-recap', month, search, departmentId, branchId],
    queryFn: async () =>
      (
        await apiRequest<AttendanceRecapRow[]>(
          `/attendance/company-recap${buildQueryString({
            month,
            search: search || undefined,
            department_id: departmentId || undefined,
            branch_id: branchId || undefined,
          })}`
        )
      ).data,
    enabled: isAllowed,
  });

  const policyQuery = useQuery({
    queryKey: ['attendance', 'policy'],
    queryFn: async () => (await apiRequest<AttendancePolicyConfig>('/attendance/policy')).data,
    enabled: isAllowed,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'company-att'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: isAllowed,
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'company-att'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
    enabled: isAllowed,
  });

  const savePolicyMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendancePolicyConfig>('/attendance/policy', {
        method: 'PUT',
        body: {
          duplicate_window_minutes: Number(dupWindow),
          default_grace_period_minutes: Number(graceMin),
          geofence_enabled: geoEnabled,
          geofence_radius_meters: Number(geoRadius),
          geofence_enforcement: geoMode,
        },
      }),
    onSuccess: () => {
      notifySuccess('Kebijakan kehadiran disimpan');
      setPolicyOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      notifyError('Gagal menyimpan kebijakan', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(
        `/attendance/export${buildQueryString({
          month,
          search: search || undefined,
          department_id: departmentId || undefined,
        })}`,
        `attendance-${month}.csv`
      );
      notifySuccess('Rekap kehadiran diekspor');
    } catch (err) {
      notifyError('Gagal mengekspor data', err instanceof ApiError ? err.message : undefined);
    }
  };

  if (!isAllowed) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Rekap Kehadiran Perusahaan"
          description="Konsolidasi kehadiran lintas cabang dan departemen serta pengaturan aturan absensi."
        />
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="flex items-start gap-3 p-6">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold text-rose-900">Akses Ditolak</p>
              <p className="mt-1 text-sm text-rose-700">
                Rekap Kehadiran Perusahaan hanya tersedia untuk peran HR Admin / Super Admin (scope
                ALL).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const rows = recapQuery.data ?? [];
  const policy = policyQuery.data;

  const openPolicyModal = () => {
    if (policy) {
      setDupWindow(String(policy.duplicate_window_minutes));
      setGraceMin(String(policy.default_grace_period_minutes));
      setGeoEnabled(policy.geofence_enabled);
      setGeoRadius(String(policy.geofence_radius_meters));
      setGeoMode(policy.geofence_enforcement);
    }
    setPolicyOpen(true);
  };

  const columns: ColumnDef<AttendanceRecapRow>[] = [
    {
      key: 'employee',
      header: 'Karyawan',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.employee_name}</p>
          <p className="text-xs text-slate-500">
            {r.employee_number} · {r.department_name} · {r.branch_name}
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
      key: 'late_days',
      header: 'Terlambat',
      render: (r) => (
        <span className="font-mono text-xs text-amber-700">
          {r.late_days}x ({r.total_late_minutes} mnt)
        </span>
      ),
    },
    {
      key: 'absent_days',
      header: 'Cuti / Alpha',
      render: (r) => (
        <span className="font-mono text-xs">
          {r.leave_days} / {r.absent_days}
        </span>
      ),
    },
    {
      key: 'geofence',
      header: 'Geofence / Koreksi',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.out_of_geofence_count > 0 ? (
            <Badge variant="danger">{r.out_of_geofence_count} Luar Radius</Badge>
          ) : null}
          {r.pending_corrections > 0 ? (
            <Badge variant="info">{r.pending_corrections} Pending</Badge>
          ) : null}
          {r.out_of_geofence_count === 0 && r.pending_corrections === 0 ? (
            <span className="text-xs text-slate-400">Bersih</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'total_work_hours',
      header: 'Jam Kerja',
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
        title="Rekap Kehadiran Perusahaan"
        description="Rekap lintas cabang & departemen, ekspor data, serta konfigurasi geofence dan anti-duplikasi."
        actions={
          <>
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Ekspor CSV
            </Button>
            {canUpdatePolicy ? (
              <Button variant="outline" onClick={openPolicyModal}>
                <Settings2 className="h-4 w-4" />
                Kebijakan Absensi
              </Button>
            ) : null}
            <Button asChild>
              <Link to="/attendance/period-lock">
                <Lock className="h-4 w-4" />
                Penguncian Periode
              </Link>
            </Button>
          </>
        }
      />

      {policy ? (
        <Card className="border-slate-200 bg-slate-50/60">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                Anti-Duplikat: {policy.duplicate_window_minutes} mnt (BL-09-01)
              </Badge>
              <Badge variant="outline">
                Toleransi Telat: {policy.default_grace_period_minutes} mnt (BL-09-02)
              </Badge>
              <Badge variant={policy.geofence_enabled ? 'info' : 'secondary'}>
                Geofence:{' '}
                {policy.geofence_enabled
                  ? `${policy.geofence_radius_meters}m · ${policy.geofence_enforcement}`
                  : 'Nonaktif'}{' '}
                (BL-09-03)
              </Badge>
            </div>
            <span className="text-[11px] text-slate-500">
              Diperbarui oleh {policy.updated_by}
            </span>
          </CardContent>
        </Card>
      ) : null}

      <FilterPanel
        hasActiveFilters={Boolean(search || departmentId || branchId || month !== currentMonthIso())}
        onReset={() => {
          setSearch('');
          setDepartmentId('');
          setBranchId('');
          setMonth(currentMonthIso());
        }}
      >
        <SearchInput value={search} onChange={setSearch} placeholder="Cari karyawan atau NIP..." />
        <MonthYearPicker
          ariaLabel="Pilih periode bulan perusahaan"
          value={month}
          onChange={setMonth}
          className="min-w-[180px]"
        />
        <SearchableSelect
          ariaLabel="Filter cabang"
          value={branchId}
          onChange={setBranchId}
          placeholder="Semua Cabang"
          allowClear
          className="min-w-[175px]"
          options={(branchesQuery.data ?? []).map((b) => ({
            value: b.id,
            label: b.branch_name,
          }))}
        />
        <SearchableSelect
          ariaLabel="Filter departemen"
          value={departmentId}
          onChange={setDepartmentId}
          placeholder="Semua Departemen"
          allowClear
          className="min-w-[185px]"
          options={(departmentsQuery.data ?? []).map((d) => ({
            value: d.id,
            label: d.department_name,
          }))}
        />
      </FilterPanel>

      {recapQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat rekap perusahaan..." />
      ) : recapQuery.isError ? (
        <ErrorState onRetry={() => void recapQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Tidak ada data kehadiran perusahaan"
          description="Ubah filter cabang, departemen, atau bulan untuk melihat data."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.employee_id} />
      )}

      <Dialog open={policyOpen} onOpenChange={setPolicyOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Konfigurasi Kebijakan Kehadiran</DialogTitle>
            <DialogDescription>
              Atur jendela duplikasi (BL-09-01), toleransi keterlambatan (BL-09-02), dan aturan
              geofence (BL-09-03).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Jendela Duplikat (menit)" htmlFor="pol-dup">
                <Input
                  id="pol-dup"
                  type="number"
                  min={1}
                  value={dupWindow}
                  onChange={(e) => setDupWindow(e.target.value)}
                />
              </FormField>
              <FormField label="Toleransi Terlambat (menit)" htmlFor="pol-grace">
                <Input
                  id="pol-grace"
                  type="number"
                  min={0}
                  value={graceMin}
                  onChange={(e) => setGraceMin(e.target.value)}
                />
              </FormField>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="pol-geo-enabled"
                type="checkbox"
                checked={geoEnabled}
                onChange={(e) => setGeoEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <label htmlFor="pol-geo-enabled" className="text-sm font-medium text-slate-700">
                Aktifkan validasi Geofence untuk WFO
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Radius Geofence (meter)" htmlFor="pol-radius">
                <Input
                  id="pol-radius"
                  type="number"
                  min={20}
                  value={geoRadius}
                  onChange={(e) => setGeoRadius(e.target.value)}
                />
              </FormField>
              <FormField label="Aksi di Luar Radius" htmlFor="pol-mode">
                <select
                  id="pol-mode"
                  value={geoMode}
                  onChange={(e) => setGeoMode(e.target.value as GeofenceEnforcementMode)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="REJECT">Tolak Absen (REJECT)</option>
                  <option value="FLAG">Tandai Anomali (FLAG)</option>
                </select>
              </FormField>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPolicyOpen(false)}>
              Batal
            </Button>
            <Button
              disabled={savePolicyMutation.isPending}
              onClick={() => savePolicyMutation.mutate()}
            >
              {savePolicyMutation.isPending ? 'Menyimpan...' : 'Simpan Kebijakan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default CompanyAttendanceRecapPage;
