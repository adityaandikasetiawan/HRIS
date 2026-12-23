import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Download, Edit2, Eye, History, Plus, Power, Upload } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { BranchItem, DepartmentItem, EmployeeListItem } from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function EmployeeListPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const canCreate = hasPermission('employee.create');
  const canUpdate = hasPermission('employee.update');
  const canExport = hasPermission('employee.export');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [branchId, setBranchId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [statusTarget, setStatusTarget] = useState<EmployeeListItem | null>(null);

  const filterParams = {
    search,
    branch_id: branchId || undefined,
    department_id: departmentId || undefined,
    employment_status: employmentStatus || undefined,
    employment_type: employmentType || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<EmployeeListItem[]>(`/employees${queryString}`),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'emp-filter'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'emp-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      apiRequest(`/employees/${id}/status`, { method: 'PATCH', body: { is_active } }),
    onSuccess: () => {
      notifySuccess('Employee status updated');
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      notifyError('Failed to update status', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      const exportQs = buildQueryString(filterParams);
      await apiDownload(`/employees/export${exportQs}`, 'employees.csv');
      const activeFilterCount = Object.values(filterParams).filter(Boolean).length;
      notifySuccess(
        'Employee export downloaded',
        activeFilterCount > 0
          ? `Recorded in audit log with ${activeFilterCount} active filter(s) (BL-01-05).`
          : 'Recorded in audit log with no filters applied (BL-01-05).'
      );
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

  const columns: ColumnDef<EmployeeListItem>[] = [
    {
      key: 'employee_number',
      header: 'ID',
      sortKey: 'employee_number',
      render: (e) => (
        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
          {e.employee_number}
        </span>
      ),
    },
    {
      key: 'full_name',
      header: 'Employee',
      sortKey: 'full_name',
      render: (e) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={e.full_name} size="sm" />
          <div className="min-w-0">
            <Link
              to={`/employees/${e.id}`}
              className="block truncate font-semibold text-slate-900 transition-colors hover:text-indigo-600"
            >
              {e.full_name}
            </Link>
            <p className="truncate text-xs text-slate-500">
              {e.company_email ?? e.phone_number ?? '-'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'org',
      header: 'Position & Unit',
      sortKey: 'department_name',
      render: (e) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{e.position_name}</p>
          <p className="text-slate-500">
            {e.department_name} · {e.branch_name}
          </p>
        </div>
      ),
    },
    {
      key: 'join_date',
      header: 'Join Date',
      sortKey: 'join_date',
      render: (e) => (
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {formatDateDMY(e.join_date)}
        </span>
      ),
    },
    {
      key: 'employment_status',
      header: 'Status',
      sortKey: 'employment_status',
      render: (e) => <StatusBadge status={e.employment_status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (e) => (
        <div className="flex justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
            asChild
          >
            <Link
              to={`/employees/${e.id}`}
              aria-label={`View ${e.full_name}`}
              title="View profile"
            >
              <Eye className="h-4 w-4" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
            asChild
          >
            <Link
              to={`/employees/${e.id}/history`}
              aria-label={`History for ${e.full_name}`}
              title="Employment history"
            >
              <History className="h-4 w-4" />
            </Link>
          </Button>
          {canUpdate ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                asChild
              >
                <Link
                  to={`/employees/${e.id}/edit`}
                  aria-label={`Edit ${e.full_name}`}
                  title="Edit employee"
                >
                  <Edit2 className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={
                  e.is_active
                    ? 'h-8 w-8 text-slate-400 hover:bg-amber-50 hover:text-amber-700'
                    : 'h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700'
                }
                onClick={() => setStatusTarget(e)}
                aria-label={e.is_active ? `Deactivate ${e.full_name}` : `Activate ${e.full_name}`}
                title={e.is_active ? 'Deactivate employee' : 'Activate employee'}
              >
                <Power className="h-4 w-4" />
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    search || branchId || departmentId || employmentStatus || employmentType
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees"
        description="Directory, onboarding, organizational assignments, and employment lifecycle."
        actions={
          <>
            <Button type="button" variant="outline" asChild>
              <Link to="/employees/change-requests">
                <ClipboardCheck className="h-4 w-4" />
                Change Approvals
              </Link>
            </Button>
            {canExport ? (
              <Button type="button" variant="outline" onClick={handleExport}>
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            ) : null}
            {canCreate ? (
              <>
                <Button type="button" variant="outline" asChild>
                  <Link to="/employees/import">
                    <Upload className="h-4 w-4" />
                    Import CSV
                  </Link>
                </Button>
                <Button type="button" onClick={() => navigate('/employees/new')}>
                  <Plus className="h-4 w-4" />
                  Add Employee
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <FilterPanel
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setBranchId('');
          setDepartmentId('');
          setEmploymentStatus('');
          setEmploymentType('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search employee #, name, email..."
        />
        <SearchableSelect
          ariaLabel="Filter by branch"
          value={branchId}
          onChange={(val) => {
            setBranchId(val);
            setPage(1);
          }}
          placeholder="All Branches"
          searchPlaceholder="Search branch..."
          allowClear
          className="min-w-[180px]"
          options={(branchesQuery.data ?? []).map((b) => ({
            value: b.id,
            label: b.branch_name,
            description: b.branch_code,
          }))}
        />
        <SearchableSelect
          ariaLabel="Filter by department"
          value={departmentId}
          onChange={(val) => {
            setDepartmentId(val);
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
        <SearchableSelect
          ariaLabel="Filter by employment type"
          value={employmentType}
          onChange={(val) => {
            setEmploymentType(val);
            setPage(1);
          }}
          placeholder="All Types"
          searchPlaceholder="Search type..."
          allowClear
          className="min-w-[160px]"
          options={[
            { value: 'PERMANENT', label: 'Permanent' },
            { value: 'CONTRACT', label: 'Contract' },
            { value: 'PROBATION', label: 'Probation' },
            { value: 'INTERNSHIP', label: 'Internship' },
            { value: 'PART_TIME', label: 'Part Time' },
          ]}
        />
        <SearchableSelect
          ariaLabel="Filter by employment status"
          value={employmentStatus}
          onChange={(val) => {
            setEmploymentStatus(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'PROBATION', label: 'Probation' },
            { value: 'ON_LEAVE', label: 'On Leave' },
            { value: 'RESIGNED', label: 'Resigned' },
            { value: 'TERMINATED', label: 'Terminated' },
            { value: 'INACTIVE', label: 'Inactive' },
          ]}
        />
      </FilterPanel>

      {employeesQuery.isLoading ? (
        <LoadingState variant="table" label="Loading employees..." />
      ) : employeesQuery.isError ? (
        <ErrorState onRetry={() => void employeesQuery.refetch()} />
      ) : !employeesQuery.data?.data.length ? (
        <EmptyState
          title="No employees found"
          action={
            canCreate ? (
              <Button type="button" onClick={() => navigate('/employees/new')}>
                <Plus className="h-4 w-4" />
                Add First Employee
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={employeesQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {employeesQuery.data.meta ? (
            <Pagination
              meta={employeesQuery.data.meta}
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

      <ConfirmationDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={statusTarget?.is_active ? 'Deactivate Employee' : 'Activate Employee'}
        description={
          statusTarget
            ? `${statusTarget.is_active ? 'Deactivate' : 'Activate'} ${statusTarget.full_name} (${statusTarget.employee_number})? This change will be recorded in employee history.`
            : ''
        }
        confirmLabel={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'destructive' : 'default'}
        isPending={statusMutation.isPending}
        onConfirm={() =>
          statusTarget &&
          statusMutation.mutate({ id: statusTarget.id, is_active: !statusTarget.is_active })
        }
      />
    </div>
  );
}

export default EmployeeListPage;
