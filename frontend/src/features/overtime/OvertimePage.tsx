import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlarmClock,
  AlarmClockPlus,
  Ban,
  Banknote,
  Check,
  Clock4,
  Download,
  FileText,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, currentMonthIso, formatDateDMY } from '@/lib/utils';
import type {
  DepartmentItem,
  EmployeeListItem,
  OvertimeItem,
  OvertimeOverview,
} from '@/types/api';
import {
  ConfirmationDialog,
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
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function previewHours(start: string, end: string): number {
  if (!start || !end) return 0;
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);
  if (
    h1 === undefined ||
    m1 === undefined ||
    h2 === undefined ||
    m2 === undefined ||
    Number.isNaN(h1) ||
    Number.isNaN(m1) ||
    Number.isNaN(h2) ||
    Number.isNaN(m2)
  ) {
    return 0;
  }
  const diff = h2 * 60 + m2 - (h1 * 60 + m1);
  return diff > 0 ? Math.round((diff / 60) * 10) / 10 : 0;
}

const overtimeSchema = z
  .object({
    employee_id: z.string().optional(),
    overtime_date: z.string().min(1, 'Overtime date is required'),
    start_time: z.string().min(1, 'Start time is required'),
    end_time: z.string().min(1, 'End time is required'),
    rate_type: z.string().min(1, 'Rate type is required'),
    reason: z.string().min(3, 'Please provide a brief reason'),
  })
  .refine((d) => previewHours(d.start_time, d.end_time) > 0, {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

type OvertimeFormValues = z.infer<typeof overtimeSchema>;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function OvertimePage() {
  const { user, hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('overtime.create');
  const canApprove = hasPermission('overtime.approve');
  const readScope = permissionScope('overtime.read');
  const createScope = permissionScope('overtime.create');
  const canSubmitForOthers =
    canCreate && (createScope === 'ALL' || createScope === 'DEPARTMENT');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState(() => currentMonthIso());
  const [statusFilter, setStatusFilter] = useState('');
  const [rateFilter, setRateFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('overtime_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    item: OvertimeItem;
    mode: 'approve' | 'reject';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [cancelTarget, setCancelTarget] = useState<OvertimeItem | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['overtime', 'overview'],
    queryFn: async () => (await apiRequest<OvertimeOverview>('/overtime/overview')).data,
  });

  const filterParams = {
    search,
    month: monthFilter || undefined,
    status: statusFilter || undefined,
    rate_type: rateFilter || undefined,
    department_id: departmentFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const overtimeQuery = useQuery({
    queryKey: ['overtime', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<OvertimeItem[]>(`/overtime${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'ot-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'ot-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canSubmitForOthers,
  });

  const invalidateOvertime = async () => {
    await queryClient.invalidateQueries({ queryKey: ['overtime'] });
  };

  const form = useForm<OvertimeFormValues>({
    resolver: zodResolver(overtimeSchema),
    defaultValues: {
      employee_id: user?.employee_id ?? '',
      overtime_date: todayIso(),
      start_time: '18:00',
      end_time: '20:30',
      rate_type: '',
      reason: '',
    },
  });

  const watchedStart = form.watch('start_time');
  const watchedEnd = form.watch('end_time');
  const calculatedHours = previewHours(watchedStart, watchedEnd);

  const onCreateSubmit = async (values: OvertimeFormValues) => {
    try {
      await apiRequest('/overtime', {
        method: 'POST',
        body: {
          ...values,
          employee_id: values.employee_id || user?.employee_id || undefined,
        },
      });
      notifySuccess('Overtime request submitted');
      setCreateOpen(false);
      form.reset();
      await invalidateOvertime();
    } catch (err) {
      notifyError('Submission failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!reviewTarget) return;
      return apiRequest(`/overtime/${reviewTarget.item.id}/${reviewTarget.mode}`, {
        method: 'POST',
        body: { review_notes: reviewNotes },
      });
    },
    onSuccess: async () => {
      notifySuccess(
        reviewTarget?.mode === 'approve' ? 'Overtime approved' : 'Overtime rejected'
      );
      setReviewTarget(null);
      setReviewNotes('');
      await invalidateOvertime();
    },
    onError: (err) => {
      notifyError('Action failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`/overtime/${id}/cancel`, { method: 'POST' }),
    onSuccess: async () => {
      notifySuccess('Overtime request cancelled');
      setCancelTarget(null);
      await invalidateOvertime();
    },
    onError: (err) => {
      notifyError('Cancel failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/overtime/export${buildQueryString(filterParams)}`, 'overtime.csv');
      notifySuccess('Overtime CSV exported');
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

  const overview = overviewQuery.data;
  const kpiCards = [
    {
      label: 'Pending Approvals',
      value: overview?.pending_count ?? 0,
      caption: 'Awaiting manager or HR review',
      icon: Clock4,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Approved Hours (Month)',
      value: `${overview?.approved_hours_month ?? 0}h`,
      caption: 'Verified overtime hours',
      icon: AlarmClockPlus,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Estimated Overtime Pay',
      value: formatIdr(overview?.total_estimated_pay ?? 0),
      caption: 'Approved overtime compensation',
      icon: Banknote,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Total Requests',
      value: overview?.total_requests ?? 0,
      caption: 'Across visible scope',
      icon: FileText,
      iconBg: 'bg-sky-50 text-sky-600',
    },
  ];

  const columns: ColumnDef<OvertimeItem>[] = [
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
      key: 'overtime_date',
      header: 'Date & Window',
      sortKey: 'overtime_date',
      render: (r) => (
        <div className="text-xs tabular-nums">
          <p className="font-mono font-semibold text-slate-800">{formatDateDMY(r.overtime_date)}</p>
          <p className="font-mono text-slate-500">
            {r.start_time} → {r.end_time} ({r.total_hours}h)
          </p>
        </div>
      ),
    },
    {
      key: 'rate_type',
      header: 'Rate',
      render: (r) => <StatusBadge status={r.rate_type} />,
    },
    {
      key: 'estimated_pay',
      header: 'Est. Pay',
      render: (r) => (
        <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
          {formatIdr(r.estimated_pay)}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => (
        <span className="line-clamp-1 max-w-[220px] text-xs text-slate-600" title={r.reason}>
          {r.reason}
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
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end gap-1">
          {r.status === 'PENDING' && canApprove ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                onClick={() => {
                  setReviewNotes('');
                  setReviewTarget({ item: r, mode: 'approve' });
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => {
                  setReviewNotes('');
                  setReviewTarget({ item: r, mode: 'reject' });
                }}
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </Button>
            </>
          ) : null}
          {r.status === 'PENDING' && canCreate && r.employee_id === user?.employee_id ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              onClick={() => setCancelTarget(r)}
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    search ||
      statusFilter ||
      rateFilter ||
      departmentFilter ||
      monthFilter !== currentMonthIso()
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overtime Management"
        description="Submit overtime requests, track approved hours, and estimate overtime compensation."
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canCreate && (user?.employee_id || canSubmitForOthers) ? (
              <Button
                type="button"
                onClick={() => {
                  form.reset({
                    employee_id: user?.employee_id ?? '',
                    overtime_date: todayIso(),
                    start_time: '18:00',
                    end_time: '20:30',
                    rate_type: '',
                    reason: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Request Overtime
              </Button>
            ) : null}
          </>
        }
      />

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="group relative overflow-hidden">
              <CardContent className="p-5 pt-5 sm:p-5 sm:pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className="mt-2 truncate font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {card.value}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-slate-400">{card.caption}</p>
                  </div>
                  <div
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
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
          setRateFilter('');
          setDepartmentFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search employee or reason..."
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
          ariaLabel="Filter by overtime status"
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
        <SearchableSelect
          ariaLabel="Filter by rate type"
          value={rateFilter}
          onChange={(val) => {
            setRateFilter(val);
            setPage(1);
          }}
          placeholder="All Rate Types"
          searchPlaceholder="Search rate type..."
          allowClear
          className="min-w-[170px]"
          options={[
            { value: 'WEEKDAY', label: 'Weekday (1.5x)' },
            { value: 'WEEKEND', label: 'Weekend (2.0x)' },
            { value: 'HOLIDAY', label: 'Holiday (3.0x)' },
          ]}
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
      </FilterPanel>

      {overtimeQuery.isLoading ? (
        <LoadingState variant="table" label="Loading overtime requests..." />
      ) : overtimeQuery.isError ? (
        <ErrorState onRetry={() => void overtimeQuery.refetch()} />
      ) : !overtimeQuery.data?.data.length ? (
        <EmptyState
          title="No overtime requests found"
          description="Submit an overtime request or clear active filters."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={overtimeQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {overtimeQuery.data.meta ? (
            <Pagination
              meta={overtimeQuery.data.meta}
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

      {/* Request Overtime Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Overtime</DialogTitle>
            <DialogDescription>
              Log extra work hours for manager or HR approval.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onCreateSubmit)} className="space-y-4">
            {canSubmitForOthers ? (
              <FormField label="Employee" htmlFor="ot-emp" required>
                <SearchableSelect
                  id="ot-emp"
                  value={form.watch('employee_id') ?? ''}
                  onChange={(val) => form.setValue('employee_id', val, { shouldValidate: true })}
                  placeholder="Select employee..."
                  searchPlaceholder="Search employee name or ID..."
                  options={(employeesQuery.data ?? []).map((emp) => ({
                    value: emp.id,
                    label: emp.full_name,
                    description: `${emp.employee_number} · ${emp.department_name}`,
                  }))}
                />
              </FormField>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Overtime Date"
                htmlFor="ot-date"
                error={form.formState.errors.overtime_date?.message}
                required
              >
                <Input id="ot-date" type="date" {...form.register('overtime_date')} />
              </FormField>
              <FormField label="Rate Type" htmlFor="ot-rate" required error={form.formState.errors.rate_type?.message}>
                <SearchableSelect
                  id="ot-rate"
                  value={form.watch('rate_type')}
                  onChange={(val) =>
                    form.setValue('rate_type', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select rate type"
                  searchPlaceholder="Search rate type..."
                  options={[
                    { value: 'WEEKDAY', label: 'Weekday (1.5x)' },
                    { value: 'WEEKEND', label: 'Weekend (2.0x)' },
                    { value: 'HOLIDAY', label: 'Public Holiday (3.0x)' },
                  ]}
                />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Start Time"
                htmlFor="ot-start"
                error={form.formState.errors.start_time?.message}
                required
              >
                <Input id="ot-start" type="time" {...form.register('start_time')} />
              </FormField>
              <FormField
                label="End Time"
                htmlFor="ot-end"
                error={form.formState.errors.end_time?.message}
                required
              >
                <Input id="ot-end" type="time" {...form.register('end_time')} />
              </FormField>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-indigo-50/70 px-3.5 py-2 text-xs font-medium text-indigo-800">
              <AlarmClock className="h-4 w-4 text-indigo-600" />
              <span>
                Calculated duration:{' '}
                <strong className="tabular-nums">{calculatedHours} hours</strong>
              </span>
            </div>

            <FormField
              label="Reason / Task"
              htmlFor="ot-reason"
              error={form.formState.errors.reason?.message}
              required
            >
              <Input
                id="ot-reason"
                placeholder="e.g., Production deployment or month-end closing..."
                {...form.register('reason')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Submitting...' : 'Submit Overtime'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Modal */}
      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewTarget?.mode === 'approve' ? 'Approve Overtime' : 'Reject Overtime'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget
                ? `${reviewTarget.item.employee_name} · ${formatDateDMY(reviewTarget.item.overtime_date)} (${reviewTarget.item.start_time}–${reviewTarget.item.end_time}, ${reviewTarget.item.total_hours}h)`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {reviewTarget ? (
              <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                Task: <span className="font-medium text-slate-800">{reviewTarget.item.reason}</span>
              </p>
            ) : null}
            <FormField label="Review Note" htmlFor="ot-review-note">
              <Input
                id="ot-review-note"
                placeholder={
                  reviewTarget?.mode === 'approve'
                    ? 'Optional approval note...'
                    : 'Reason for rejection...'
                }
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={reviewTarget?.mode === 'reject' ? 'destructive' : 'default'}
              disabled={reviewMutation.isPending}
              onClick={() => reviewMutation.mutate()}
            >
              {reviewMutation.isPending
                ? 'Processing...'
                : reviewTarget?.mode === 'approve'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel Overtime Request"
        description={
          cancelTarget
            ? `Cancel your overtime request on ${formatDateDMY(cancelTarget.overtime_date)} (${cancelTarget.start_time}–${cancelTarget.end_time})?`
            : ''
        }
        confirmLabel="Cancel Request"
        variant="destructive"
        isPending={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
      />
    </div>
  );
}

export default OvertimePage;
