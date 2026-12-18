import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Banknote,
  Check,
  CheckCircle2,
  Clock4,
  Download,
  Paperclip,
  Plus,
  Receipt,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, currentMonthIso, formatDateDMY } from '@/lib/utils';
import type {
  DepartmentItem,
  EmployeeListItem,
  ReimbursementItem,
  ReimbursementOverview,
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
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Rejected', value: 'REJECTED' },
];

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

const claimSchema = z.object({
  employee_id: z.string().optional(),
  title: z.string().min(3, 'Claim title is required'),
  category: z.string().min(1, 'Category is required'),
  expense_date: z.string().min(1, 'Expense date is required'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  description: z.string().optional(),
});

type ClaimFormValues = z.infer<typeof claimSchema>;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ReimbursementPage() {
  const { user, hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('reimbursement.create');
  const canApprove = hasPermission('reimbursement.approve');
  const readScope = permissionScope('reimbursement.read');
  const createScope = permissionScope('reimbursement.create');
  const canSubmitForOthers =
    canCreate && (createScope === 'ALL' || createScope === 'DEPARTMENT');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState(() => currentMonthIso());
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('expense_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [receiptFileName, setReceiptFileName] = useState('');
  const [reviewTarget, setReviewTarget] = useState<{
    item: ReimbursementItem;
    mode: 'approve' | 'reject';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const overviewQuery = useQuery({
    queryKey: ['reimbursements', 'overview'],
    queryFn: async () =>
      (await apiRequest<ReimbursementOverview>('/reimbursements/overview')).data,
  });

  const filterParams = {
    search,
    month: monthFilter || undefined,
    status: statusFilter || undefined,
    category: categoryFilter || undefined,
    department_id: departmentFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const claimsQuery = useQuery({
    queryKey: ['reimbursements', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<ReimbursementItem[]>(`/reimbursements${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'reimb-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'reimb-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canSubmitForOthers,
  });

  const invalidateReimbursements = async () => {
    await queryClient.invalidateQueries({ queryKey: ['reimbursements'] });
  };

  const form = useForm<ClaimFormValues>({
    resolver: zodResolver(claimSchema),
    defaultValues: {
      employee_id: user?.employee_id ?? '',
      title: '',
      category: '',
      expense_date: todayIso(),
      amount: 0,
      description: '',
    },
  });

  const onCreateSubmit = async (values: ClaimFormValues) => {
    try {
      await apiRequest('/reimbursements', {
        method: 'POST',
        body: {
          ...values,
          employee_id: values.employee_id || user?.employee_id || undefined,
          receipt_name: receiptFileName || null,
        },
      });
      notifySuccess('Reimbursement claim submitted');
      setCreateOpen(false);
      setReceiptFileName('');
      form.reset();
      await invalidateReimbursements();
    } catch (err) {
      notifyError('Submission failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!reviewTarget) return;
      return apiRequest(`/reimbursements/${reviewTarget.item.id}/${reviewTarget.mode}`, {
        method: 'POST',
        body: { review_notes: reviewNotes },
      });
    },
    onSuccess: async () => {
      notifySuccess(
        reviewTarget?.mode === 'approve' ? 'Claim approved' : 'Claim rejected'
      );
      setReviewTarget(null);
      setReviewNotes('');
      await invalidateReimbursements();
    },
    onError: (err) => {
      notifyError('Action failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const markPaidMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/reimbursements/${id}/mark-paid`, { method: 'POST' }),
    onSuccess: async () => {
      notifySuccess('Reimbursement marked as paid');
      await invalidateReimbursements();
    },
    onError: (err) => {
      notifyError('Action failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/reimbursements/export${buildQueryString(filterParams)}`, 'reimbursements.csv');
      notifySuccess('Reimbursements CSV exported');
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
      label: 'Pending Claims',
      value: overview?.pending_count ?? 0,
      caption: `${overview?.total_claims ?? 0} total claims tracked`,
      icon: Clock4,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Pending Amount',
      value: formatIdr(overview?.pending_amount ?? 0),
      caption: 'Awaiting manager/finance approval',
      icon: Receipt,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Approved (Unpaid)',
      value: formatIdr(overview?.approved_amount ?? 0),
      caption: 'Ready for disbursement',
      icon: CheckCircle2,
      iconBg: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Total Disbursed',
      value: formatIdr(overview?.paid_amount ?? 0),
      caption: 'Completed reimbursements',
      icon: Wallet,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
  ];

  const columns: ColumnDef<ReimbursementItem>[] = [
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
      key: 'title',
      header: 'Expense Claim',
      render: (r) => (
        <div className="max-w-[240px]">
          <p className="truncate font-semibold text-slate-900" title={r.title}>
            {r.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
            {r.receipt_name ? (
              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                <Paperclip className="h-3 w-3" />
                {r.receipt_name}
              </span>
            ) : (
              <span>{r.description ?? 'No receipt attached'}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (r) => <StatusBadge status={r.category} />,
    },
    {
      key: 'expense_date',
      header: 'Expense Date',
      sortKey: 'expense_date',
      render: (r) => (
        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
          {formatDateDMY(r.expense_date)}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      sortKey: 'amount',
      render: (r) => (
        <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
          {formatIdr(r.amount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    ...(canApprove
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right',
            render: (r: ReimbursementItem) => (
              <div className="flex justify-end gap-1">
                {r.status === 'PENDING' ? (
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
                {r.status === 'APPROVED' ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-indigo-700 hover:bg-indigo-50"
                    disabled={markPaidMutation.isPending}
                    onClick={() => markPaidMutation.mutate(r.id)}
                  >
                    <Banknote className="h-3.5 w-3.5" />
                    Mark Paid
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ];

  const hasFilters = Boolean(
    search ||
      statusFilter ||
      categoryFilter ||
      departmentFilter ||
      monthFilter !== currentMonthIso()
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reimbursement"
        description="Submit expense claims, attach receipts, and manage approvals and disbursements."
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
                  setReceiptFileName('');
                  form.reset({
                    employee_id: user?.employee_id ?? '',
                    title: '',
                    category: '',
                    expense_date: todayIso(),
                    amount: 0,
                    description: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Submit Claim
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
          setCategoryFilter('');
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
          placeholder="Search claim title or employee..."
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
          ariaLabel="Filter by reimbursement status"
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
          ariaLabel="Filter by category"
          value={categoryFilter}
          onChange={(val) => {
            setCategoryFilter(val);
            setPage(1);
          }}
          placeholder="All Categories"
          searchPlaceholder="Search category..."
          allowClear
          className="min-w-[165px]"
          options={[
            { value: 'TRAVEL', label: 'Travel' },
            { value: 'MEDICAL', label: 'Medical' },
            { value: 'MEAL', label: 'Meal' },
            { value: 'EQUIPMENT', label: 'Equipment' },
            { value: 'OTHER', label: 'Other' },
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

      {claimsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading reimbursement claims..." />
      ) : claimsQuery.isError ? (
        <ErrorState onRetry={() => void claimsQuery.refetch()} />
      ) : !claimsQuery.data?.data.length ? (
        <EmptyState
          title="No reimbursement claims found"
          description="Submit a new expense claim or clear active filters."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={claimsQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {claimsQuery.data.meta ? (
            <Pagination
              meta={claimsQuery.data.meta}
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

      {/* Submit Claim Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Reimbursement Claim</DialogTitle>
            <DialogDescription>
              Provide expense details and attach a supporting receipt.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onCreateSubmit)} className="space-y-4">
            {canSubmitForOthers ? (
              <FormField label="Employee" htmlFor="reimb-emp" required>
                <SearchableSelect
                  id="reimb-emp"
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

            <FormField
              label="Claim Title"
              htmlFor="reimb-title"
              error={form.formState.errors.title?.message}
              required
            >
              <Input
                id="reimb-title"
                placeholder="e.g., Client visit train ticket"
                {...form.register('title')}
              />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Category" htmlFor="reimb-cat" required error={form.formState.errors.category?.message}>
                <SearchableSelect
                  id="reimb-cat"
                  value={form.watch('category')}
                  onChange={(val) =>
                    form.setValue('category', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select category"
                  searchPlaceholder="Search category..."
                  options={[
                    { value: 'TRAVEL', label: 'Travel' },
                    { value: 'MEDICAL', label: 'Medical' },
                    { value: 'MEAL', label: 'Meal' },
                    { value: 'EQUIPMENT', label: 'Equipment' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </FormField>
              <FormField
                label="Expense Date"
                htmlFor="reimb-date"
                error={form.formState.errors.expense_date?.message}
                required
              >
                <Input id="reimb-date" type="date" {...form.register('expense_date')} />
              </FormField>
            </div>

            <FormField
              label="Amount (IDR)"
              htmlFor="reimb-amount"
              error={form.formState.errors.amount?.message}
              required
            >
              <Input id="reimb-amount" type="number" {...form.register('amount')} />
            </FormField>

            <FormField label="Description" htmlFor="reimb-desc">
              <Input
                id="reimb-desc"
                placeholder="Optional expense notes..."
                {...form.register('description')}
              />
            </FormField>

            <FormField label="Receipt Attachment" htmlFor="reimb-receipt">
              <Input
                id="reimb-receipt"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setReceiptFileName(e.target.files?.[0]?.name ?? '')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Submitting...' : 'Submit Claim'}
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
              {reviewTarget?.mode === 'approve'
                ? 'Approve Reimbursement'
                : 'Reject Reimbursement'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget
                ? `${reviewTarget.item.employee_name} · ${reviewTarget.item.title} (${formatIdr(reviewTarget.item.amount)})`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Review Note" htmlFor="reimb-review-note">
              <Input
                id="reimb-review-note"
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
    </div>
  );
}

export default ReimbursementPage;
