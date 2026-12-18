import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Play,
  Receipt,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, currentMonthIso } from '@/lib/utils';
import type { DepartmentItem, PayrollItem, PayrollOverview } from '@/types/api';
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
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Paid', value: 'PAID' },
];

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

const adjustSchema = z.object({
  allowances: z.coerce.number().min(0, 'Must be 0 or greater'),
  overtime_pay: z.coerce.number().min(0, 'Must be 0 or greater'),
  deductions: z.coerce.number().min(0, 'Must be 0 or greater'),
  tax_pph21: z.coerce.number().min(0, 'Must be 0 or greater'),
  notes: z.string().optional(),
});

type AdjustFormValues = z.infer<typeof adjustSchema>;

export function PayrollPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('payroll.create');
  const canApprove = hasPermission('payroll.approve');
  const readScope = permissionScope('payroll.read');

  const [period, setPeriod] = useState(() => currentMonthIso());
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sortBy, setSortBy] = useState('employee_number');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [adjustTarget, setAdjustTarget] = useState<PayrollItem | null>(null);
  const [payslipTarget, setPayslipTarget] = useState<PayrollItem | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['payroll', 'overview', period],
    queryFn: async () =>
      (await apiRequest<PayrollOverview>(`/payroll/overview?period=${period}`)).data,
  });

  const filterParams = {
    period,
    search,
    status: statusFilter || undefined,
    department_id: departmentFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const payrollQuery = useQuery({
    queryKey: ['payroll', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<PayrollItem[]>(`/payroll${queryString}`),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'payroll-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: readScope === 'ALL',
  });

  const invalidatePayroll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['payroll'] });
  };

  const generateMutation = useMutation({
    mutationFn: async () =>
      apiRequest<{ period: string; generated_count: number }>('/payroll/generate', {
        method: 'POST',
        body: { period },
      }),
    onSuccess: async (res) => {
      notifySuccess(
        'Payroll run generated',
        `${res.data.generated_count} new draft entries created for ${res.data.period}`
      );
      await invalidatePayroll();
    },
    onError: (err) => {
      notifyError('Generation failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'mark-paid' }) =>
      apiRequest<PayrollItem>(`/payroll/${id}/${action}`, { method: 'POST' }),
    onSuccess: async (_, vars) => {
      notifySuccess(vars.action === 'approve' ? 'Payroll approved' : 'Payroll marked as paid');
      await invalidatePayroll();
    },
    onError: (err) => {
      notifyError('Action failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const adjustForm = useForm<AdjustFormValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { allowances: 0, overtime_pay: 0, deductions: 0, tax_pph21: 0, notes: '' },
  });

  const onAdjustSubmit = async (values: AdjustFormValues) => {
    if (!adjustTarget) return;
    try {
      await apiRequest(`/payroll/${adjustTarget.id}`, { method: 'PUT', body: values });
      notifySuccess('Payroll entry adjusted');
      setAdjustTarget(null);
      await invalidatePayroll();
    } catch (err) {
      notifyError('Adjustment failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const handleExport = async () => {
    try {
      await apiDownload(`/payroll/export${buildQueryString(filterParams)}`, `payroll-${period}.csv`);
      notifySuccess('Payroll CSV exported');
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
      label: 'Total Net Payroll',
      value: formatIdr(overview?.total_net ?? 0),
      caption: `${overview?.employee_count ?? 0} employees in ${period}`,
      icon: Wallet,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Gross Earnings',
      value: formatIdr(overview?.total_gross ?? 0),
      caption: 'Base salary + allowances + overtime',
      icon: Banknote,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Deductions & PPh21',
      value: formatIdr(overview?.total_deductions ?? 0),
      caption: 'BPJS, statutory & income tax',
      icon: FileSpreadsheet,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Disbursement Status',
      value: `${overview?.paid_count ?? 0} / ${overview?.employee_count ?? 0}`,
      caption: `${overview?.approved_count ?? 0} approved · ${overview?.draft_count ?? 0} draft`,
      icon: CheckCircle2,
      iconBg: 'bg-sky-50 text-sky-600',
    },
  ];

  const columns: ColumnDef<PayrollItem>[] = [
    {
      key: 'employee_number',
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
      key: 'gross',
      header: 'Base & Allowances',
      render: (r) => (
        <div className="text-xs tabular-nums">
          <p className="font-semibold text-slate-800">{formatIdr(r.base_salary)}</p>
          <p className="text-slate-500">
            +{formatIdr(r.allowances + r.overtime_pay)}
          </p>
        </div>
      ),
    },
    {
      key: 'deductions',
      header: 'Deductions & Tax',
      render: (r) => (
        <span className="text-xs font-medium text-rose-600 tabular-nums">
          -{formatIdr(r.deductions + r.tax_pph21)}
        </span>
      ),
    },
    {
      key: 'net_salary',
      header: 'Net Salary',
      sortKey: 'net_salary',
      render: (r) => (
        <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
          {formatIdr(r.net_salary)}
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
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            onClick={() => setPayslipTarget(r)}
          >
            <Receipt className="h-3.5 w-3.5" />
            Payslip
          </Button>
          {r.status === 'DRAFT' && canCreate ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-indigo-700 hover:bg-indigo-50"
              onClick={() => {
                setAdjustTarget(r);
                adjustForm.reset({
                  allowances: r.allowances,
                  overtime_pay: r.overtime_pay,
                  deductions: r.deductions,
                  tax_pph21: r.tax_pph21,
                  notes: r.notes ?? '',
                });
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Adjust
            </Button>
          ) : null}
          {r.status === 'DRAFT' && canApprove ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-emerald-700 hover:bg-emerald-50"
              disabled={actionMutation.isPending}
              onClick={() => actionMutation.mutate({ id: r.id, action: 'approve' })}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              Approve
            </Button>
          ) : null}
          {r.status === 'APPROVED' && canApprove ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-indigo-700 hover:bg-indigo-50"
              disabled={actionMutation.isPending}
              onClick={() => actionMutation.mutate({ id: r.id, action: 'mark-paid' })}
            >
              <Banknote className="h-3.5 w-3.5" />
              Mark Paid
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    search || statusFilter || departmentFilter || period !== currentMonthIso()
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Management"
        description="Run monthly payroll calculations, adjust components, approve disbursements, and view payslips."
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canCreate ? (
              <Button
                type="button"
                disabled={generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
              >
                <Play className="h-4 w-4" />
                {generateMutation.isPending ? 'Generating...' : `Generate ${period}`}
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
          setPeriod(currentMonthIso());
          setSearch('');
          setStatusFilter('');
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
          placeholder="Search employee name or ID..."
        />
        <MonthYearPicker
          ariaLabel="Payroll period"
          value={period}
          onChange={(val) => {
            if (val) {
              setPeriod(val);
              setPage(1);
            }
          }}
          allowClear={false}
          className="min-w-[175px]"
        />
        <SearchableSelect
          ariaLabel="Filter by payroll status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[155px]"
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
      </FilterPanel>

      {payrollQuery.isLoading ? (
        <LoadingState variant="table" label="Loading payroll records..." />
      ) : payrollQuery.isError ? (
        <ErrorState onRetry={() => void payrollQuery.refetch()} />
      ) : !payrollQuery.data?.data.length ? (
        <EmptyState
          title={`No payroll records for ${period}`}
          description={
            canCreate
              ? 'Click "Generate" above to create draft payroll entries for active employees.'
              : 'No payslips available for this period.'
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={payrollQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {payrollQuery.data.meta ? (
            <Pagination
              meta={payrollQuery.data.meta}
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

      {/* Adjust Draft Modal */}
      <Dialog open={Boolean(adjustTarget)} onOpenChange={(open) => !open && setAdjustTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Payroll Components</DialogTitle>
            <DialogDescription>
              {adjustTarget
                ? `${adjustTarget.employee_name} (${adjustTarget.employee_number}) · ${adjustTarget.period}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={adjustForm.handleSubmit(onAdjustSubmit)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Allowances (IDR)"
                htmlFor="pay-allow"
                error={adjustForm.formState.errors.allowances?.message}
              >
                <Input id="pay-allow" type="number" {...adjustForm.register('allowances')} />
              </FormField>
              <FormField
                label="Overtime Pay (IDR)"
                htmlFor="pay-ot"
                error={adjustForm.formState.errors.overtime_pay?.message}
              >
                <Input id="pay-ot" type="number" {...adjustForm.register('overtime_pay')} />
              </FormField>
              <FormField
                label="Deductions (IDR)"
                htmlFor="pay-ded"
                error={adjustForm.formState.errors.deductions?.message}
              >
                <Input id="pay-ded" type="number" {...adjustForm.register('deductions')} />
              </FormField>
              <FormField
                label="Tax PPh21 (IDR)"
                htmlFor="pay-tax"
                error={adjustForm.formState.errors.tax_pph21?.message}
              >
                <Input id="pay-tax" type="number" {...adjustForm.register('tax_pph21')} />
              </FormField>
            </div>
            <FormField label="Notes" htmlFor="pay-notes">
              <Input id="pay-notes" {...adjustForm.register('notes')} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={adjustForm.formState.isSubmitting}>
                {adjustForm.formState.isSubmitting ? 'Saving...' : 'Save Adjustment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Payslip Preview Modal */}
      <Dialog open={Boolean(payslipTarget)} onOpenChange={(open) => !open && setPayslipTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Employee Payslip — {payslipTarget?.period}</DialogTitle>
            <DialogDescription>
              {payslipTarget
                ? `${payslipTarget.employee_name} (${payslipTarget.employee_number}) · ${payslipTarget.position_name}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {payslipTarget ? (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Department</p>
                  <p className="font-semibold text-slate-900">{payslipTarget.department_name}</p>
                </div>
                <StatusBadge status={payslipTarget.status} />
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200/80 p-4 text-xs">
                <p className="font-semibold uppercase tracking-wider text-slate-400">Earnings</p>
                <div className="flex justify-between">
                  <span className="text-slate-600">Base Salary</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatIdr(payslipTarget.base_salary)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Allowances</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatIdr(payslipTarget.allowances)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Overtime Pay</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatIdr(payslipTarget.overtime_pay)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200/80 p-4 text-xs">
                <p className="font-semibold uppercase tracking-wider text-slate-400">Deductions</p>
                <div className="flex justify-between">
                  <span className="text-slate-600">BPJS & Other Deductions</span>
                  <span className="font-mono font-medium text-rose-600 tabular-nums">
                    -{formatIdr(payslipTarget.deductions)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Income Tax (PPh21)</span>
                  <span className="font-mono font-medium text-rose-600 tabular-nums">
                    -{formatIdr(payslipTarget.tax_pph21)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-indigo-50/80 px-4 py-3.5">
                <span className="font-display text-sm font-bold text-indigo-950">
                  Net Take-Home Pay
                </span>
                <span className="font-display text-lg font-bold text-indigo-700 tabular-nums">
                  {formatIdr(payslipTarget.net_salary)}
                </span>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPayslipTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PayrollPage;
