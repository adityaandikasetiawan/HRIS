import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  LogIn,
  LogOut,
  Plus,
  Timer,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, currentMonthIso, formatDateDMY } from '@/lib/utils';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  DepartmentItem,
  EmployeeListItem,
  WorkMode,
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
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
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

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Present', value: 'PRESENT' },
  { label: 'Late', value: 'LATE' },
  { label: 'On Leave', value: 'ON_LEAVE' },
  { label: 'Absent', value: 'ABSENT' },
];

const WORK_MODE_OPTIONS: Array<{ label: string; value: WorkMode }> = [
  { label: 'WFO', value: 'WFO' },
  { label: 'WFH', value: 'WFH' },
  { label: 'Field', value: 'FIELD' },
];

const createAttendanceSchema = z.object({
  employee_id: z.string().min(1, 'Employee is required'),
  attendance_date: z.string().min(1, 'Date is required'),
  clock_in: z.string().optional(),
  clock_out: z.string().optional(),
  status: z.string().min(1, 'Status is required'),
  work_mode: z.string().min(1, 'Work mode is required'),
  notes: z.string().optional(),
});

const editAttendanceSchema = z.object({
  clock_in: z.string().optional(),
  clock_out: z.string().optional(),
  status: z.string().min(1, 'Status is required'),
  work_mode: z.string().min(1, 'Work mode is required'),
  notes: z.string().optional(),
});

type CreateAttendanceValues = z.infer<typeof createAttendanceSchema>;
type EditAttendanceValues = z.infer<typeof editAttendanceSchema>;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AttendancePage() {
  const { user, hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('attendance.create');
  const canUpdate = hasPermission('attendance.update');
  const readScope = permissionScope('attendance.read');
  const createScope = permissionScope('attendance.create');
  const canManageTeamAttendance =
    canCreate && (createScope === 'ALL' || createScope === 'DEPARTMENT');

  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [clockMode, setClockMode] = useState<WorkMode>('WFO');
  const [clockNotes, setClockNotes] = useState('');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState(() => currentMonthIso());
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState('');
  const [sortBy, setSortBy] = useState('attendance_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AttendanceRecord | null>(null);

  const summaryDate = todayIso();

  const summaryQuery = useQuery({
    queryKey: ['attendance', 'summary', summaryDate],
    queryFn: async () =>
      (await apiRequest<AttendanceSummary>(`/attendance/summary?date=${summaryDate}`)).data,
  });

  const filterParams = {
    search,
    month: monthFilter || undefined,
    status: statusFilter || undefined,
    department_id: departmentFilter || undefined,
    work_mode: workModeFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const attendanceQuery = useQuery({
    queryKey: ['attendance', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<AttendanceRecord[]>(`/attendance${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'att-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'att-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canManageTeamAttendance,
  });

  const invalidateAttendance = async () => {
    await queryClient.invalidateQueries({ queryKey: ['attendance'] });
  };

  const clockInMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendanceRecord>('/attendance/clock-in', {
        method: 'POST',
        body: { work_mode: clockMode, notes: clockNotes },
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Clocked in successfully',
        `Recorded at ${res.data.clock_in} (${res.data.work_mode})`
      );
      setClockNotes('');
      void invalidateAttendance();
    },
    onError: (err) => {
      notifyError('Clock in failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendanceRecord>('/attendance/clock-out', {
        method: 'POST',
        body: { notes: clockNotes },
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Clocked out successfully',
        `Total work hours: ${res.data.work_hours ?? 0}h`
      );
      setClockNotes('');
      void invalidateAttendance();
    },
    onError: (err) => {
      notifyError('Clock out failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const createForm = useForm<CreateAttendanceValues>({
    resolver: zodResolver(createAttendanceSchema),
    defaultValues: {
      employee_id: '',
      attendance_date: todayIso(),
      clock_in: '08:50',
      clock_out: '17:30',
      status: '',
      work_mode: '',
      notes: '',
    },
  });

  const editForm = useForm<EditAttendanceValues>({
    resolver: zodResolver(editAttendanceSchema),
    defaultValues: {
      clock_in: '',
      clock_out: '',
      status: 'PRESENT',
      work_mode: 'WFO',
      notes: '',
    },
  });

  const onCreateSubmit = async (values: CreateAttendanceValues) => {
    try {
      await apiRequest('/attendance', {
        method: 'POST',
        body: {
          ...values,
          clock_in: values.clock_in || null,
          clock_out: values.clock_out || null,
          notes: values.notes || null,
        },
      });
      notifySuccess('Attendance record added');
      setCreateOpen(false);
      createForm.reset();
      await invalidateAttendance();
    } catch (err) {
      notifyError('Failed to record attendance', err instanceof ApiError ? err.message : undefined);
    }
  };

  const onEditSubmit = async (values: EditAttendanceValues) => {
    if (!editTarget) return;
    try {
      await apiRequest(`/attendance/${editTarget.id}`, {
        method: 'PUT',
        body: {
          clock_in: values.clock_in || null,
          clock_out: values.clock_out || null,
          status: values.status as AttendanceStatus,
          work_mode: values.work_mode as WorkMode,
          notes: values.notes || null,
        },
      });
      notifySuccess('Attendance record updated');
      setEditTarget(null);
      await invalidateAttendance();
    } catch (err) {
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleExport = async () => {
    try {
      await apiDownload(`/attendance/export${buildQueryString(filterParams)}`, 'attendance.csv');
      notifySuccess('Attendance CSV exported');
    } catch (err) {
      notifyError('Export failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleSortChange = (key: string) => {
    setPage(1);
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const summary = summaryQuery.data;
  const myToday = summary?.my_today ?? null;

  const columns: ColumnDef<AttendanceRecord>[] = [
    {
      key: 'employee_name',
      header: 'Employee',
      sortKey: 'employee_name',
      render: (r) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={r.employee_name} size="sm" />
          <div className="min-w-0">
            <Link
              to={`/employees/${r.employee_id}`}
              className="block truncate font-semibold text-slate-900 transition-colors hover:text-indigo-600"
            >
              {r.employee_name}
            </Link>
            <p className="truncate text-xs text-slate-500">
              <span className="font-mono">{r.employee_number}</span> · {r.department_name}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'attendance_date',
      header: 'Date',
      sortKey: 'attendance_date',
      render: (r) => (
        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
          {formatDateDMY(r.attendance_date)}
        </span>
      ),
    },
    {
      key: 'time_window',
      header: 'Check In / Out',
      sortKey: 'clock_in',
      render: (r) => (
        <div className="flex items-center gap-2 tabular-nums">
          <span className="font-mono text-xs font-semibold text-slate-800">
            {r.clock_in ?? '--:--'} → {r.clock_out ?? '--:--'}
          </span>
          <StatusBadge status={r.work_mode} />
        </div>
      ),
    },
    {
      key: 'work_hours',
      header: 'Hours',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
          {r.work_hours !== null ? `${r.work_hours}h` : '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (r) => (
        <span className="line-clamp-1 max-w-[200px] text-xs text-slate-500" title={r.notes ?? ''}>
          {r.notes ?? '-'}
        </span>
      ),
    },
    ...(canUpdate
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right',
            render: (r: AttendanceRecord) => (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                  onClick={() => {
                    setEditTarget(r);
                    editForm.reset({
                      clock_in: r.clock_in ?? '',
                      clock_out: r.clock_out ?? '',
                      status: r.status,
                      work_mode: r.work_mode,
                      notes: r.notes ?? '',
                    });
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Adjust
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const hasFilters = Boolean(
    search ||
      statusFilter ||
      departmentFilter ||
      workModeFilter ||
      monthFilter !== currentMonthIso()
  );

  const summaryCards = [
    {
      label: 'Present',
      value: summary?.present_count ?? 0,
      caption: `On-time check-ins (${summaryDate})`,
      icon: CheckCircle2,
      bar: 'from-emerald-500 to-teal-500',
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Late Arrivals',
      value: summary?.late_count ?? 0,
      caption: 'Checked in after 09:05',
      icon: AlertTriangle,
      bar: 'from-amber-500 to-orange-500',
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Leave / Absent',
      value: summary?.absent_or_leave_count ?? 0,
      caption: 'Scheduled leave or absent',
      icon: CalendarOff,
      bar: 'from-rose-500 to-pink-500',
      iconBg: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Avg Work Hours',
      value: `${summary?.avg_work_hours ?? 0}h`,
      caption: `${summary?.total_tracked ?? 0} tracked records`,
      icon: Timer,
      bar: 'from-indigo-500 to-violet-500',
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Attendance"
        description="Daily check-in/out tracking, work modes, and attendance log adjustments."
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canManageTeamAttendance ? (
              <Button
                type="button"
                onClick={() => {
                  createForm.reset({
                    employee_id: '',
                    attendance_date: todayIso(),
                    clock_in: '08:50',
                    clock_out: '17:30',
                    status: '',
                    work_mode: '',
                    notes: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Record Attendance
              </Button>
            ) : null}
          </>
        }
      />

      {/* Self-service Clock In / Clock Out Banner for linked employees */}
      {user?.employee_id && canCreate ? (
        <Card className="overflow-hidden border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/60">
          <CardContent className="flex flex-col gap-5 p-5 pt-5 sm:p-5 sm:pt-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20">
                <Clock className="h-7 w-7" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {liveTime}
                  </span>
                  {myToday ? (
                    <StatusBadge status={myToday.status} />
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      Not clocked in today
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {formatDateDMY(new Date())}
                  {myToday?.clock_in ? ` · In at ${myToday.clock_in}` : ''}
                  {myToday?.clock_out ? ` · Out at ${myToday.clock_out} (${myToday.work_hours ?? 0}h)` : ''}
                </p>
              </div>
            </div>

            {!myToday?.clock_out ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {!myToday?.clock_in ? (
                  <div className="inline-flex rounded-xl border border-slate-200/80 bg-white p-1">
                    {WORK_MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setClockMode(opt.value)}
                        className={cn(
                          'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                          clockMode === opt.value
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                <Input
                  value={clockNotes}
                  onChange={(e) => setClockNotes(e.target.value)}
                  placeholder={myToday?.clock_in ? 'Wrap-up note (optional)...' : 'Work note (optional)...'}
                  className="w-48 bg-white sm:w-56"
                />

                {!myToday?.clock_in ? (
                  <Button
                    type="button"
                    disabled={clockInMutation.isPending}
                    onClick={() => clockInMutation.mutate()}
                  >
                    <LogIn className="h-4 w-4" />
                    {clockInMutation.isPending ? 'Clocking in...' : 'Clock In'}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={clockOutMutation.isPending}
                    onClick={() => clockOutMutation.mutate()}
                  >
                    <LogOut className="h-4 w-4" />
                    {clockOutMutation.isPending ? 'Clocking out...' : 'Clock Out'}
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2 text-xs font-semibold text-emerald-700">
                Today&apos;s shift completed ({myToday.work_hours ?? 0}h logged)
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Daily Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="group relative overflow-hidden">
              <CardContent className="p-5 pt-5 sm:p-5 sm:pt-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {card.value}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-slate-400">{card.caption}</p>
                  </div>
                  <div
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
                      card.iconBg
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <FilterPanel
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setMonthFilter(currentMonthIso());
          setStatusFilter('');
          setDepartmentFilter('');
          setWorkModeFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search employee name or ID..."
        />
        <MonthYearPicker
          ariaLabel="Filter by month and year"
          value={monthFilter}
          onChange={(val) => {
            setMonthFilter(val);
            setPage(1);
          }}
          className="min-w-[175px]"
        />
        <SearchableSelect
          ariaLabel="Filter by attendance status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={STATUS_OPTIONS.filter((o) => o.value !== '')}
        />
        {readScope === 'ALL' ? (
          <SearchableSelect
            ariaLabel="Filter by department"
            value={departmentFilter}
            onChange={(val) => {
              setDepartmentFilter(val);
              setPage(1);
            }}
            placeholder="All Departments"
            searchPlaceholder="Search department..."
            allowClear
            className="min-w-[190px]"
            options={(departmentsQuery.data ?? []).map((d) => ({
              value: d.id,
              label: d.department_name,
              description: d.department_code,
            }))}
          />
        ) : null}
        <SearchableSelect
          ariaLabel="Filter by work mode"
          value={workModeFilter}
          onChange={(val) => {
            setWorkModeFilter(val);
            setPage(1);
          }}
          placeholder="All Work Modes"
          searchPlaceholder="Search work mode..."
          allowClear
          className="min-w-[165px]"
          options={[
            { value: 'WFO', label: 'WFO' },
            { value: 'WFH', label: 'WFH' },
            { value: 'FIELD', label: 'Field' },
          ]}
        />
      </FilterPanel>

      {attendanceQuery.isLoading ? (
        <LoadingState variant="table" label="Loading attendance logs..." />
      ) : attendanceQuery.isError ? (
        <ErrorState onRetry={() => void attendanceQuery.refetch()} />
      ) : !attendanceQuery.data?.data.length ? (
        <EmptyState
          title="No attendance records found"
          description="Try clearing date or status filters, or record a new attendance entry."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={attendanceQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {attendanceQuery.data.meta ? (
            <Pagination
              meta={attendanceQuery.data.meta}
              onPageChange={setPage}
              perPage={perPage}
              onPerPageChange={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}

      {/* Manual Record Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Attendance</DialogTitle>
            <DialogDescription>
              Log daily attendance, leave, or field work on behalf of an employee.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <FormField
              label="Employee"
              htmlFor="att-emp"
              error={createForm.formState.errors.employee_id?.message}
              required
            >
              <SearchableSelect
                id="att-emp"
                value={createForm.watch('employee_id')}
                onChange={(val) => createForm.setValue('employee_id', val, { shouldValidate: true })}
                placeholder="Select employee..."
                searchPlaceholder="Search employee name or ID..."
                options={(employeesQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: `${emp.employee_number} · ${emp.department_name}`,
                }))}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Date"
                htmlFor="att-date"
                error={createForm.formState.errors.attendance_date?.message}
                required
              >
                <Input id="att-date" type="date" {...createForm.register('attendance_date')} />
              </FormField>
              <FormField label="Work Mode" htmlFor="att-mode" required error={createForm.formState.errors.work_mode?.message}>
                <SearchableSelect
                  id="att-mode"
                  value={createForm.watch('work_mode')}
                  onChange={(val) =>
                    createForm.setValue('work_mode', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select work mode"
                  searchPlaceholder="Search work mode..."
                  options={[
                    { value: 'WFO', label: 'WFO (Office)' },
                    { value: 'WFH', label: 'WFH (Remote)' },
                    { value: 'FIELD', label: 'Field / Client Site' },
                  ]}
                />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Clock In" htmlFor="att-in">
                <Input id="att-in" type="time" {...createForm.register('clock_in')} />
              </FormField>
              <FormField label="Clock Out" htmlFor="att-out">
                <Input id="att-out" type="time" {...createForm.register('clock_out')} />
              </FormField>
              <FormField label="Status" htmlFor="att-status" required error={createForm.formState.errors.status?.message}>
                <SearchableSelect
                  id="att-status"
                  value={createForm.watch('status')}
                  onChange={(val) =>
                    createForm.setValue('status', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select status"
                  searchPlaceholder="Search status..."
                  options={[
                    { value: 'PRESENT', label: 'Present' },
                    { value: 'LATE', label: 'Late' },
                    { value: 'HALF_DAY', label: 'Half Day' },
                    { value: 'ON_LEAVE', label: 'On Leave' },
                    { value: 'ABSENT', label: 'Absent' },
                  ]}
                />
              </FormField>
            </div>

            <FormField label="Notes" htmlFor="att-notes">
              <Input
                id="att-notes"
                placeholder="Optional note or justification..."
                {...createForm.register('notes')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting}>
                {createForm.formState.isSubmitting ? 'Saving...' : 'Save Record'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Adjust Attendance Modal */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Attendance</DialogTitle>
            <DialogDescription>
              {editTarget
                ? `${editTarget.employee_name} (${editTarget.employee_number}) · ${formatDateDMY(editTarget.attendance_date)}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Clock In" htmlFor="edit-att-in">
                <Input id="edit-att-in" type="time" {...editForm.register('clock_in')} />
              </FormField>
              <FormField label="Clock Out" htmlFor="edit-att-out">
                <Input id="edit-att-out" type="time" {...editForm.register('clock_out')} />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Status" htmlFor="edit-att-status" required>
                <SearchableSelect
                  id="edit-att-status"
                  value={editForm.watch('status')}
                  onChange={(val) =>
                    editForm.setValue('status', val as AttendanceStatus, {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search status..."
                  options={[
                    { value: 'PRESENT', label: 'Present' },
                    { value: 'LATE', label: 'Late' },
                    { value: 'HALF_DAY', label: 'Half Day' },
                    { value: 'ON_LEAVE', label: 'On Leave' },
                    { value: 'ABSENT', label: 'Absent' },
                  ]}
                />
              </FormField>
              <FormField label="Work Mode" htmlFor="edit-att-mode" required>
                <SearchableSelect
                  id="edit-att-mode"
                  value={editForm.watch('work_mode')}
                  onChange={(val) =>
                    editForm.setValue('work_mode', val as AttendanceRecord['work_mode'], {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search work mode..."
                  options={[
                    { value: 'WFO', label: 'WFO (Office)' },
                    { value: 'WFH', label: 'WFH (Remote)' },
                    { value: 'FIELD', label: 'Field / Client Site' },
                  ]}
                />
              </FormField>
            </div>

            <FormField label="Adjustment Notes" htmlFor="edit-att-notes">
              <Input id="edit-att-notes" {...editForm.register('notes')} />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? 'Saving...' : 'Save Adjustment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AttendancePage;
