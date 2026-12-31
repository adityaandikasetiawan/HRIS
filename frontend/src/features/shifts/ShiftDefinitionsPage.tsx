import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit2,
  Moon,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import type { ShiftDefinitionItem, ShiftPolicyConfig } from '@/types/api';
import {
  ActionMenu,
  ColorPicker,
  ConfirmationDialog,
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
  TimePicker,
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

interface ShiftFormState {
  code: string;
  name: string;
  start_time: string;
  end_time: string;
  break_minutes: number;
  grace_period_minutes: number;
  is_overnight: boolean;
  color: string;
  description: string;
  is_active: boolean;
}

const DEFAULT_FORM: ShiftFormState = {
  code: '',
  name: '',
  start_time: '08:00',
  end_time: '17:00',
  break_minutes: 60,
  grace_period_minutes: 10,
  is_overnight: false,
  color: '#2563EB',
  description: '',
  is_active: true,
};

export default function ShiftDefinitionsPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    hasPermission('attendance.update') && permissionScope('attendance.update') === 'ALL';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ShiftDefinitionItem | null>(null);
  const [form, setForm] = useState<ShiftFormState>(DEFAULT_FORM);
  const [deactivateTarget, setDeactivateTarget] = useState<ShiftDefinitionItem | null>(null);

  const [policyDialogOpen, setPolicyDialogOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    max_consecutive_hours: 12,
    max_consecutive_days: 6,
    min_rest_hours_between_shifts: 11,
  });

  const definitionsQuery = useQuery({
    queryKey: ['shifts', 'definitions', search, statusFilter],
    queryFn: async () => {
      const qs = buildQueryString({
        search: search || undefined,
        is_active:
          statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE' ? 'true' : 'false',
      });
      const res = await apiRequest<ShiftDefinitionItem[]>(`/shifts/definitions${qs}`);
      return res.data ?? [];
    },
  });

  const policyQuery = useQuery({
    queryKey: ['shifts', 'policy'],
    queryFn: async () => {
      const res = await apiRequest<ShiftPolicyConfig>('/shifts/policy');
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: ShiftFormState) => {
      if (editing) {
        return apiRequest<ShiftDefinitionItem>(`/shifts/definitions/${editing.id}`, {
          method: 'PUT',
          body: payload,
        });
      }
      return apiRequest<ShiftDefinitionItem>('/shifts/definitions', {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: () => {
      notifySuccess(editing ? 'Data shift diperbarui.' : 'Data shift berhasil dibuat.');
      setDialogOpen(false);
      setEditing(null);
      setForm(DEFAULT_FORM);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'definitions'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal menyimpan data shift.');
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest<ShiftDefinitionItem>(`/shifts/definitions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Data shift dinonaktifkan.');
      setDeactivateTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'definitions'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal menonaktifkan data shift.');
    },
  });

  const policyMutation = useMutation({
    mutationFn: async (payload: typeof policyForm) =>
      apiRequest<ShiftPolicyConfig>('/shifts/policy', {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: () => {
      notifySuccess('Kebijakan batas jam kerja berturut-turut berhasil disimpan.');
      setPolicyDialogOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'policy'] });
    },
    onError: (err) => {
      setPolicyDialogOpen(false);
      notifyError(err instanceof ApiError ? err.message : 'Gagal menyimpan kebijakan shift.');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setDialogOpen(true);
  };

  const openEdit = (item: ShiftDefinitionItem) => {
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      start_time: item.start_time,
      end_time: item.end_time,
      break_minutes: item.break_minutes,
      grace_period_minutes: item.grace_period_minutes,
      is_overnight: item.is_overnight,
      color: item.color,
      description: item.description ?? '',
      is_active: item.is_active,
    });
    setDialogOpen(true);
  };

  const openPolicy = () => {
    if (policyQuery.data) {
      setPolicyForm({
        max_consecutive_hours: policyQuery.data.max_consecutive_hours,
        max_consecutive_days: policyQuery.data.max_consecutive_days,
        min_rest_hours_between_shifts: policyQuery.data.min_rest_hours_between_shifts,
      });
    }
    setPolicyDialogOpen(true);
  };

  const items = definitionsQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = items.slice((currentPage - 1) * perPage, currentPage * perPage);
  const policy = policyQuery.data;

  const columns = useMemo<ColumnDef<ShiftDefinitionItem>[]>(
    () => [
      {
        key: 'shift',
        header: 'Shift',
        render: (row) => (
          <div className="flex items-center gap-3">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: row.color }}
              aria-hidden="true"
            />
            <div>
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <span>{row.name}</span>
                <Badge variant="outline" className="font-mono text-xs">
                  {row.code}
                </Badge>
                {row.is_overnight && (
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <Moon className="h-3 w-3" /> Lintas Hari
                  </Badge>
                )}
              </div>
              {row.description && (
                <p className="text-xs text-slate-500">{row.description}</p>
              )}
            </div>
          </div>
        ),
      },
      {
        key: 'schedule',
        header: 'Jam Kerja',
        render: (row) => (
          <div className="text-sm">
            <div className="font-medium text-slate-900">
              {row.start_time} – {row.end_time}
            </div>
            <div className="text-xs text-slate-500">
              Istirahat {row.break_minutes} mnt · Toleransi {row.grace_period_minutes} mnt
            </div>
          </div>
        ),
      },
      {
        key: 'duration',
        header: 'Durasi Efektif',
        render: (row) => {
          const exceeds = policy ? row.work_hours > policy.max_consecutive_hours : false;
          return (
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-900">{row.work_hours} jam</span>
              {exceeds && (
                <Badge variant="danger" className="text-xs">
 &gt; Batas {policy?.max_consecutive_hours}j
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'Status',
        render: (row) => <StatusBadge status={row.is_active ? 'ACTIVE' : 'INACTIVE'} />,
      },
      {
        key: 'actions',
        header: 'Aksi',
        render: (row) =>
          canManage ? (
            <ActionMenu
              ariaLabel={`Aksi ${row.code}`}
              items={[
                {
                  label: 'Ubah',
                  icon: <Edit2 className="h-4 w-4" />,
                  onClick: () => openEdit(row),
                },
                {
                  label: 'Nonaktifkan',
                  icon: <Trash2 className="h-4 w-4" />,
                  tone: 'danger',
                  hidden: !row.is_active,
                  onClick: () => setDeactivateTarget(row),
                },
              ]}
            />
          ) : (
            <span className="text-xs text-slate-400">Hanya baca</span>
          ),
      },
    ],
    [canManage, policy]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Shift"
        description="Kelola master jadwal shift kerja dan batas jam kerja berturut-turut untuk penugasan roster (SCR-HR10-01)."
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={openPolicy}>
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Aturan Batas Jam
              </Button>
              <Button onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Shift
              </Button>
            </div>
          ) : undefined
        }
      />

      {policy && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-amber-900">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
 Kebijakan Batas Jam Kerja Berturut-turut
            </CardTitle>
            <CardDescription className="text-xs text-amber-800">
              Penugasan roster yang melewati batas berikut akan memunculkan peringatan eksplisit
              sebelum disimpan.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 pt-1 sm:grid-cols-3">
            <div className="rounded-md bg-white/80 p-3 ring-1 ring-amber-200/70">
              <div className="text-xs text-slate-500">Maks. Jam Berturut-turut</div>
              <div className="mt-0.5 text-lg font-semibold text-slate-900">
                {policy.max_consecutive_hours} jam
              </div>
            </div>
            <div className="rounded-md bg-white/80 p-3 ring-1 ring-amber-200/70">
              <div className="text-xs text-slate-500">Maks. Hari Kerja Berturut-turut</div>
              <div className="mt-0.5 text-lg font-semibold text-slate-900">
                {policy.max_consecutive_days} hari
              </div>
            </div>
            <div className="rounded-md bg-white/80 p-3 ring-1 ring-amber-200/70">
              <div className="text-xs text-slate-500">Min. Istirahat Antar Shift</div>
              <div className="mt-0.5 text-lg font-semibold text-slate-900">
                {policy.min_rest_hours_between_shifts} jam
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <FilterPanel>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari kode atau nama shift..."
            className="w-full sm:w-72"
          />
          <SearchableSelect
            ariaLabel="Filter Status Shift"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            placeholder="Semua"
            className="w-40"
            options={[
              { value: 'ALL', label: 'Semua' },
              { value: 'ACTIVE', label: 'Aktif' },
              { value: 'INACTIVE', label: 'Nonaktif' },
            ]}
          />
        </div>
      </FilterPanel>

      {definitionsQuery.isLoading ? (
        <LoadingState variant="table" />
      ) : definitionsQuery.isError ? (
        <ErrorState
          title="Gagal memuat data shift"
          message={
            definitionsQuery.error instanceof Error
              ? definitionsQuery.error.message
              : 'Terjadi kesalahan saat mengambil data shift.'
          }
          onRetry={() => void definitionsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada data shift"
          description="Tambahkan data shift untuk mulai menyusun roster karyawan."
          action={
            canManage ? (
              <Button onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Shift
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <DataTable columns={columns} data={paginatedItems} rowKey={(row) => row.id} />
          <Pagination
            meta={{
              page: currentPage,
              per_page: perPage,
              total: items.length,
              total_pages: totalPages,
            }}
            onPageChange={setPage}
            perPage={perPage}
            onPerPageChange={(next) => {
              setPerPage(next);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* Create / Edit Shift Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Data Shift' : 'Tambah Data Shift'}</DialogTitle>
            <DialogDescription>
              Atur jam kerja, durasi istirahat, toleransi keterlambatan, dan penanda lintas hari.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate(form);
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Kode Shift" htmlFor="shift-code" required>
                <Input
                  id="shift-code"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="Mis. OPS-P1"
                  required
                />
              </FormField>
              <FormField label="Nama Shift" htmlFor="shift-name" required>
                <Input
                  id="shift-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Mis. Shift Pagi"
                  required
                />
              </FormField>
              <FormField label="Jam Mulai" htmlFor="shift-start" required>
                <TimePicker
                  id="shift-start"
                  value={form.start_time}
                  onChange={(value) => setForm((f) => ({ ...f, start_time: value }))}
                />
              </FormField>
              <FormField label="Jam Selesai" htmlFor="shift-end" required>
                <TimePicker
                  id="shift-end"
                  value={form.end_time}
                  onChange={(value) => setForm((f) => ({ ...f, end_time: value }))}
                />
              </FormField>
              <FormField label="Istirahat (menit)" htmlFor="shift-break">
                <Input
                  id="shift-break"
                  type="number"
                  min={0}
                  max={240}
                  value={form.break_minutes}
                  onChange={(e) => setForm((f) => ({ ...f, break_minutes: Number(e.target.value) }))}
                />
              </FormField>
              <FormField label="Toleransi Terlambat (menit)" htmlFor="shift-grace">
                <Input
                  id="shift-grace"
                  type="number"
                  min={0}
                  max={120}
                  value={form.grace_period_minutes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, grace_period_minutes: Number(e.target.value) }))
                  }
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_overnight}
                  onChange={(e) => setForm((f) => ({ ...f, is_overnight: e.target.checked }))}
                />
                Shift Lintas Hari (Overnight)
              </label>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <label htmlFor="shift-color" className="shrink-0">
                  Warna:
                </label>
                <ColorPicker
                  id="shift-color"
                  value={form.color}
                  onChange={(value) => setForm((f) => ({ ...f, color: value }))}
                  className="w-40"
                />
              </div>
            </div>

            <FormField label="Keterangan" htmlFor="shift-desc">
              <Input
                id="shift-desc"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Catatan penggunaan shift..."
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Policy Dialog */}
      <Dialog open={policyDialogOpen} onOpenChange={setPolicyDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
 <DialogTitle>Konfigurasi Batas Jam Kerja</DialogTitle>
            <DialogDescription>
              Tentukan ambang peringatan saat menugaskan roster yang melebihi batas jam kerja
              berturut-turut.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              policyMutation.mutate(policyForm);
            }}
          >
            <FormField label="Maksimal Jam Kerja Berturut-turut" htmlFor="policy-max-hours" required>
              <Input
                id="policy-max-hours"
                type="number"
                min={4}
                max={24}
                value={policyForm.max_consecutive_hours}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, max_consecutive_hours: Number(e.target.value) }))
                }
                required
              />
            </FormField>
            <FormField label="Maksimal Hari Kerja Berturut-turut" htmlFor="policy-max-days" required>
              <Input
                id="policy-max-days"
                type="number"
                min={1}
                max={14}
                value={policyForm.max_consecutive_days}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, max_consecutive_days: Number(e.target.value) }))
                }
                required
              />
            </FormField>
            <FormField label="Minimal Istirahat Antar Shift (jam)" htmlFor="policy-min-rest" required>
              <Input
                id="policy-min-rest"
                type="number"
                min={4}
                max={24}
                value={policyForm.min_rest_hours_between_shifts}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    min_rest_hours_between_shifts: Number(e.target.value),
                  }))
                }
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPolicyDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={policyMutation.isPending}>
                {policyMutation.isPending ? 'Menyimpan...' : 'Simpan Kebijakan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
        title="Nonaktifkan Data Shift"
        description={`Shift "${deactivateTarget?.name} (${deactivateTarget?.code})" akan dinonaktifkan dan tidak dapat dipilih untuk penugasan roster baru.`}
        confirmLabel="Nonaktifkan"
        variant="destructive"
        isPending={deactivateMutation.isPending}
        onConfirm={() => {
          if (deactivateTarget) deactivateMutation.mutate(deactivateTarget.id);
        }}
      />
    </div>
  );
}
