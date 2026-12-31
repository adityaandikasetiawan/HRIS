import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  DepartmentItem,
  EmployeeListItem,
  RosterAssignmentItem,
  ShiftDefinitionItem,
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
  MonthYearPicker,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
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

export default function ShiftRosterPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canAssign =
    hasPermission('attendance.update') && permissionScope('attendance.update') !== 'OWN';

  const [month, setMonth] = useState('2026-12');
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RosterAssignmentItem | null>(null);

  const [employeeId, setEmployeeId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [workDate, setWorkDate] = useState('2026-12-23');
  const [notes, setNotes] = useState('');
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [acknowledgeWarning, setAcknowledgeWarning] = useState(false);

  const rosterQuery = useQuery({
    queryKey: ['shifts', 'roster', month, departmentId, search],
    queryFn: async () => {
      const qs = buildQueryString({
        month: month || undefined,
        department_id: departmentId || undefined,
        search: search || undefined,
      });
      const res = await apiRequest<RosterAssignmentItem[]>(`/shifts/roster${qs}`);
      return res.data ?? [];
    },
  });

  const shiftsQuery = useQuery({
    queryKey: ['shifts', 'definitions', 'active'],
    queryFn: async () => {
      const res = await apiRequest<ShiftDefinitionItem[]>('/shifts/definitions?is_active=true');
      return res.data ?? [];
    },
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'lookup'],
    queryFn: async () => {
      const res = await apiRequest<DepartmentItem[]>('/departments');
      return res.data ?? [];
    },
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'lookup-roster'],
    enabled: canAssign,
    queryFn: async () => {
      const res = await apiRequest<EmployeeListItem[]>('/employees?limit=100');
      return res.data ?? [];
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (ack: boolean) =>
      apiRequest<RosterAssignmentItem>('/shifts/roster', {
        method: 'POST',
        body: {
          employee_id: employeeId,
          shift_id: shiftId,
          work_date: workDate,
          notes: notes || undefined,
          acknowledge_warning: ack,
        },
      }),
    onSuccess: () => {
      notifySuccess('Penugasan roster berhasil disimpan.');
      setDialogOpen(false);
      setWarningMessage(null);
      setAcknowledgeWarning(false);
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'roster'] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'CONSECUTIVE_HOURS_WARNING') {
        setWarningMessage(err.message);
        return;
      }
      notifyError(err instanceof ApiError ? err.message : 'Gagal menyimpan penugasan roster.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest<{ id: string }>(`/shifts/roster/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Penugasan roster dihapus.');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['shifts', 'roster'] });
    },
    onError: (err) => {
      notifyError(err instanceof ApiError ? err.message : 'Gagal menghapus penugasan roster.');
    },
  });

  const items = rosterQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = items.slice((currentPage - 1) * perPage, currentPage * perPage);

  const columns = useMemo<ColumnDef<RosterAssignmentItem>[]>(
    () => [
      {
        key: 'date',
        header: 'Tanggal',
        render: (row) => (
          <div>
            <div className="font-mono text-sm font-medium text-slate-900">
              {formatDateDMY(row.work_date)}
            </div>
            {row.is_holiday && (
              <Badge variant="secondary" className="mt-1 text-xs text-rose-700">
                Libur: {row.holiday_name}
              </Badge>
            )}
            {row.period_locked && (
              <Badge variant="outline" className="mt-1 gap-1 text-xs text-slate-600">
                <Lock className="h-3 w-3" /> Periode Terkunci
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'employee',
        header: 'Karyawan',
        render: (row) => (
          <div>
            <div className="font-medium text-slate-900">{row.employee_name}</div>
            <div className="text-xs text-slate-500">
              {row.employee_number} · {row.department_name}
            </div>
          </div>
        ),
      },
      {
        key: 'shift',
        header: 'Shift',
        render: (row) => (
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: row.shift_color }}
            />
            <div>
              <div className="text-sm font-medium text-slate-900">
                {row.shift_name}{' '}
                <span className="font-mono text-xs text-slate-500">({row.shift_code})</span>
              </div>
              <div className="text-xs text-slate-500">
                {row.start_time} – {row.end_time} ({row.work_hours} jam)
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'warning',
        header: 'Kepatuhan Jam Kerja',
        render: (row) =>
          row.consecutive_hours_warning ? (
            <div className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{row.warning_message ?? 'Melebihi batas jam kerja berturut-turut.'}</span>
            </div>
          ) : (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
              Sesuai Batas
            </Badge>
          ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        render: (row) =>
          canAssign && !row.period_locked ? (
            <ActionMenu
              ariaLabel={`Aksi roster ${row.employee_name} ${row.work_date}`}
              items={[
                {
                  label: 'Hapus Roster',
                  icon: <Trash2 className="h-4 w-4" />,
                  tone: 'danger',
                  onClick: () => setDeleteTarget(row),
                },
              ]}
            />
          ) : (
            <span className="text-xs text-slate-400">
              {row.period_locked ? 'Terkunci' : 'Hanya baca'}
            </span>
          ),
      },
    ],
    [canAssign]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roster Shift"
 description="Kelola jadwal penugasan shift karyawan per tanggal dengan peringatan otomatis batas jam kerja berturut-turut (SCR-HR10-02)."
        actions={
          canAssign ? (
            <Button
              onClick={() => {
                setWarningMessage(null);
                setAcknowledgeWarning(false);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Tugaskan Shift
            </Button>
          ) : undefined
        }
      />

      <FilterPanel>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari karyawan atau kode shift..."
            className="w-full sm:w-64"
          />
          <MonthYearPicker
            ariaLabel="Filter Bulan"
            value={month}
            onChange={setMonth}
            allowClear={false}
            className="w-48"
          />
          <SearchableSelect
            ariaLabel="Filter Departemen"
            value={departmentId}
            onChange={setDepartmentId}
            placeholder="Semua Departemen"
            searchPlaceholder="Cari departemen..."
            allowClear
            className="w-56"
            options={(departmentsQuery.data ?? []).map((dept) => ({
              value: dept.id,
              label: dept.department_name,
            }))}
          />
        </div>
      </FilterPanel>

      {rosterQuery.isLoading ? (
        <LoadingState variant="table" />
      ) : rosterQuery.isError ? (
        <ErrorState
          title="Gagal memuat roster shift"
          message={
            rosterQuery.error instanceof Error
              ? rosterQuery.error.message
              : 'Terjadi kesalahan saat mengambil data roster.'
          }
          onRetry={() => void rosterQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada penugasan roster"
          description="Belum ada jadwal shift pada periode dan filter yang dipilih."
          action={
            canAssign ? (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Tugaskan Shift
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

      {/* Assign Roster Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tugaskan Shift Karyawan</DialogTitle>
            <DialogDescription>
 Sistem akan memeriksa batas jam kerja berturut-turut sebelum menyimpan
              penugasan.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              assignMutation.mutate(acknowledgeWarning);
            }}
          >
            <FormField label="Karyawan" htmlFor="roster-employee" required>
              <SearchableSelect
                id="roster-employee"
                value={employeeId}
                onChange={(val) => {
                  setEmployeeId(val);
                  setWarningMessage(null);
                  setAcknowledgeWarning(false);
                }}
                placeholder="Pilih karyawan..."
                searchPlaceholder="Cari nama atau NIK..."
                options={(employeesQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: `${emp.full_name} (${emp.employee_number})`,
                }))}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Tanggal Kerja" htmlFor="roster-date" required>
                <DatePicker
                  id="roster-date"
                  value={workDate}
                  onChange={(val) => {
                    setWorkDate(val);
                    setWarningMessage(null);
                    setAcknowledgeWarning(false);
                  }}
                />
              </FormField>
              <FormField label="Shift" htmlFor="roster-shift" required>
                <SearchableSelect
                  id="roster-shift"
                  value={shiftId}
                  onChange={(val) => {
                    setShiftId(val);
                    setWarningMessage(null);
                    setAcknowledgeWarning(false);
                  }}
                  placeholder="Pilih shift..."
                  searchPlaceholder="Cari kode atau nama shift..."
                  options={(shiftsQuery.data ?? []).map((s) => ({
                    value: s.id,
                    label: `${s.code} — ${s.name} (${s.start_time}-${s.end_time}, ${s.work_hours}j)`,
                  }))}
                />
              </FormField>
            </div>

            <FormField label="Catatan" htmlFor="roster-notes">
              <Input
                id="roster-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan opsional penugasan..."
              />
            </FormField>

            {warningMessage && (
              <div
                role="alert"
                className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
              >
                <div className="flex items-start gap-2 font-medium">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
 <span>Peringatan Batas Jam Kerja</span>
                </div>
                <p className="text-xs leading-relaxed">{warningMessage}</p>
                <label className="flex items-center gap-2 pt-1 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={acknowledgeWarning}
                    onChange={(e) => setAcknowledgeWarning(e.target.checked)}
                  />
                  Saya memahami peringatan ini dan tetap ingin menugaskan shift
                </label>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={assignMutation.isPending || (Boolean(warningMessage) && !acknowledgeWarning)}
              >
                {assignMutation.isPending
                  ? 'Menyimpan...'
                  : warningMessage
                    ? 'Konfirmasi & Tugaskan'
                    : 'Simpan Penugasan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Penugasan Roster"
        description={`Hapus jadwal ${deleteTarget?.shift_name} untuk ${deleteTarget?.employee_name} pada ${formatDateDMY(deleteTarget?.work_date)}?`}
        confirmLabel="Hapus"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
