import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  BranchItem,
  CareerMovementItem,
  CareerMovementStatus,
  CareerMovementType,
  DepartmentItem,
  EmployeeListItem,
  JobLevelItem,
  PositionItem,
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

const MOVEMENT_TYPE_OPTIONS = [
  { label: 'All Types', value: '' },
  { label: 'Promotion', value: 'PROMOTION' },
  { label: 'Transfer', value: 'TRANSFER' },
  { label: 'Job Level Change', value: 'JOB_LEVEL_CHANGE' },
  { label: 'Role Change', value: 'ROLE_CHANGE' },
  { label: 'Contract Renewal', value: 'CONTRACT_RENEWAL' },
  { label: 'Confirmation', value: 'CONFIRMATION' },
];

const MOVEMENT_FORM_TYPE_OPTIONS: Array<{ label: string; value: CareerMovementType }> = [
  { label: 'Promotion', value: 'PROMOTION' },
  { label: 'Transfer', value: 'TRANSFER' },
  { label: 'Job Level Change', value: 'JOB_LEVEL_CHANGE' },
  { label: 'Role Change', value: 'ROLE_CHANGE' },
  { label: 'Contract Renewal', value: 'CONTRACT_RENEWAL' },
  { label: 'Confirmation', value: 'CONFIRMATION' },
];

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Planned', value: 'PLANNED' },
  { label: 'Effective', value: 'EFFECTIVE' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const MOVEMENT_TYPE_LABELS: Record<CareerMovementType, string> = {
  PROMOTION: 'Promotion',
  TRANSFER: 'Transfer',
  JOB_LEVEL_CHANGE: 'Job Level Change',
  ROLE_CHANGE: 'Role Change',
  CONTRACT_RENEWAL: 'Contract Renewal',
  CONFIRMATION: 'Confirmation',
};

const MOVEMENT_TYPE_TONES: Record<CareerMovementType, string> = {
  PROMOTION: 'bg-amber-50 text-amber-800 border-amber-200',
  TRANSFER: 'bg-blue-50 text-blue-700 border-blue-200',
  JOB_LEVEL_CHANGE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ROLE_CHANGE: 'bg-violet-50 text-violet-700 border-violet-200',
  CONTRACT_RENEWAL: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  CONFIRMATION: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const createCareerSchema = z.object({
  employee_id: z.string().min(1, 'Employee is required'),
  movement_type: z.string().min(1, 'Movement type is required'),
  effective_date: z.string().min(1, 'Effective date is required'),
  status: z.string().min(1, 'Initial status is required'),
  new_department_id: z.string().min(1, 'Department is required'),
  new_position_id: z.string().min(1, 'Position is required'),
  new_job_level_id: z.string().min(1, 'Job level is required'),
  new_branch_id: z.string().optional(),
  reason: z.string().optional(),
  notes: z.string().optional(),
});

type CreateCareerFormValues = z.infer<typeof createCareerSchema>;

export default function CareerPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const careerScope = permissionScope('career.read');
  const canCreate = hasPermission('career.create');
  const canUpdate = hasPermission('career.update');

  const [search, setSearch] = useState('');
  const [movementType, setMovementType] = useState('');
  const [status, setStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [monthYear, setMonthYear] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('effective_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedMovement, setSelectedMovement] = useState<CareerMovementItem | null>(null);

  const listQuery = useQuery({
    queryKey: [
      'career',
      'list',
      { search, movementType, status, departmentId, monthYear, page, pageSize, sortBy, sortDir },
    ],
    queryFn: async () => {
      const qs = buildQueryString({
        search,
        movement_type: movementType,
        status,
        department_id: departmentId,
        month_year: monthYear,
        page,
        per_page: pageSize,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      return apiRequest<CareerMovementItem[]>(`/career${qs}`);
    },
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'options'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
    enabled: careerScope !== 'OWN',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'career-options'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
    enabled: canCreate && createOpen,
  });

  const positionsQuery = useQuery({
    queryKey: ['positions', 'career-options'],
    queryFn: async () => (await apiRequest<PositionItem[]>('/positions?per_page=100')).data,
    enabled: canCreate && createOpen,
  });

  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'career-options'],
    queryFn: async () => (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100')).data,
    enabled: canCreate && createOpen,
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'career-options'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
    enabled: canCreate && createOpen,
  });

  const form = useForm<CreateCareerFormValues>({
    resolver: zodResolver(createCareerSchema),
    defaultValues: {
      employee_id: '',
      movement_type: '',
      effective_date: new Date().toISOString().slice(0, 10),
      status: '',
      new_department_id: '',
      new_position_id: '',
      new_job_level_id: '',
      new_branch_id: '',
      reason: '',
      notes: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: CreateCareerFormValues) =>
      apiRequest<CareerMovementItem>('/career', {
        method: 'POST',
        body: values,
      }),
    onSuccess: () => {
      notifySuccess('Career movement recorded', 'Career progression entry has been saved.');
      setCreateOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['career'] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError('Failed to create movement', err instanceof ApiError ? err.message : 'Unexpected error');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, nextStatus }: { id: string; nextStatus: CareerMovementStatus }) =>
      apiRequest<CareerMovementItem>(`/career/${id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      }),
    onSuccess: (_, vars) => {
      notifySuccess(
        vars.nextStatus === 'EFFECTIVE' ? 'Movement marked effective' : 'Movement cancelled'
      );
      void queryClient.invalidateQueries({ queryKey: ['career'] });
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError('Failed to update status', err instanceof ApiError ? err.message : 'Unexpected error');
    },
  });

  const handleEmployeeSelect = (empId: string) => {
    form.setValue('employee_id', empId, { shouldValidate: true });
    const emp = (employeesQuery.data ?? []).find((e) => e.id === empId);
    if (emp) {
      form.setValue('new_department_id', emp.department_id, { shouldValidate: true });
      form.setValue('new_position_id', emp.position_id, { shouldValidate: true });
      form.setValue('new_job_level_id', emp.job_level_id, { shouldValidate: true });
      form.setValue('new_branch_id', emp.branch_id ?? '');
    }
  };

  const handleExport = async () => {
    const qs = buildQueryString({
      movement_type: movementType,
      status,
      department_id: departmentId,
      month_year: monthYear,
    });
    await apiDownload(`/career/export${qs}`, 'career-movements.csv');
  };

  const toggleSort = (key: string) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const departmentOptions = (departmentsQuery.data ?? []).map((d) => ({
    label: d.department_name,
    value: d.id,
  }));

  const employeeOptions = (employeesQuery.data ?? []).map((e) => ({
    label: `${e.full_name} (${e.employee_number})`,
    value: e.id,
  }));

  const positionOptions = (positionsQuery.data ?? []).map((p) => ({
    label: p.position_name,
    value: p.id,
  }));

  const jobLevelOptions = (jobLevelsQuery.data ?? []).map((l) => ({
    label: `${l.level_code} · ${l.level_name}`,
    value: l.id,
  }));

  const branchOptions = (branchesQuery.data ?? []).map((b) => ({
    label: b.branch_name,
    value: b.id,
  }));

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  const columns: ColumnDef<CareerMovementItem>[] = [
    {
      key: 'employee_name',
      header: 'Employee',
      sortKey: 'employee_name',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar name={row.employee_name} size="sm" />
          <div className="min-w-0">
            <Link
              to={`/employees/${row.employee_id}`}
              className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
            >
              {row.employee_name}
            </Link>
            <div className="text-xs text-slate-400 tabular-nums">
              {row.employee_number} · {row.movement_code}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'movement_type',
      header: 'Movement Type',
      sortKey: 'movement_type',
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${MOVEMENT_TYPE_TONES[row.movement_type]}`}
        >
          {MOVEMENT_TYPE_LABELS[row.movement_type]}
        </span>
      ),
    },
    {
      key: 'transition',
      header: 'Progression',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-800">
            <span>{row.previous_position_name}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="text-indigo-700">{row.new_position_name}</span>
          </div>
          <div className="text-slate-500">
            {row.previous_job_level_name} → {row.new_job_level_name} · {row.new_department_name}
          </div>
        </div>
      ),
    },
    {
      key: 'effective_date',
      header: 'Effective Date',
      sortKey: 'effective_date',
      render: (row) => (
        <span className="text-sm text-slate-700 tabular-nums">
          {formatDateDMY(row.effective_date)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedMovement(row)}
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          {canUpdate && row.status === 'PLANNED' ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                disabled={updateStatusMutation.isPending}
                onClick={() =>
                  updateStatusMutation.mutate({ id: row.id, nextStatus: 'EFFECTIVE' })
                }
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Apply
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                disabled={updateStatusMutation.isPending}
                onClick={() =>
                  updateStatusMutation.mutate({ id: row.id, nextStatus: 'CANCELLED' })
                }
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Career"
        description="Track employee promotions, department transfers, job level progressions, and confirmations."
        actions={
          <>
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canCreate ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Movement
              </Button>
            ) : null}
          </>
        }
      />

      <FilterPanel
        onReset={() => {
          setSearch('');
          setMovementType('');
          setStatus('');
          setDepartmentId('');
          setMonthYear('');
          setPage(1);
        }}
        hasActiveFilters={Boolean(search || movementType || status || departmentId || monthYear)}
      >
        <div className="min-w-[220px] flex-1">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search employee, code, or position..."
          />
        </div>
        <div className="w-full sm:w-48">
          <SearchableSelect
            value={movementType}
            onChange={(val) => {
              setMovementType(val);
              setPage(1);
            }}
            options={MOVEMENT_TYPE_OPTIONS.filter((o) => o.value !== '')}
            placeholder="All Types"
            allowClear
          />
        </div>
        <div className="w-full sm:w-44">
          <SearchableSelect
            value={status}
            onChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            options={STATUS_OPTIONS.filter((o) => o.value !== '')}
            placeholder="All Statuses"
            allowClear
          />
        </div>
        {careerScope !== 'OWN' ? (
          <div className="w-full sm:w-48">
            <SearchableSelect
              value={departmentId}
              onChange={(val) => {
                setDepartmentId(val);
                setPage(1);
              }}
              options={departmentOptions}
              placeholder="All Departments"
              allowClear
            />
          </div>
        ) : null}
        <div className="w-full sm:w-48">
          <MonthYearPicker
            value={monthYear}
            onChange={(val) => {
              setMonthYear(val);
              setPage(1);
            }}
          />
        </div>
      </FilterPanel>

      {listQuery.isLoading ? (
        <LoadingState label="Loading career movements..." />
      ) : listQuery.isError ? (
        <ErrorState
          title="Failed to load career movements"
          onRetry={() => void listQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No career movements found"
          description="Try adjusting your search or filter criteria."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={rows}
            rowKey={(row) => row.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={toggleSort}
          />
          {meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              perPage={pageSize}
              onPerPageChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}

      {/* Create Career Movement Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Career Movement</DialogTitle>
            <DialogDescription>
              Log a promotion, transfer, job level change, or confirmation for an employee.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            className="space-y-4"
          >
            <FormField label="Employee" required error={form.formState.errors.employee_id?.message}>
              <SearchableSelect
                value={form.watch('employee_id')}
                onChange={handleEmployeeSelect}
                options={employeeOptions}
                placeholder="Select employee..."
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Movement Type"
                required
                error={form.formState.errors.movement_type?.message}
              >
                <SearchableSelect
                  value={form.watch('movement_type')}
                  onChange={(val) =>
                    form.setValue('movement_type', val as CareerMovementType, {
                      shouldValidate: true,
                    })
                  }
                  options={MOVEMENT_FORM_TYPE_OPTIONS}
                  placeholder="Select movement type"
                />
              </FormField>

              <FormField
                label="Effective Date"
                required
                error={form.formState.errors.effective_date?.message}
              >
                <Input type="date" {...form.register('effective_date')} />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="New Department"
                required
                error={form.formState.errors.new_department_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_department_id')}
                  onChange={(val) =>
                    form.setValue('new_department_id', val, { shouldValidate: true })
                  }
                  options={(departmentsQuery.data ?? []).map((d) => ({
                    label: d.department_name,
                    value: d.id,
                  }))}
                  placeholder="Select department"
                />
              </FormField>

              <FormField
                label="New Position"
                required
                error={form.formState.errors.new_position_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_position_id')}
                  onChange={(val) =>
                    form.setValue('new_position_id', val, { shouldValidate: true })
                  }
                  options={positionOptions}
                  placeholder="Select position"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="New Job Level"
                required
                error={form.formState.errors.new_job_level_id?.message}
              >
                <SearchableSelect
                  value={form.watch('new_job_level_id')}
                  onChange={(val) =>
                    form.setValue('new_job_level_id', val, { shouldValidate: true })
                  }
                  options={jobLevelOptions}
                  placeholder="Select job level"
                />
              </FormField>

              <FormField label="New Branch">
                <SearchableSelect
                  value={form.watch('new_branch_id') ?? ''}
                  onChange={(val) => form.setValue('new_branch_id', val)}
                  options={branchOptions}
                  placeholder="Select branch"
                />
              </FormField>
            </div>

            <FormField
              label="Initial Status"
              required
              error={form.formState.errors.status?.message}
            >
              <SearchableSelect
                value={form.watch('status')}
                onChange={(val) =>
                  form.setValue('status', val, {
                    shouldValidate: true,
                  })
                }
                placeholder="Select initial status"
                options={[
                  { label: 'Planned (Schedule for Effective Date)', value: 'PLANNED' },
                  { label: 'Effective Immediately (Update Employee Profile)', value: 'EFFECTIVE' },
                ]}
              />
            </FormField>

            <FormField label="Reason">
              <Input
                placeholder="e.g. Annual performance review promotion"
                {...form.register('reason')}
              />
            </FormField>

            <FormField label="Notes">
              <Input placeholder="Optional internal notes" {...form.register('notes')} />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Saving...' : 'Save Movement'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog open={Boolean(selectedMovement)} onOpenChange={() => setSelectedMovement(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Career Movement Details</DialogTitle>
            <DialogDescription>
              {selectedMovement?.movement_code} · Effective{' '}
              {selectedMovement ? formatDateDMY(selectedMovement.effective_date) : ''}
            </DialogDescription>
          </DialogHeader>

          {selectedMovement ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {selectedMovement.employee_name}
                  </div>
                  <div className="text-xs text-slate-500">{selectedMovement.employee_number}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${MOVEMENT_TYPE_TONES[selectedMovement.movement_type]}`}
                  >
                    {MOVEMENT_TYPE_LABELS[selectedMovement.movement_type]}
                  </span>
                  <StatusBadge status={selectedMovement.status} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Previous Assignment
                  </p>
                  <dl className="space-y-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Department</dt>
                      <dd className="font-medium text-slate-800">
                        {selectedMovement.previous_department_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Position</dt>
                      <dd className="font-medium text-slate-800">
                        {selectedMovement.previous_position_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Job Level</dt>
                      <dd className="font-medium text-slate-800">
                        {selectedMovement.previous_job_level_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Branch</dt>
                      <dd className="font-medium text-slate-800">
                        {selectedMovement.previous_branch_name ?? '-'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    New Assignment
                  </p>
                  <dl className="space-y-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Department</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedMovement.new_department_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Position</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedMovement.new_position_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Job Level</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedMovement.new_job_level_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Branch</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedMovement.new_branch_name ?? '-'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {(selectedMovement.reason || selectedMovement.notes || selectedMovement.approved_by_name) ? (
                <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-xs">
                  {selectedMovement.reason ? (
                    <div>
                      <span className="font-semibold text-slate-700">Reason: </span>
                      <span className="text-slate-600">{selectedMovement.reason}</span>
                    </div>
                  ) : null}
                  {selectedMovement.notes ? (
                    <div>
                      <span className="font-semibold text-slate-700">Notes: </span>
                      <span className="text-slate-600">{selectedMovement.notes}</span>
                    </div>
                  ) : null}
                  {selectedMovement.approved_by_name ? (
                    <div>
                      <span className="font-semibold text-slate-700">Approved By: </span>
                      <span className="text-slate-600">{selectedMovement.approved_by_name}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedMovement(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
