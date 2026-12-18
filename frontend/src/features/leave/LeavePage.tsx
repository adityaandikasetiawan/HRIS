import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  Check,
  Clock4,
  Download,
  FileText,
  Palmtree,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, currentMonthIso, formatDateDMY } from '@/lib/utils';
import type {
  DepartmentItem,
  EmployeeListItem,
  LeaveOverview,
  LeaveRequestItem,
} from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  DateRangePicker,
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

const leaveRequestSchema = z
  .object({
    employee_id: z.string().optional(),
    leave_type: z.string().min(1, 'Leave type is required'),
    start_date: z.string().min(1, 'Start date is required'),
    end_date: z.string().min(1, 'End date is required'),
    reason: z.string().min(3, 'Please provide a brief reason'),
  })
  .refine((d) => d.end_date >= d.start_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
  });

type LeaveFormValues = z.infer<typeof leaveRequestSchema>;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function previewDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function LeavePage() {
  const { user, hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('leave.create');
  const canApprove = hasPermission('leave.approve');
  const readScope = permissionScope('leave.read');
  const createScope = permissionScope('leave.create');
  const canSubmitForOthers =
    canCreate && (createScope === 'ALL' || createScope === 'DEPARTMENT');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState(() => currentMonthIso());
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    item: LeaveRequestItem;
    mode: 'approve' | 'reject';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['leave', 'overview'],
    queryFn: async () => (await apiRequest<LeaveOverview>('/leave/overview')).data,
  });

  const filterParams = {
    search,
    month: monthFilter || undefined,
    status: statusFilter || undefined,
    leave_type: typeFilter || undefined,
    department_id: departmentFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const leavesQuery = useQuery({
    queryKey: ['leave', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<LeaveRequestItem[]>(`/leave${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'leave-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'leave-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canSubmitForOthers,
  });

  const invalidateLeave = async () => {
    await queryClient.invalidateQueries({ queryKey: ['leave'] });
  };

  const form = useForm<LeaveFormValues>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      employee_id: user?.employee_id ?? '',
      leave_type: '',
      start_date: todayIso(),
      end_date: todayIso(),
      reason: '',
    },
  });

  const watchedStart = form.watch('start_date');
  const watchedEnd = form.watch('end_date');
  const calculatedDays = previewDays(watchedStart, watchedEnd);

  const onCreateSubmit = async (values: LeaveFormValues) => {
    try {
      await apiRequest('/leave', {
        method: 'POST',
        body: {
          ...values,
          employee_id: values.employee_id || user?.employee_id || undefined,
        },
      });
      notifySuccess('Leave request submitted');
      setCreateOpen(false);
      form.reset();
      await invalidateLeave();
    } catch (err) {
      notifyError('Submission failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!reviewTarget) return;
      return apiRequest(`/leave/${reviewTarget.item.id}/${reviewTarget.mode}`, {
        method: 'POST',
        body: { review_notes: reviewNotes },
      });
    },
    onSuccess: async () => {
      notifySuccess(
        reviewTarget?.mode === 'approve' ? 'Leave request approved' : 'Leave request rejected'
      );
      setReviewTarget(null);
      setReviewNotes('');
      await invalidateLeave();
    },
    onError: (err) => {
      notifyError('Action failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`/leave/${id}/cancel`, { method: 'POST' }),
    onSuccess: async () => {
      notifySuccess('Leave request cancelled');
      setCancelTarget(null);
      await invalidateLeave();
    },
    onError: (err) => {
      notifyError('Cancel failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/leave/export${buildQueryString(filterParams)}`, 'leave-requests.csv');
      notifySuccess('Leave requests exported');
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
      label: 'Approved This Month',
      value: overview?.approved_this_month ?? 0,
      caption: 'Scheduled leave requests',
      icon: CalendarCheck,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'On Leave Today',
      value: overview?.on_leave_today ?? 0,
      caption: 'Currently away from work',
      icon: Palmtree,
      iconBg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Total Requests',
      value: overview?.total_requests ?? 0,
      caption: 'Across visible scope',
      icon: FileText,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
  ];

  const columns: ColumnDef<LeaveRequestItem>[] = [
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
      key: 'leave_type',
      header: 'Type',
      render: (r) => <StatusBadge status={r.leave_type} />,
    },
    {
      key: 'start_date',
      header: 'Duration',
      sortKey: 'start_date',
      render: (r) => (
        <div className="text-xs tabular-nums">
          <p className="font-mono font-semibold text-slate-800">
            {formatDateDMY(r.start_date)} → {formatDateDMY(r.end_date)}
          </p>
          <p className="text-slate-500">
            {r.total_days} {r.total_days === 1 ? 'day' : 'days'}
          </p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (r) => (
        <div className="max-w-[240px] text-xs">
          <p className="line-clamp-1 font-medium text-slate-700" title={r.reason}>
            {r.reason}
          </p>
          {r.review_notes ? (
            <p className="line-clamp-1 text-slate-400" title={r.review_notes}>
              Note: {r.review_notes}
            </p>
          ) : null}
        </div>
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
      typeFilter ||
      departmentFilter ||
      monthFilter !== currentMonthIso()
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Track leave balances, submit time-off requests, and manage team approvals."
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
                    leave_type: '',
                    start_date: todayIso(),
                    end_date: todayIso(),
                    reason: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Request Leave
              </Button>
            ) : null}
          </>
        }
      />

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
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
          setTypeFilter('');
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
          ariaLabel="Filter by leave status"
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
          ariaLabel="Filter by leave type"
          value={typeFilter}
          onChange={(val) => {
            setTypeFilter(val);
            setPage(1);
          }}
          placeholder="All Leave Types"
          searchPlaceholder="Search leave type..."
          allowClear
          className="min-w-[170px]"
          options={[
            { value: 'ANNUAL', label: 'Annual' },
            { value: 'SICK', label: 'Sick' },
            { value: 'EMERGENCY', label: 'Emergency' },
            { value: 'MATERNITY', label: 'Maternity' },
            { value: 'UNPAID', label: 'Unpaid' },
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

      {leavesQuery.isLoading ? (
        <LoadingState variant="table" label="Loading leave requests..." />
      ) : leavesQuery.isError ? (
        <ErrorState onRetry={() => void leavesQuery.refetch()} />
      ) : !leavesQuery.data?.data.length ? (
        <EmptyState
          title="No leave requests found"
          description="Submit a new leave request or adjust your active filters."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={leavesQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {leavesQuery.data.meta ? (
            <Pagination
              meta={leavesQuery.data.meta}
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

      {/* Request Leave Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Leave</DialogTitle>
            <DialogDescription>
              Submit a leave request for approval by your manager or HR.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onCreateSubmit)} className="space-y-4">
            {canSubmitForOthers ? (
              <FormField label="Employee" htmlFor="leave-emp" required>
                <SearchableSelect
                  id="leave-emp"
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

            <FormField label="Leave Type" htmlFor="leave-type" required error={form.formState.errors.leave_type?.message}>
              <SearchableSelect
                id="leave-type"
                value={form.watch('leave_type')}
                onChange={(val) =>
                  form.setValue('leave_type', val, {
                    shouldValidate: true,
                  })
                }
                placeholder="Select leave type"
                searchPlaceholder="Search leave type..."
                options={[
                  { value: 'ANNUAL', label: 'Annual Leave' },
                  { value: 'SICK', label: 'Sick Leave' },
                  { value: 'EMERGENCY', label: 'Emergency Leave' },
                  { value: 'MATERNITY', label: 'Maternity Leave' },
                  { value: 'UNPAID', label: 'Unpaid Leave' },
                ]}
              />
            </FormField>

            <FormField
              label="Leave Date Range"
              htmlFor="leave-date-range"
              error={
                form.formState.errors.start_date?.message ??
                form.formState.errors.end_date?.message
              }
              required
            >
              <DateRangePicker
                id="leave-date-range"
                value={{ startDate: watchedStart, endDate: watchedEnd }}
                onChange={({ startDate, endDate }) => {
                  form.setValue('start_date', startDate, { shouldValidate: true });
                  form.setValue('end_date', endDate, { shouldValidate: true });
                }}
              />
            </FormField>

            <div className="flex items-center gap-2 rounded-xl bg-indigo-50/70 px-3.5 py-2 text-xs font-medium text-indigo-800">
              <CalendarDays className="h-4 w-4 text-indigo-600" />
              <span>
                Requested duration:{' '}
                <strong className="tabular-nums">
                  {calculatedDays} {calculatedDays === 1 ? 'day' : 'days'}
                </strong>
              </span>
            </div>

            <FormField
              label="Reason"
              htmlFor="leave-reason"
              error={form.formState.errors.reason?.message}
              required
            >
              <Input
                id="leave-reason"
                placeholder="Briefly describe the reason for leave..."
                {...form.register('reason')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Submitting...' : 'Submit Request'}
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
              {reviewTarget?.mode === 'approve' ? 'Approve Leave Request' : 'Reject Leave Request'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget
                ? `${reviewTarget.item.employee_name} · ${reviewTarget.item.leave_type} (${formatDateDMY(reviewTarget.item.start_date)} to ${formatDateDMY(reviewTarget.item.end_date)}, ${reviewTarget.item.total_days}d)`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {reviewTarget ? (
              <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                Reason: <span className="font-medium text-slate-800">{reviewTarget.item.reason}</span>
              </p>
            ) : null}
            <FormField label="Review Note" htmlFor="leave-review-note">
              <Input
                id="leave-review-note"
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
        title="Cancel Leave Request"
        description={
          cancelTarget
            ? `Cancel your ${cancelTarget.leave_type} leave request (${formatDateDMY(cancelTarget.start_date)} to ${formatDateDMY(cancelTarget.end_date)})?`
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

export default LeavePage;
