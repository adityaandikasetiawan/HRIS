import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, UserCheck } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import type {
  BranchItem,
  DepartmentItem,
  DivisionItem,
  EmployeeListItem,
  JobLevelItem,
  PaginationMeta,
  PositionItem,
} from '@/types/api';
import {
  ActionMenu,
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
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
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

const placementSchema = z.object({
  branch_id: z.string().min(1, 'Branch is required'),
  department_id: z.string().min(1, 'Department is required'),
  division_id: z.string().optional(),
  position_id: z.string().min(1, 'Position is required'),
  job_level_id: z.string().min(1, 'Job level is required'),
  direct_manager_id: z.string().optional(),
  effective_date: z.string().optional(),
  reason: z.string().max(250).optional(),
});

type PlacementFormValues = z.infer<typeof placementSchema>;

function PlacementForm({
  employee,
  branches,
  departments,
  divisions,
  positions,
  jobLevels,
  managers,
  onSuccess,
  onCancel,
}: {
  employee: EmployeeListItem;
  branches: BranchItem[];
  departments: DepartmentItem[];
  divisions: DivisionItem[];
  positions: PositionItem[];
  jobLevels: JobLevelItem[];
  managers: EmployeeListItem[];
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { notifySuccess, notifyError } = useToast();

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PlacementFormValues>({
    resolver: zodResolver(placementSchema),
    defaultValues: {
      branch_id: employee.branch_id ?? '',
      department_id: employee.department_id ?? '',
      division_id: employee.division_id ?? '',
      position_id: employee.position_id ?? '',
      job_level_id: employee.job_level_id ?? '',
      direct_manager_id: employee.direct_manager_id ?? '',
      effective_date: new Date().toISOString().slice(0, 10),
      reason: '',
    },
  });

  const selectedDeptId = watch('department_id');
  const availableDivisions = useMemo(
    () => divisions.filter((d) => d.department_id === selectedDeptId && d.is_active),
    [divisions, selectedDeptId]
  );

  const managerOptions = useMemo(
    () =>
      managers
        .filter((m) => m.id !== employee.id)
        .map((m) => ({
          value: m.id,
          label: m.full_name,
          description: `${m.employee_number} · ${m.position_name}`,
        })),
    [managers, employee.id]
  );

  const onSubmit = async (values: PlacementFormValues) => {
    try {
      // TODO: integrasi setelah HRS-76 & HRS-77 selesai — endpoint PATCH /employees/:id/placement saat ini fallback ke mock-api.ts
      await apiRequest(`/employees/${employee.id}/placement`, {
        method: 'PATCH',
        body: {
          branch_id: values.branch_id,
          department_id: values.department_id,
          division_id: values.division_id || null,
          position_id: values.position_id,
          job_level_id: values.job_level_id,
          direct_manager_id: values.direct_manager_id || null,
          effective_date: values.effective_date || null,
          reason: values.reason?.trim() || null,
        },
      });
      notifySuccess(`Placement updated for ${employee.full_name}`);
      onSuccess();
    } catch (err) {
      notifyError('Placement update failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Branch"
          htmlFor="placement_branch_id"
          error={errors.branch_id?.message}
          required
        >
          <SearchableSelect
            id="placement_branch_id"
            value={watch('branch_id')}
            onChange={(val) => setValue('branch_id', val, { shouldValidate: true })}
            placeholder="Select branch..."
            searchPlaceholder="Search branch..."
            options={branches
              .filter((b) => b.is_active || b.id === employee.branch_id)
              .map((b) => ({
                value: b.id,
                label: b.branch_name,
                description: b.branch_code,
              }))}
          />
        </FormField>

        <FormField
          label="Department"
          htmlFor="placement_department_id"
          error={errors.department_id?.message}
          required
        >
          <SearchableSelect
            id="placement_department_id"
            value={selectedDeptId}
            onChange={(val) => {
              setValue('department_id', val, { shouldValidate: true });
              setValue('division_id', '');
            }}
            placeholder="Select department..."
            searchPlaceholder="Search department..."
            options={departments
              .filter((d) => d.is_active || d.id === employee.department_id)
              .map((d) => ({
                value: d.id,
                label: d.department_name,
                description: d.department_code,
              }))}
          />
        </FormField>
      </div>

      <FormField label="Division" htmlFor="placement_division_id">
        <SearchableSelect
          id="placement_division_id"
          value={watch('division_id') ?? ''}
          onChange={(val) => setValue('division_id', val)}
          placeholder="Unassigned"
          searchPlaceholder="Search division..."
          allowClear
          options={availableDivisions.map((dv) => ({
            value: dv.id,
            label: dv.division_name,
            description: dv.division_code,
          }))}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Position"
          htmlFor="placement_position_id"
          error={errors.position_id?.message}
          required
        >
          <SearchableSelect
            id="placement_position_id"
            value={watch('position_id')}
            onChange={(val) => {
              setValue('position_id', val, { shouldValidate: true });
              const matched = positions.find((pos) => pos.id === val);
              if (matched?.job_level_id) {
                setValue('job_level_id', matched.job_level_id, { shouldValidate: true });
              }
            }}
            placeholder="Select position..."
            searchPlaceholder="Search position..."
            options={positions
              .filter((p) => p.is_active || p.id === employee.position_id)
              .map((p) => ({
                value: p.id,
                label: p.position_name,
                description: p.level_name,
              }))}
          />
        </FormField>

        <FormField
          label="Job Level"
          htmlFor="placement_job_level_id"
          error={errors.job_level_id?.message}
          required
        >
          <SearchableSelect
            id="placement_job_level_id"
            value={watch('job_level_id')}
            onChange={(val) => setValue('job_level_id', val, { shouldValidate: true })}
            placeholder="Select job level..."
            searchPlaceholder="Search job level..."
            options={jobLevels
              .filter((jl) => jl.is_active || jl.id === employee.job_level_id)
              .map((jl) => ({
                value: jl.id,
                label: jl.level_name,
                description: jl.level_code,
              }))}
          />
        </FormField>
      </div>

      <FormField label="Direct Manager" htmlFor="placement_direct_manager_id">
        <SearchableSelect
          id="placement_direct_manager_id"
          value={watch('direct_manager_id') ?? ''}
          onChange={(val) => setValue('direct_manager_id', val)}
          placeholder="No direct manager"
          searchPlaceholder="Search manager..."
          allowClear
          options={managerOptions}
        />
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Effective Date" htmlFor="placement_effective_date">
          <Input id="placement_effective_date" type="date" {...register('effective_date')} />
        </FormField>
        <FormField label="Reason" htmlFor="placement_reason" error={errors.reason?.message}>
          <Input
            id="placement_reason"
            placeholder="e.g. Reorganization / Promotion"
            {...register('reason')}
          />
        </FormField>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Placement'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function OrgPlacementPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canUpdatePlacement =
    hasPermission('organization.update') || hasPermission('employee.update');
  const canUpdateDepartmentHead = hasPermission('organization.update');

  const [activeTab, setActiveTab] = useState<
    'placements' | 'branch-heads' | 'department-heads' | 'division-heads'
  >('placements');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [managerFilter, setManagerFilter] = useState('');

  const [editingEmployee, setEditingEmployee] = useState<EmployeeListItem | null>(null);
  const [editingBranchHead, setEditingBranchHead] = useState<BranchItem | null>(null);
  const [editingDeptHead, setEditingDeptHead] = useState<DepartmentItem | null>(null);
  const [editingDivisionHead, setEditingDivisionHead] = useState<DivisionItem | null>(null);
  const [selectedHeadId, setSelectedHeadId] = useState('');

  const branchesQuery = useQuery({
    queryKey: ['branches', 'lookup-placement'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'lookup-placement'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
  });

  const divisionsQuery = useQuery({
    queryKey: ['divisions', 'lookup-placement'],
    queryFn: async () => (await apiRequest<DivisionItem[]>('/divisions?per_page=100')).data,
  });

  const positionsQuery = useQuery({
    queryKey: ['positions', 'lookup-placement'],
    queryFn: async () => (await apiRequest<PositionItem[]>('/positions?per_page=100')).data,
  });

  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'lookup-placement'],
    queryFn: async () => (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100')).data,
  });

  const employeesQueryString = buildQueryString({
    page,
    per_page: perPage,
    search,
    branch_id: branchFilter || undefined,
    department_id: departmentFilter || undefined,
    is_active: true,
  });

  // TODO: integrasi setelah HRS-77 selesai — endpoint /employees saat ini fallback ke mock-api.ts
  const employeesQuery = useQuery({
    queryKey: ['placements-employees', page, perPage, search, branchFilter, departmentFilter],
    queryFn: async () => apiRequest<EmployeeListItem[]>(`/employees${employeesQueryString}`),
  });

  const allManagersQuery = useQuery({
    queryKey: ['employees', 'lookup-active'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
  });

  const updateBranchHeadMutation = useMutation({
    mutationFn: async ({ branch, headId }: { branch: BranchItem; headId: string | null }) =>
      apiRequest(`/branches/${branch.id}`, {
        method: 'PUT',
        body: {
          branch_code: branch.branch_code,
          branch_name: branch.branch_name,
          address: branch.address ?? '',
          city: branch.city ?? '',
          province: branch.province ?? '',
          division_id: branch.division_id ?? null,
          head_of_branch_id: headId,
        },
      }),
    onSuccess: () => {
      notifySuccess('Branch head updated');
      setEditingBranchHead(null);
      void queryClient.invalidateQueries({ queryKey: ['branches'] });
      void queryClient.invalidateQueries({ queryKey: ['org-structure'] });
    },
    onError: (err) => {
      notifyError('Failed to update branch head', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateHeadMutation = useMutation({
    mutationFn: async ({ dept, headId }: { dept: DepartmentItem; headId: string | null }) =>
      apiRequest(`/departments/${dept.id}`, {
        method: 'PUT',
        body: {
          department_code: dept.department_code,
          department_name: dept.department_name,
          description: dept.description ?? '',
          head_of_department_id: headId,
        },
      }),
    onSuccess: () => {
      notifySuccess('Department head updated');
      setEditingDeptHead(null);
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['org-structure'] });
    },
    onError: (err) => {
      notifyError('Failed to update department head', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateDivisionHeadMutation = useMutation({
    mutationFn: async ({ div, headId }: { div: DivisionItem; headId: string | null }) =>
      apiRequest(`/divisions/${div.id}`, {
        method: 'PUT',
        body: {
          department_id: div.department_id,
          division_code: div.division_code,
          division_name: div.division_name,
          description: div.description ?? '',
          head_of_division_id: headId,
        },
      }),
    onSuccess: () => {
      notifySuccess('Division head updated');
      setEditingDivisionHead(null);
      void queryClient.invalidateQueries({ queryKey: ['divisions'] });
      void queryClient.invalidateQueries({ queryKey: ['org-structure'] });
    },
    onError: (err) => {
      notifyError('Failed to update division head', err instanceof ApiError ? err.message : undefined);
    },
  });

  const filteredEmployees = useMemo(() => {
    const items = employeesQuery.data?.data ?? [];
    if (managerFilter === 'unassigned') {
      return items.filter((e) => !e.direct_manager_id);
    }
    if (managerFilter === 'assigned') {
      return items.filter((e) => Boolean(e.direct_manager_id));
    }
    return items;
  }, [employeesQuery.data?.data, managerFilter]);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (branchesQuery.data ?? []).filter((b) => {
      if (!q) return true;
      return (
        b.branch_name.toLowerCase().includes(q) ||
        b.branch_code.toLowerCase().includes(q) ||
        (b.head_of_branch_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [branchesQuery.data, search]);

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (departmentsQuery.data ?? []).filter((d) => {
      if (!q) return true;
      return (
        d.department_name.toLowerCase().includes(q) ||
        d.department_code.toLowerCase().includes(q) ||
        (d.head_of_department_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [departmentsQuery.data, search]);

  const filteredDivisions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (divisionsQuery.data ?? []).filter((dv) => {
      if (!q) return true;
      return (
        dv.division_name.toLowerCase().includes(q) ||
        dv.division_code.toLowerCase().includes(q) ||
        dv.department_name.toLowerCase().includes(q) ||
        (dv.head_of_division_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [divisionsQuery.data, search]);

  const placementColumns: ColumnDef<EmployeeListItem>[] = [
    {
      key: 'employee',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar name={emp.full_name} size="xs" />
          <div>
            <p className="font-semibold text-slate-900">{emp.full_name}</p>
            <p className="font-mono text-xs text-slate-500">{emp.employee_number}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Branch / Unit',
      render: (emp) => (
        <div>
          <p className="text-sm font-medium text-slate-800">{emp.department_name}</p>
          <p className="text-xs text-muted-foreground">
            {emp.branch_name}
            {emp.division_name ? ` · ${emp.division_name}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'position',
      header: 'Position & Grade',
      render: (emp) => (
        <div>
          <p className="text-sm font-medium text-slate-800">{emp.position_name}</p>
          <Badge variant="info" className="mt-0.5">
            {emp.job_level_name}
          </Badge>
        </div>
      ),
    },
    {
      key: 'manager',
      header: 'Direct Manager',
      render: (emp) =>
        emp.direct_manager_name ? (
          <div className="flex items-center gap-2">
            <UserAvatar name={emp.direct_manager_name} size="xs" />
            <span className="text-xs font-medium text-slate-700">{emp.direct_manager_name}</span>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">No manager assigned</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (emp) =>
        canUpdatePlacement ? (
          <ActionMenu
            ariaLabel={`Actions for ${emp.full_name}`}
            items={[
              {
                label: 'Edit Placement',
                icon: <Edit2 className="h-3.5 w-3.5" />,
                onClick: () => setEditingEmployee(emp),
              },
            ]}
          />
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const branchHeadColumns: ColumnDef<BranchItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (b) => (
        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
          {b.branch_code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Branch',
      render: (b) => (
        <div>
          <p className="font-semibold text-slate-900">{b.branch_name}</p>
          {b.city ? (
            <p className="text-xs text-slate-500">{[b.city, b.province].filter(Boolean).join(', ')}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'head',
      header: 'Head of Branch',
      render: (b) =>
        b.head_of_branch_name ? (
          <div className="flex items-center gap-2">
            <UserAvatar name={b.head_of_branch_name} size="xs" />
            <span className="text-xs font-medium text-slate-800">{b.head_of_branch_name}</span>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => <StatusBadge status={b.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (b) =>
        canUpdateDepartmentHead ? (
          <ActionMenu
            ariaLabel={`Actions for ${b.branch_name}`}
            items={[
              {
                label: 'Assign Head',
                icon: <UserCheck className="h-3.5 w-3.5" />,
                onClick: () => {
                  setEditingBranchHead(b);
                  setSelectedHeadId(b.head_of_branch_id ?? '');
                },
              },
            ]}
          />
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const deptHeadColumns: ColumnDef<DepartmentItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (d) => (
        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
          {d.department_code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Department',
      render: (d) => (
        <div>
          <p className="font-semibold text-slate-900">{d.department_name}</p>
          {d.description ? <p className="text-xs text-slate-500">{d.description}</p> : null}
        </div>
      ),
    },
    {
      key: 'head',
      header: 'Head of Department',
      render: (d) =>
        d.head_of_department_name ? (
          <div className="flex items-center gap-2">
            <UserAvatar name={d.head_of_department_name} size="xs" />
            <span className="text-xs font-medium text-slate-700">{d.head_of_department_name}</span>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => <StatusBadge status={d.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (d) =>
        canUpdateDepartmentHead ? (
          <ActionMenu
            ariaLabel={`Actions for ${d.department_name}`}
            items={[
              {
                label: 'Assign Head',
                icon: <UserCheck className="h-3.5 w-3.5" />,
                onClick: () => {
                  setEditingDeptHead(d);
                  setSelectedHeadId(d.head_of_department_id ?? '');
                },
              },
            ]}
          />
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const divisionHeadColumns: ColumnDef<DivisionItem>[] = [
    {
      key: 'code',
      header: 'Code',
      render: (dv) => (
        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
          {dv.division_code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Division',
      render: (dv) => (
        <div>
          <p className="font-semibold text-slate-900">{dv.division_name}</p>
          <p className="text-xs text-slate-500">{dv.department_name}</p>
        </div>
      ),
    },
    {
      key: 'head',
      header: 'Head of Division',
      render: (dv) =>
        dv.head_of_division_name ? (
          <div className="flex items-center gap-2">
            <UserAvatar name={dv.head_of_division_name} size="xs" />
            <span className="text-xs font-medium text-slate-800">{dv.head_of_division_name}</span>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (dv) => <StatusBadge status={dv.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (dv) =>
        canUpdateDepartmentHead ? (
          <ActionMenu
            ariaLabel={`Actions for ${dv.division_name}`}
            items={[
              {
                label: 'Assign Head',
                icon: <UserCheck className="h-3.5 w-3.5" />,
                onClick: () => {
                  setEditingDivisionHead(dv);
                  setSelectedHeadId(dv.head_of_division_id ?? '');
                },
              },
            ]}
          />
        ) : (
          <span className="text-xs text-slate-400">Read-only</span>
        ),
    },
  ];

  const meta: PaginationMeta | null | undefined = employeesQuery.data?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Placements & Reporting"
        description="Manage employee unit placements, direct managers, and unit heads."
        actions={
          <SearchableSelect
            ariaLabel="Placement view mode"
            value={activeTab}
            onChange={(val) => {
              setActiveTab(
                val as 'placements' | 'branch-heads' | 'department-heads' | 'division-heads'
              );
              setPage(1);
            }}
            placeholder="Select view..."
            className="w-56"
            options={[
              { label: 'Employee Placements', value: 'placements' },
              { label: 'Branch Heads', value: 'branch-heads' },
              { label: 'Department Heads', value: 'department-heads' },
              { label: 'Division Heads', value: 'division-heads' },
            ]}
          />
        }
      />

      <FilterPanel
        hasActiveFilters={Boolean(search || branchFilter || departmentFilter || managerFilter)}
        onReset={() => {
          setSearch('');
          setBranchFilter('');
          setDepartmentFilter('');
          setManagerFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder={
            activeTab === 'placements'
              ? 'Search employee name or number...'
              : activeTab === 'branch-heads'
                ? 'Search branch or head...'
                : activeTab === 'division-heads'
                  ? 'Search division or head...'
                  : 'Search department or head...'
          }
        />
        {activeTab === 'placements' ? (
          <>
            <SearchableSelect
              ariaLabel="Filter by branch"
              value={branchFilter}
              onChange={(val) => {
                setBranchFilter(val);
                setPage(1);
              }}
              placeholder="All Branches"
              searchPlaceholder="Search branch..."
              allowClear
              className="min-w-[170px]"
              options={(branchesQuery.data ?? []).map((b) => ({
                value: b.id,
                label: b.branch_name,
                description: b.branch_code,
              }))}
            />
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
              className="min-w-[180px]"
              options={(departmentsQuery.data ?? []).map((d) => ({
                value: d.id,
                label: d.department_name,
                description: d.department_code,
              }))}
            />
            <SearchableSelect
              ariaLabel="Filter by manager status"
              value={managerFilter}
              onChange={setManagerFilter}
              placeholder="All Reporting Lines"
              searchPlaceholder="Filter manager..."
              allowClear
              className="min-w-[185px]"
              options={[
                { label: 'Has Direct Manager', value: 'assigned' },
                { label: 'No Direct Manager', value: 'unassigned' },
              ]}
            />
          </>
        ) : null}
      </FilterPanel>

      {activeTab === 'placements' ? (
        employeesQuery.isLoading ? (
          <LoadingState variant="table" label="Loading employee placements..." />
        ) : employeesQuery.isError ? (
          <ErrorState
            title="Unable to load placements"
            message="Failed to fetch employee placement records. Please retry."
            onRetry={() => void employeesQuery.refetch()}
          />
        ) : filteredEmployees.length === 0 ? (
          <EmptyState
            title="No employee placements found"
            description="Try adjusting your search or filter criteria."
          />
        ) : (
          <>
            <DataTable
              columns={placementColumns}
              data={filteredEmployees}
              rowKey={(row) => row.id}
            />
            {meta ? (
              <Pagination
                meta={meta}
                onPageChange={setPage}
                perPage={perPage}
                onPerPageChange={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            ) : null}
          </>
        )
      ) : activeTab === 'branch-heads' ? (
        branchesQuery.isLoading ? (
          <LoadingState variant="table" label="Loading branch heads..." />
        ) : branchesQuery.isError ? (
          <ErrorState
            title="Unable to load branches"
            message="Failed to fetch branch records. Please retry."
            onRetry={() => void branchesQuery.refetch()}
          />
        ) : filteredBranches.length === 0 ? (
          <EmptyState title="No branches found" />
        ) : (
          <DataTable
            columns={branchHeadColumns}
            data={filteredBranches}
            rowKey={(row) => row.id}
          />
        )
      ) : activeTab === 'division-heads' ? (
        divisionsQuery.isLoading ? (
          <LoadingState variant="table" label="Loading division heads..." />
        ) : divisionsQuery.isError ? (
          <ErrorState
            title="Unable to load divisions"
            message="Failed to fetch division records. Please retry."
            onRetry={() => void divisionsQuery.refetch()}
          />
        ) : filteredDivisions.length === 0 ? (
          <EmptyState title="No divisions found" />
        ) : (
          <DataTable
            columns={divisionHeadColumns}
            data={filteredDivisions}
            rowKey={(row) => row.id}
          />
        )
      ) : departmentsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading department heads..." />
      ) : departmentsQuery.isError ? (
        <ErrorState
          title="Unable to load departments"
          message="Failed to fetch department records. Please retry."
          onRetry={() => void departmentsQuery.refetch()}
        />
      ) : filteredDepartments.length === 0 ? (
        <EmptyState title="No departments found" />
      ) : (
        <DataTable
          columns={deptHeadColumns}
          data={filteredDepartments}
          rowKey={(row) => row.id}
        />
      )}

      {/* Edit Employee Placement Dialog */}
      <Dialog open={Boolean(editingEmployee)} onOpenChange={(open) => !open && setEditingEmployee(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Update Placement &amp; Direct Manager</DialogTitle>
            <DialogDescription>
              {editingEmployee
                ? `Assign organizational unit and reporting line for ${editingEmployee.full_name} (${editingEmployee.employee_number}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {editingEmployee ? (
            <PlacementForm
              employee={editingEmployee}
              branches={branchesQuery.data ?? []}
              departments={departmentsQuery.data ?? []}
              divisions={divisionsQuery.data ?? []}
              positions={positionsQuery.data ?? []}
              jobLevels={jobLevelsQuery.data ?? []}
              managers={allManagersQuery.data ?? []}
              onSuccess={() => {
                setEditingEmployee(null);
                void queryClient.invalidateQueries({ queryKey: ['placements-employees'] });
                void queryClient.invalidateQueries({ queryKey: ['employees'] });
                void queryClient.invalidateQueries({ queryKey: ['org-structure'] });
              }}
              onCancel={() => setEditingEmployee(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Assign Branch Head Dialog */}
      <Dialog open={Boolean(editingBranchHead)} onOpenChange={(open) => !open && setEditingBranchHead(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Head of Branch</DialogTitle>
            <DialogDescription>
              {editingBranchHead
                ? `Select the branch head for ${editingBranchHead.branch_name} (${editingBranchHead.branch_code}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Head of Branch" htmlFor="assign_branch_head_id">
              <SearchableSelect
                id="assign_branch_head_id"
                value={selectedHeadId}
                onChange={setSelectedHeadId}
                placeholder="Unassigned"
                searchPlaceholder="Search employee..."
                allowClear
                options={(allManagersQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: emp.employee_number,
                }))}
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingBranchHead(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={updateBranchHeadMutation.isPending || !editingBranchHead}
                onClick={() =>
                  editingBranchHead &&
                  updateBranchHeadMutation.mutate({
                    branch: editingBranchHead,
                    headId: selectedHeadId || null,
                  })
                }
              >
                {updateBranchHeadMutation.isPending ? 'Saving...' : 'Save Branch Head'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Department Head Dialog (LIVE NestJS PUT /api/v1/departments/:id) */}
      <Dialog open={Boolean(editingDeptHead)} onOpenChange={(open) => !open && setEditingDeptHead(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Head of Department</DialogTitle>
            <DialogDescription>
              {editingDeptHead
                ? `Select the department head for ${editingDeptHead.department_name} (${editingDeptHead.department_code}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Head of Department" htmlFor="assign_dept_head_id">
              <SearchableSelect
                id="assign_dept_head_id"
                value={selectedHeadId}
                onChange={setSelectedHeadId}
                placeholder="Unassigned"
                searchPlaceholder="Search employee..."
                allowClear
                options={(allManagersQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: emp.employee_number,
                }))}
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingDeptHead(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={updateHeadMutation.isPending || !editingDeptHead}
                onClick={() =>
                  editingDeptHead &&
                  updateHeadMutation.mutate({
                    dept: editingDeptHead,
                    headId: selectedHeadId || null,
                  })
                }
              >
                {updateHeadMutation.isPending ? 'Saving...' : 'Save Department Head'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Division Head Dialog */}
      <Dialog open={Boolean(editingDivisionHead)} onOpenChange={(open) => !open && setEditingDivisionHead(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Head of Division</DialogTitle>
            <DialogDescription>
              {editingDivisionHead
                ? `Select the division head for ${editingDivisionHead.division_name} (${editingDivisionHead.division_code}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Head of Division" htmlFor="assign_div_head_id">
              <SearchableSelect
                id="assign_div_head_id"
                value={selectedHeadId}
                onChange={setSelectedHeadId}
                placeholder="Unassigned"
                searchPlaceholder="Search employee..."
                allowClear
                options={(allManagersQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: emp.employee_number,
                }))}
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingDivisionHead(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={updateDivisionHeadMutation.isPending || !editingDivisionHead}
                onClick={() =>
                  editingDivisionHead &&
                  updateDivisionHeadMutation.mutate({
                    div: editingDivisionHead,
                    headId: selectedHeadId || null,
                  })
                }
              >
                {updateDivisionHeadMutation.isPending ? 'Saving...' : 'Save Division Head'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default OrgPlacementPage;
