import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fingerprint, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import type {
  BiometricAdapterType,
  BiometricDeviceItem,
  BiometricMappingItem,
  BiometricSyncLogItem,
  BranchItem,
  EmployeeListItem,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

export function BiometricMappingPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const readScope = permissionScope('attendance.read');
  const isAllowed = readScope === 'ALL';
  const canEdit = hasPermission('attendance.update') && readScope === 'ALL';

  const [deviceOpen, setDeviceOpen] = useState(false);
  const [devCode, setDevCode] = useState('');
  const [devName, setDevName] = useState('');
  const [devBranchId, setDevBranchId] = useState('');
  const [devAdapter, setDevAdapter] = useState<BiometricAdapterType>('ZKTECO');
  const [devEndpoint, setDevEndpoint] = useState('10.10.1.30:4370');

  const [mapOpen, setMapOpen] = useState(false);
  const [mapDeviceId, setMapDeviceId] = useState('');
  const [mapPin, setMapPin] = useState('');
  const [mapEmployeeId, setMapEmployeeId] = useState('');

  const devicesQuery = useQuery({
    queryKey: ['attendance', 'biometric', 'devices'],
    queryFn: async () =>
      (await apiRequest<BiometricDeviceItem[]>('/attendance/biometric/devices')).data,
    enabled: isAllowed,
  });

  const mappingsQuery = useQuery({
    queryKey: ['attendance', 'biometric', 'mappings'],
    queryFn: async () =>
      (await apiRequest<BiometricMappingItem[]>('/attendance/biometric/mappings')).data,
    enabled: isAllowed,
  });

  const logsQuery = useQuery({
    queryKey: ['attendance', 'biometric', 'logs'],
    queryFn: async () =>
      (await apiRequest<BiometricSyncLogItem[]>('/attendance/biometric/logs')).data,
    enabled: isAllowed,
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'biometric'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
    enabled: isAllowed && canEdit,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'biometric'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
    enabled: isAllowed && canEdit,
  });

  const createDeviceMutation = useMutation({
    mutationFn: async () =>
      apiRequest<BiometricDeviceItem>('/attendance/biometric/devices', {
        method: 'POST',
        body: {
          device_code: devCode,
          device_name: devName,
          branch_id: devBranchId,
          adapter_type: devAdapter,
          endpoint_address: devEndpoint,
        },
      }),
    onSuccess: () => {
      notifySuccess('Perangkat biometrik ditambahkan');
      setDeviceOpen(false);
      setDevCode('');
      setDevName('');
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'biometric'] });
    },
    onError: (err) => {
      notifyError('Gagal menambah perangkat', err instanceof ApiError ? err.message : undefined);
    },
  });

  const syncDeviceMutation = useMutation({
    mutationFn: async (deviceId: string) =>
      apiRequest<{ imported_count: number; duplicate_rejected_count: number }>(
        `/attendance/biometric/devices/${deviceId}/sync`,
        { method: 'POST' }
      ),
    onSuccess: (res) => {
      notifySuccess(
        'Sinkronisasi biometrik selesai',
        `${res.data.imported_count} log masuk, ${res.data.duplicate_rejected_count} duplikat ditolak (BL-09-01).`
      );
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'biometric'] });
    },
    onError: (err) => {
      notifyError('Sinkronisasi gagal', err instanceof ApiError ? err.message : undefined);
    },
  });

  const createMappingMutation = useMutation({
    mutationFn: async () =>
      apiRequest<BiometricMappingItem>('/attendance/biometric/mappings', {
        method: 'POST',
        body: {
          device_id: mapDeviceId,
          device_user_id: mapPin,
          employee_id: mapEmployeeId,
        },
      }),
    onSuccess: () => {
      notifySuccess('Pemetaan PIN biometrik berhasil disimpan');
      setMapOpen(false);
      setMapPin('');
      setMapEmployeeId('');
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'biometric'] });
    },
    onError: (err) => {
      notifyError('Gagal menyimpan pemetaan', err instanceof ApiError ? err.message : undefined);
    },
  });

  const deleteMappingMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/attendance/biometric/mappings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Pemetaan dihapus');
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'biometric'] });
    },
    onError: (err) => {
      notifyError('Gagal menghapus pemetaan', err instanceof ApiError ? err.message : undefined);
    },
  });

  if (!isAllowed) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pemetaan Perangkat Biometrik"
          description="Kelola adapter mesin absensi biometrik dan pemetaan PIN perangkat ke karyawan."
        />
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="flex items-start gap-3 p-6">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold text-rose-900">Akses Ditolak</p>
              <p className="mt-1 text-sm text-rose-700">
                Pengelolaan perangkat biometrik hanya dapat diakses oleh HR/IT Admin (scope ALL).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const devices = devicesQuery.data ?? [];
  const mappings = mappingsQuery.data ?? [];
  const logs = logsQuery.data ?? [];

  const mappingColumns: ColumnDef<BiometricMappingItem>[] = [
    {
      key: 'device',
      header: 'Perangkat',
      render: (r) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{r.device_code}</p>
          <p className="text-xs text-slate-500">{r.device_name}</p>
        </div>
      ),
    },
    {
      key: 'device_user_id',
      header: 'ID / PIN Mesin',
      render: (r) => <Badge variant="outline">{r.device_user_id}</Badge>,
    },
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
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: 'Aksi',
            className: 'text-right',
            render: (r: BiometricMappingItem) => (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Hapus pemetaan ${r.device_user_id}`}
                  onClick={() => deleteMappingMutation.mutate(r.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pemetaan Perangkat Biometrik"
        description="Registrasi mesin biometrik (ZKTeco/Fingerspot/Webhook), pemetaan PIN karyawan, dan log sinkronisasi anti-duplikasi (BL-09-01)."
        actions={
          canEdit ? (
            <>
              <Button variant="outline" onClick={() => setDeviceOpen(true)}>
                <Plus className="h-4 w-4" />
                Tambah Perangkat
              </Button>
              <Button onClick={() => setMapOpen(true)}>
                <Fingerprint className="h-4 w-4" />
                Petakan Karyawan
              </Button>
            </>
          ) : null
        }
      />

      {devicesQuery.isLoading ? (
        <LoadingState label="Memuat daftar perangkat biometrik..." />
      ) : devicesQuery.isError ? (
        <ErrorState onRetry={() => void devicesQuery.refetch()} />
      ) : devices.length === 0 ? (
        <EmptyState
          title="Belum ada perangkat biometrik"
          description="Daftarkan mesin biometrik cabang untuk mulai menerima log absensi otomatis."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {devices.map((dev) => (
            <Card key={dev.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{dev.device_name}</CardTitle>
                    <CardDescription className="font-mono text-xs">
                      {dev.device_code} · {dev.branch_name} · {dev.adapter_type}
                    </CardDescription>
                  </div>
                  <Badge variant={dev.is_active ? 'success' : 'secondary'}>
                    {dev.is_active ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div>
                  <p className="font-mono">{dev.endpoint_address}</p>
                  <p className="mt-0.5 text-slate-500">
                    {dev.mapped_employee_count} karyawan dipetakan · Sinkron terakhir:{' '}
                    {dev.last_synced_at ? dev.last_synced_at.slice(0, 16).replace('T', ' ') : 'Belum pernah'}
                  </p>
                </div>
                {canEdit ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncDeviceMutation.isPending}
                    onClick={() => syncDeviceMutation.mutate(dev.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sinkronkan
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Pemetaan PIN Perangkat ke Karyawan</h2>
        {mappingsQuery.isLoading ? (
          <LoadingState variant="table" label="Memuat pemetaan karyawan..." />
        ) : mappingsQuery.isError ? (
          <ErrorState onRetry={() => void mappingsQuery.refetch()} />
        ) : mappings.length === 0 ? (
          <EmptyState
            title="Belum ada pemetaan karyawan"
            description="Hubungkan ID/PIN mesin biometrik ke profil karyawan."
          />
        ) : (
          <DataTable columns={mappingColumns} data={mappings} rowKey={(r) => r.id} />
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Log Sinkronisasi Terbaru (Anti-Duplikasi BL-09-01)</CardTitle>
          <CardDescription>
            Catatan ganda dalam jendela konfigurasi otomatis ditolak oleh adapter.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">Belum ada log sinkronisasi.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-slate-800">{log.device_code}</span>{' '}
                    · {log.device_user_id} ({log.employee_name ?? 'Belum Dipetakan'}) — {log.message}
                  </div>
                  <Badge
                    variant={
                      log.result === 'ACCEPTED'
                        ? 'success'
                        : log.result === 'REJECTED_DUPLICATE'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {log.result}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={deviceOpen} onOpenChange={setDeviceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Perangkat Biometrik</DialogTitle>
            <DialogDescription>Daftarkan mesin biometrik cabang dan tipe adapternya.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Kode Perangkat" htmlFor="bio-code" required>
                <Input
                  id="bio-code"
                  value={devCode}
                  onChange={(e) => setDevCode(e.target.value)}
                  placeholder="BIO-BDG-01"
                />
              </FormField>
              <FormField label="Tipe Adapter" htmlFor="bio-adapter">
                <select
                  id="bio-adapter"
                  value={devAdapter}
                  onChange={(e) => setDevAdapter(e.target.value as BiometricAdapterType)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="ZKTECO">ZKTeco</option>
                  <option value="FINGERSPOT">Fingerspot</option>
                  <option value="GENERIC_WEBHOOK">Generic Webhook</option>
                </select>
              </FormField>
            </div>
            <FormField label="Nama Perangkat" htmlFor="bio-name" required>
              <Input
                id="bio-name"
                value={devName}
                onChange={(e) => setDevName(e.target.value)}
                placeholder="Mesin Lobby Cabang Bandung"
              />
            </FormField>
            <FormField label="Cabang" htmlFor="bio-branch">
              <SearchableSelect
                id="bio-branch"
                value={devBranchId}
                onChange={setDevBranchId}
                placeholder="Pilih cabang..."
                options={(branchesQuery.data ?? []).map((b) => ({
                  value: b.id,
                  label: b.branch_name,
                }))}
              />
            </FormField>
            <FormField label="Alamat IP / Endpoint" htmlFor="bio-endpoint">
              <Input
                id="bio-endpoint"
                value={devEndpoint}
                onChange={(e) => setDevEndpoint(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeviceOpen(false)}>
              Batal
            </Button>
            <Button
              disabled={createDeviceMutation.isPending || !devCode.trim() || !devName.trim()}
              onClick={() => createDeviceMutation.mutate()}
            >
              Simpan Perangkat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Petakan PIN Biometrik ke Karyawan</DialogTitle>
            <DialogDescription>Hubungkan ID/PIN dari mesin absensi ke profil karyawan.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Perangkat Biometrik" htmlFor="map-dev" required>
              <SearchableSelect
                id="map-dev"
                value={mapDeviceId}
                onChange={setMapDeviceId}
                placeholder="Pilih perangkat..."
                options={devices.map((d) => ({
                  value: d.id,
                  label: `${d.device_code} — ${d.device_name}`,
                }))}
              />
            </FormField>
            <FormField label="PIN / Device User ID" htmlFor="map-pin" required>
              <Input
                id="map-pin"
                value={mapPin}
                onChange={(e) => setMapPin(e.target.value)}
                placeholder="BIO-1005"
              />
            </FormField>
            <FormField label="Karyawan" htmlFor="map-emp" required>
              <SearchableSelect
                id="map-emp"
                value={mapEmployeeId}
                onChange={setMapEmployeeId}
                placeholder="Pilih karyawan..."
                options={(employeesQuery.data ?? []).map((e) => ({
                  value: e.id,
                  label: e.full_name,
                  description: e.employee_number,
                }))}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMapOpen(false)}>
              Batal
            </Button>
            <Button
              disabled={
                createMappingMutation.isPending || !mapDeviceId || !mapPin.trim() || !mapEmployeeId
              }
              onClick={() => createMappingMutation.mutate()}
            >
              Simpan Pemetaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default BiometricMappingPage;
