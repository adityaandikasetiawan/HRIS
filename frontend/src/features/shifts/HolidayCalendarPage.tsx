import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit2,
  Lock,
  Plus,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  HolidayItem,
  HolidayType,
  LockedPeriodItem,
  WorkdayPattern,
  WorkdayRuleConfig,
} from '@/types/api';
import {
  ActionMenu,
  ConfirmationDialog,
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
  YearPicker,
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

const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  NATIONAL: 'Libur Nasional',
  JOINT_LEAVE: 'Cuti Bersama',
  COMPANY: 'Libur Perusahaan',
};

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const DEFAULT_HOLIDAY_FORM = {
  date: '2026-12-31',
  name: '',
  type: 'COMPANY' as HolidayType,
  applies_to_leave: true,
  applies_to_overtime: true,
  applies_to_workday: true,
  description: '',
};

export default function HolidayCalendarPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    hasPermission('attendance.update') && permissionScope('attendance.update') === 'ALL';

  const [yearFilter, setYearFilter] = useState('2026');
  const [typeFilter, setTypeFilter] = useState<'ALL' | HolidayType>('ALL');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HolidayItem | null>(null);

  const [holidayForm, setHolidayForm] = useState(DEFAULT_HOLIDAY_FORM);

  const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    pattern: 'FIVE_DAY' as WorkdayPattern,
    working_days: [1, 2, 3, 4, 5],
    standard_hours_per_day: 8,
    holiday_overtime_multiplier: 3.0,
    exclude_holidays_from_leave: true,
  });

  const holidaysQuery = useQuery({
    queryKey: ['shifts', 'holidays', yearFilter, typeFilter],
    queryFn: async () => {
      const qs = buildQueryString({
        year: yearFilter || undefined,
        type: typeFilter === 'ALL' ? undefined : typeFilter,
      });
      const res = await apiRequest<HolidayItem[]>(`/shifts/holidays${qs}`);
      return res.data ?? [];
    },
  });

  const rulesQuery = useQuery({
    queryKey: ['shifts', 'workday-rules'],
    queryFn: async () => {
      const res = await apiRequest<WorkdayRuleConfig>('/shifts/workday-rules');
      return res.data;
    },
  });

  const lockedPeriodsQuery = useQuery({
    queryKey: ['shifts', 'locked-periods'],
    queryFn: async () => {
      const res = await apiRequest<LockedPeriodItem[]>('/shifts/locked-periods');
      return res.data ?? [];
    },
  });

  const openCreateHoliday = () => {
    setEditingHoliday(null);
    setHolidayForm(DEFAULT_HOLIDAY_FORM);
    setCreateOpen(true);
  };

  const openEditHoliday = (item: HolidayItem) => {
    setEditingHoliday(item);
    setHolidayForm({
      date: item.date,
      name: item.name,
      type: item.type,
      applies_to_leave: item.applies_to_leave,
      applies_to_overtime: item.applies_to_overtime,
      applies_to_workday: item.applies_to_workday,
      description: item.description ?? '',
    });
    setCreateOpen(true);
  };

  const saveHolidayMutation = useMutation({
    mutationFn: async () =>
      editingHoliday
        ? apiRequest<HolidayItem>(`/shifts/holidays/${editingHoliday.id}`, {
            method: 'PUT',
            body: holidayForm,
          })
        : apiRequest<HolidayItem>('/shifts/holidays', {
            method: 'POST',
            body: holidayForm,
          }),
    onSuccess: () => {
      notifySuccess(
        editingHoliday
          ? 'Hari libur berhasil diperbarui.'
          : 'Hari libur berhasil ditambahkan ke kalender.'
      );
      setCreateOpen(false);
      setEditingHoliday(null);
      setHolidayForm(DEFAULT_HOLIDAY_FORM);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'holidays'] });
    },
    onError: (err) => {
      notifyError(
        err instanceof ApiError
          ? err.message
          : editingHoliday
            ? 'Gagal memperbarui hari libur.'
            : 'Gagal menambah hari libur.'
      );
    },
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest<{ id: string }>(`/shifts/holidays/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Hari libur dihapus dari kalender.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'holidays'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal menghapus hari libur.');
    },
  });

  const saveRuleMutation = useMutation({
    mutationFn: async () =>
      apiRequest<WorkdayRuleConfig>('/shifts/workday-rules', {
        method: 'PUT',
        body: ruleForm,
      }),
    onSuccess: () => {
 notifySuccess('Aturan hari kerja & dasar perhitungan libur berhasil disimpan.');
      setRuleDialogOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'workday-rules'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal menyimpan aturan hari kerja.');
    },
  });

  const openRuleDialog = () => {
    if (rulesQuery.data) {
      setRuleForm({
        pattern: rulesQuery.data.pattern,
        working_days: [...rulesQuery.data.working_days],
        standard_hours_per_day: rulesQuery.data.standard_hours_per_day,
        holiday_overtime_multiplier: rulesQuery.data.holiday_overtime_multiplier,
        exclude_holidays_from_leave: rulesQuery.data.exclude_holidays_from_leave,
      });
    }
    setRuleDialogOpen(true);
  };

  const items = holidaysQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = items.slice((currentPage - 1) * perPage, currentPage * perPage);
  const rules = rulesQuery.data;
  const lockedPeriods = lockedPeriodsQuery.data ?? [];

  const columns = useMemo<ColumnDef<HolidayItem>[]>(
    () => [
      {
        key: 'date',
        header: 'Tanggal',
        render: (row) => (
          <div>
            <div className="font-mono text-sm font-medium text-slate-900">
              {formatDateDMY(row.date)}
            </div>
            {row.is_in_locked_period && (
              <Badge variant="outline" className="mt-1 gap-1 border-slate-300 text-xs text-slate-600">
                <Lock className="h-3 w-3" /> Periode {row.locked_period_code} Terkunci
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'name',
        header: 'Hari Libur',
        render: (row) => (
          <div>
            <div className="font-medium text-slate-900">{row.name}</div>
            {row.description && <p className="text-xs text-slate-500">{row.description}</p>}
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Jenis',
        render: (row) => <Badge variant="secondary">{HOLIDAY_TYPE_LABELS[row.type]}</Badge>,
      },
      {
        key: 'impact',
 header: 'Dampak Perhitungan',
        render: (row) => (
          <div className="flex flex-wrap gap-1.5">
            {row.applies_to_leave && (
              <Badge variant="outline" className="text-xs">
                Cuti
              </Badge>
            )}
            {row.applies_to_overtime && (
              <Badge variant="outline" className="text-xs">
                Lembur Libur
              </Badge>
            )}
            {row.applies_to_workday && (
              <Badge variant="outline" className="text-xs">
                Hari Kerja
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        render: (row) => {
          if (!canManage) {
            return <span className="text-xs text-slate-400">Hanya baca</span>;
          }
          if (row.is_in_locked_period) {
            return (
 <span className="text-xs text-slate-500" title=" Periode terkunci">
                Dilindungi (Terkunci)
              </span>
            );
          }
          return (
            <ActionMenu
              ariaLabel={`Aksi libur ${row.name}`}
              items={[
                {
                  label: 'Ubah Libur',
                  icon: <Edit2 className="h-4 w-4" />,
                  onClick: () => openEditHoliday(row),
                },
                {
                  label: 'Hapus Libur',
                  icon: <Trash2 className="h-4 w-4" />,
                  tone: 'danger',
                  onClick: () => setDeleteTarget(row),
                },
              ]}
            />
          );
        },
      },
    ],
    [canManage]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kalender Libur & Hari Kerja"
        description="Kelola hari libur nasional, cuti bersama, dan libur perusahaan sebagai dasar perhitungan cuti, lembur, dan hari kerja (SCR-HR10-04)."
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={openRuleDialog}>
                <Settings2 className="mr-2 h-4 w-4" />
                Aturan Hari Kerja
              </Button>
              <Button onClick={openCreateHoliday}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Hari Libur
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {rules && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
 Aturan Hari Kerja & Dasar Perhitungan
              </CardTitle>
              <CardDescription className="text-xs">
                Digunakan otomatis oleh modul Cuti, Lembur Hari Libur, dan Rekap Kehadiran.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Hari Kerja Aktif</span>
                <span className="font-medium text-slate-900">
                  {rules.working_days.map((d) => DAY_LABELS[d]).join(', ')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Jam Kerja Standar / Hari</span>
                <span className="font-medium text-slate-900">{rules.standard_hours_per_day} jam</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Pengali Lembur Hari Libur</span>
                <span className="font-medium text-slate-900">
                  {rules.holiday_overtime_multiplier}x
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Kecualikan Libur dari Potongan Cuti</span>
                <Badge variant="outline">
                  {rules.exclude_holidays_from_leave ? 'Aktif' : 'Nonaktif'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-slate-200 bg-slate-50/70">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Lock className="h-4 w-4 text-slate-600" />
 Proteksi Periode Terkunci
            </CardTitle>
            <CardDescription className="text-xs">
              Perubahan kalender setelah periode terkunci tidak mengubah hasil perhitungan periode
              yang sudah dikunci.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {lockedPeriods.length === 0 ? (
              <p className="text-slate-500">Belum ada periode kehadiran yang dikunci.</p>
            ) : (
              lockedPeriods.map((lp) => (
                <div
                  key={lp.period}
                  className="flex items-center justify-between rounded-md bg-white px-3 py-2 ring-1 ring-slate-200"
                >
                  <div>
                    <div className="font-medium text-slate-900">
                      {lp.label} ({lp.period})
                    </div>
                    <div className="text-slate-500">
                      Dikunci oleh {lp.locked_by} · Snapshot: {lp.snapshot_workdays} hari kerja,{' '}
                      {lp.snapshot_holiday_count} hari libur
                    </div>
                  </div>
                  <Badge variant="secondary">Terkunci</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <FilterPanel>
        <div className="flex flex-wrap items-center gap-3">
          <YearPicker
            ariaLabel="Filter Tahun"
            value={yearFilter}
            onChange={setYearFilter}
            placeholder="Semua Tahun"
            allowClear
            className="w-40"
          />
          <SearchableSelect
            ariaLabel="Filter Jenis Libur"
            value={typeFilter}
            onChange={(val) => setTypeFilter(val as 'ALL' | HolidayType)}
            placeholder="Semua Jenis"
            className="w-44"
            options={[
              { value: 'ALL', label: 'Semua Jenis' },
              { value: 'NATIONAL', label: 'Nasional' },
              { value: 'JOINT_LEAVE', label: 'Cuti Bersama' },
              { value: 'COMPANY', label: 'Perusahaan' },
            ]}
          />
        </div>
      </FilterPanel>

      {holidaysQuery.isLoading ? (
        <LoadingState variant="table" />
      ) : holidaysQuery.isError ? (
        <ErrorState
          title="Gagal memuat kalender libur"
          message={
            holidaysQuery.error instanceof Error
              ? holidaysQuery.error.message
              : 'Terjadi kesalahan saat mengambil data kalender libur.'
          }
          onRetry={() => void holidaysQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada hari libur terdaftar"
          description="Tambahkan hari libur nasional atau perusahaan untuk tahun yang dipilih."
          action={
            canManage ? (
              <Button onClick={openCreateHoliday}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Hari Libur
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

      {/* Create / Edit Holiday Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) setEditingHoliday(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingHoliday ? 'Ubah Hari Libur' : 'Tambah Hari Libur'}</DialogTitle>
            <DialogDescription>
              Hari libur tidak dapat ditambahkan atau diubah pada periode yang sudah dikunci.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveHolidayMutation.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Tanggal" htmlFor="holiday-date" required>
                <DatePicker
                  id="holiday-date"
                  value={holidayForm.date}
                  onChange={(val) => setHolidayForm((f) => ({ ...f, date: val }))}
                />
              </FormField>
              <FormField label="Jenis Libur" htmlFor="holiday-type" required>
                <SearchableSelect
                  id="holiday-type"
                  value={holidayForm.type}
                  onChange={(val) =>
                    setHolidayForm((f) => ({ ...f, type: val as HolidayType }))
                  }
                  placeholder="Pilih jenis libur..."
                  options={[
                    { value: 'NATIONAL', label: 'Libur Nasional' },
                    { value: 'JOINT_LEAVE', label: 'Cuti Bersama' },
                    { value: 'COMPANY', label: 'Libur Perusahaan' },
                  ]}
                />
              </FormField>
            </div>
            <FormField label="Nama Hari Libur" htmlFor="holiday-name" required>
              <Input
                id="holiday-name"
                value={holidayForm.name}
                onChange={(e) => setHolidayForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Mis. Hari Kemerdekaan RI"
                required
              />
            </FormField>
            <FormField label="Keterangan" htmlFor="holiday-desc">
              <Input
                id="holiday-desc"
                value={holidayForm.description}
                onChange={(e) => setHolidayForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Dasar SKB atau kebijakan perusahaan..."
              />
            </FormField>
            <div className="flex flex-wrap gap-4 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={holidayForm.applies_to_leave}
                  onChange={(e) =>
                    setHolidayForm((f) => ({ ...f, applies_to_leave: e.target.checked }))
                  }
                />
                Berlaku untuk Cuti
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={holidayForm.applies_to_overtime}
                  onChange={(e) =>
                    setHolidayForm((f) => ({ ...f, applies_to_overtime: e.target.checked }))
                  }
                />
                Berlaku untuk Lembur
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={holidayForm.applies_to_workday}
                  onChange={(e) =>
                    setHolidayForm((f) => ({ ...f, applies_to_workday: e.target.checked }))
                  }
                />
                Berlaku untuk Hari Kerja
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveHolidayMutation.isPending}>
                {saveHolidayMutation.isPending
                  ? 'Menyimpan...'
                  : editingHoliday
                    ? 'Simpan Perubahan'
                    : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Workday Rules Dialog */}
      <Dialog open={ruleDialogOpen} onOpenChange={setRuleDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
 <DialogTitle>Aturan Hari Kerja</DialogTitle>
            <DialogDescription>
              Atur pola hari kerja standar dan pengali lembur hari libur.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveRuleMutation.mutate();
            }}
          >
            <FormField label="Pola Hari Kerja" htmlFor="rule-pattern">
              <SearchableSelect
                id="rule-pattern"
                value={ruleForm.pattern}
                onChange={(val) => {
                  const pat = val as WorkdayPattern;
                  setRuleForm((r) => ({
                    ...r,
                    pattern: pat,
                    working_days:
                      pat === 'FIVE_DAY'
                        ? [1, 2, 3, 4, 5]
                        : pat === 'SIX_DAY'
                          ? [1, 2, 3, 4, 5, 6]
                          : r.working_days,
                  }));
                }}
                placeholder="Pilih pola hari kerja..."
                options={[
                  { value: 'FIVE_DAY', label: '5 Hari Kerja (Senin – Jumat)' },
                  { value: 'SIX_DAY', label: '6 Hari Kerja (Senin – Sabtu)' },
                  { value: 'CUSTOM', label: 'Kustom' },
                ]}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Jam Standar / Hari" htmlFor="rule-hours">
                <Input
                  id="rule-hours"
                  type="number"
                  min={4}
                  max={12}
                  value={ruleForm.standard_hours_per_day}
                  onChange={(e) =>
                    setRuleForm((r) => ({ ...r, standard_hours_per_day: Number(e.target.value) }))
                  }
                />
              </FormField>
              <FormField label="Pengali Lembur Libur" htmlFor="rule-mult">
                <Input
                  id="rule-mult"
                  type="number"
                  step="0.5"
                  min={1}
                  max={5}
                  value={ruleForm.holiday_overtime_multiplier}
                  onChange={(e) =>
                    setRuleForm((r) => ({
                      ...r,
                      holiday_overtime_multiplier: Number(e.target.value),
                    }))
                  }
                />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={ruleForm.exclude_holidays_from_leave}
                onChange={(e) =>
                  setRuleForm((r) => ({ ...r, exclude_holidays_from_leave: e.target.checked }))
                }
              />
              Kecualikan hari libur dari perhitungan potongan saldo cuti
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRuleDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveRuleMutation.isPending}>
                {saveRuleMutation.isPending ? 'Menyimpan...' : 'Simpan Aturan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Hari Libur"
        description={`Hapus "${deleteTarget?.name}" (${formatDateDMY(deleteTarget?.date)}) dari kalender libur?`}
        confirmLabel="Hapus"
        variant="destructive"
        isPending={deleteHolidayMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteHolidayMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
