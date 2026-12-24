import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  MapPin,
  Network,
  Users,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest } from '@/lib/api-client';
import type { BranchItem, DepartmentItem, DivisionItem, EmployeeListItem } from '@/types/api';
import {
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  SearchableSelect,
  SearchInput,
  StatusBadge,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type SelectedNode =
  | { kind: 'branch'; data: BranchItem }
  | { kind: 'department'; data: DepartmentItem }
  | { kind: 'division'; data: DivisionItem }
  | null;

export function OrgStructurePage() {
  const { hasPermission } = useAuth();
  const canUpdateOrg = hasPermission('organization.update');
  const canReadEmployees = hasPermission('employee.read');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [collapsedDeptIds, setCollapsedDeptIds] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<SelectedNode>(null);

  // TODO: integrasi setelah HRS-76 selesai — ganti agregasi client-side ini dengan GET /api/v1/organization/tree saat endpoint hierarki tersedia di backend
  const branchesQuery = useQuery({
    queryKey: ['org-structure', 'branches'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
  });

  const departmentsQuery = useQuery({
    queryKey: ['org-structure', 'departments'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
  });

  const divisionsQuery = useQuery({
    queryKey: ['org-structure', 'divisions'],
    queryFn: async () => (await apiRequest<DivisionItem[]>('/divisions?per_page=100')).data,
  });

  // TODO: integrasi setelah HRS-77 selesai — endpoint /employees saat ini fallback ke mock-api.ts
  const employeesQuery = useQuery({
    queryKey: ['org-structure', 'employees'],
    enabled: canReadEmployees,
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
  });

  const isLoading = branchesQuery.isLoading || departmentsQuery.isLoading || divisionsQuery.isLoading;
  const isError = branchesQuery.isError || departmentsQuery.isError || divisionsQuery.isError;

  const branches = branchesQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const divisions = divisionsQuery.data ?? [];
  const employees = employeesQuery.data ?? [];

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (statusFilter !== '' && b.is_active !== (statusFilter === 'true')) return false;
      if (!q) return true;
      return (
        b.branch_name.toLowerCase().includes(q) ||
        b.branch_code.toLowerCase().includes(q) ||
        (b.city ?? '').toLowerCase().includes(q)
      );
    });
  }, [branches, search, statusFilter]);

  const treeDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments
      .filter((dept) => {
        if (departmentFilter && dept.id !== departmentFilter) return false;
        const deptDivisions = divisions.filter((dv) => dv.department_id === dept.id);
        const statusMatchesDept =
          statusFilter === '' || dept.is_active === (statusFilter === 'true');
        const matchingDivisions = deptDivisions.filter((dv) => {
          const statusOk = statusFilter === '' || dv.is_active === (statusFilter === 'true');
          const searchOk =
            !q ||
            dv.division_name.toLowerCase().includes(q) ||
            dv.division_code.toLowerCase().includes(q) ||
            (dv.head_of_division_name ?? '').toLowerCase().includes(q);
          return statusOk && searchOk;
        });

        const searchMatchesDept =
          !q ||
          dept.department_name.toLowerCase().includes(q) ||
          dept.department_code.toLowerCase().includes(q) ||
          (dept.head_of_department_name ?? '').toLowerCase().includes(q);

        return (statusMatchesDept && searchMatchesDept) || matchingDivisions.length > 0;
      })
      .map((dept) => {
        const deptDivisions = divisions.filter((dv) => {
          if (dv.department_id !== dept.id) return false;
          if (statusFilter !== '' && dv.is_active !== (statusFilter === 'true')) return false;
          if (!q) return true;
          const deptMatched =
            dept.department_name.toLowerCase().includes(q) ||
            dept.department_code.toLowerCase().includes(q) ||
            (dept.head_of_department_name ?? '').toLowerCase().includes(q);
          return (
            deptMatched ||
            dv.division_name.toLowerCase().includes(q) ||
            dv.division_code.toLowerCase().includes(q) ||
            (dv.head_of_division_name ?? '').toLowerCase().includes(q)
          );
        });

        const deptMembers = employees.filter((e) => e.department_id === dept.id);
        return { department: dept, divisions: deptDivisions, members: deptMembers };
      });
  }, [departments, divisions, employees, search, statusFilter, departmentFilter]);

  const toggleDept = (deptId: string) => {
    setCollapsedDeptIds((prev) => {
      const next = new Set(prev);
      if (next.has(deptId)) next.delete(deptId);
      else next.add(deptId);
      return next;
    });
  };

  const expandAll = () => setCollapsedDeptIds(new Set());
  const collapseAll = () => setCollapsedDeptIds(new Set(departments.map((d) => d.id)));

  const retryAll = () => {
    void branchesQuery.refetch();
    void departmentsQuery.refetch();
    void divisionsQuery.refetch();
    if (canReadEmployees) void employeesQuery.refetch();
  };

  const hasActiveFilters = Boolean(search || statusFilter || departmentFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Organization Structure"
        description="Interactive hierarchy of branches, departments, divisions, and unit heads."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={expandAll}>
              Expand All
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={collapseAll}>
              Collapse All
            </Button>
            {canUpdateOrg ? (
              <Button type="button" size="sm" asChild>
                <Link to="/organization/placements">Manage Placements</Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4 pt-5 sm:p-5 sm:pt-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Branches</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {branches.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <MapPin className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4 pt-5 sm:p-5 sm:pt-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Departments</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {departments.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4 pt-5 sm:p-5 sm:pt-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Divisions</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {divisions.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <GitBranch className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4 pt-5 sm:p-5 sm:pt-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Active Employees</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {canReadEmployees ? employees.length : '-'}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <FilterPanel
        hasActiveFilters={hasActiveFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setDepartmentFilter('');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search branch, department, division, or head..."
        />
        <SearchableSelect
          ariaLabel="Filter by status"
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[155px]"
          options={[
            { label: 'Active', value: 'true' },
            { label: 'Inactive', value: 'false' },
          ]}
        />
        <SearchableSelect
          ariaLabel="Filter by department"
          value={departmentFilter}
          onChange={setDepartmentFilter}
          placeholder="All Departments"
          searchPlaceholder="Search department..."
          allowClear
          className="min-w-[190px]"
          options={departments.map((d) => ({
            value: d.id,
            label: d.department_name,
            description: d.department_code,
          }))}
        />
      </FilterPanel>

      {isLoading ? (
        <LoadingState variant="spinner" label="Loading organization structure..." />
      ) : isError ? (
        <ErrorState
          title="Unable to load organization structure"
          message="Failed to fetch organization units from the server. Please retry."
          onRetry={retryAll}
        />
      ) : treeDepartments.length === 0 && filteredBranches.length === 0 ? (
        <EmptyState
          title="No organization units found"
          description="Try adjusting your search or filter criteria, or create new departments and branches."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {/* Root Company & Branches */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                    <Network className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle>Company &amp; Branches</CardTitle>
                    <CardDescription>
                      Registered office locations ({filteredBranches.length})
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredBranches.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">No matching branches.</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {filteredBranches.map((branch) => {
                      const isSelected =
                        selectedNode?.kind === 'branch' && selectedNode.data.id === branch.id;
                      const branchHeadcount = employees.filter(
                        (e) => e.branch_id === branch.id
                      ).length;
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => setSelectedNode({ kind: 'branch', data: branch })}
                          className={`flex items-start justify-between rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                {branch.branch_code}
                              </span>
                              <StatusBadge status={branch.is_active} />
                            </div>
                            <p className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                              {branch.branch_name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {[branch.city, branch.province].filter(Boolean).join(', ') ||
                                'No city specified'}
                            </p>
                            <p className="mt-1 truncate text-xs text-muted-foreground">
                              Head:{' '}
                              <strong className="font-medium text-slate-700">
                                {branch.head_of_branch_name || 'Unassigned'}
                              </strong>
                            </p>
                          </div>
                          {canReadEmployees ? (
                            <Badge variant="secondary" className="ml-2 shrink-0">
                              {branchHeadcount} emp
                            </Badge>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Department -> Division Tree */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Departments &amp; Divisions Tree</CardTitle>
                <CardDescription>
                  Select any unit node to inspect details, head of unit, and assigned members.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {treeDepartments.length === 0 ? (
                  <EmptyState
                    title="No departments match your filter"
                    description="Clear filters to inspect the full organization tree."
                  />
                ) : (
                  treeDepartments.map(({ department, divisions: deptDivs, members }) => {
                    const isCollapsed = collapsedDeptIds.has(department.id);
                    const isDeptSelected =
                      selectedNode?.kind === 'department' &&
                      selectedNode.data.id === department.id;

                    return (
                      <div
                        key={department.id}
                        className="rounded-xl border border-slate-200 bg-white"
                      >
                        <div
                          className={`flex items-center justify-between gap-2 rounded-xl p-3 transition ${
                            isDeptSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <button
                              type="button"
                              aria-label={
                                isCollapsed
                                  ? `Expand ${department.department_name}`
                                  : `Collapse ${department.department_name}`
                              }
                              onClick={() => toggleDept(department.id)}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setSelectedNode({ kind: 'department', data: department })
                              }
                              className="min-w-0 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  {department.department_code}
                                </span>
                                <span className="text-sm font-semibold text-slate-900">
                                  {department.department_name}
                                </span>
                                <StatusBadge status={department.is_active} />
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                <span>
                                  Head:{' '}
                                  <strong className="font-medium text-slate-700">
                                    {department.head_of_department_name || 'Unassigned'}
                                  </strong>
                                </span>
                                <span>{deptDivs.length} divisions</span>
                                {canReadEmployees ? <span>{members.length} employees</span> : null}
                              </div>
                            </button>
                          </div>
                        </div>

                        {!isCollapsed ? (
                          <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-2.5 pl-11">
                            {deptDivs.length === 0 ? (
                              <p className="py-1 text-xs italic text-slate-400">
                                No divisions under this department.
                              </p>
                            ) : (
                              <ul className="space-y-2 border-l-2 border-indigo-100 pl-4">
                                {deptDivs.map((div) => {
                                  const isDivSelected =
                                    selectedNode?.kind === 'division' &&
                                    selectedNode.data.id === div.id;
                                  const divMembers = employees.filter(
                                    (e) => e.division_id === div.id
                                  );
                                  return (
                                    <li key={div.id}>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedNode({ kind: 'division', data: div })
                                        }
                                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                                          isDivSelected
                                            ? 'border-indigo-500 bg-indigo-50/70'
                                            : 'border-slate-200/80 bg-white hover:border-slate-300'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-2">
                                            <GitBranch className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                              {div.division_code}
                                            </span>
                                            <span className="truncate text-sm font-medium text-slate-900">
                                              {div.division_name}
                                            </span>
                                          </div>
                                          {div.description ? (
                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                              {div.description}
                                            </p>
                                          ) : null}
                                        </div>
                                        <div className="ml-2 flex shrink-0 items-center gap-2">
                                          {canReadEmployees ? (
                                            <Badge variant="secondary">{divMembers.length} emp</Badge>
                                          ) : null}
                                          <StatusBadge status={div.is_active} />
                                        </div>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Detail Inspector Panel */}
          <div className="lg:col-span-1">
            <Card className="sticky top-6">
              <CardHeader>
                <CardTitle>Unit Details</CardTitle>
                <CardDescription>
                  {selectedNode
                    ? `Inspecting selected ${selectedNode.kind}`
                    : 'Click any branch, department, or division node on the left.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!selectedNode ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-muted-foreground">
                    Select a node in the organization tree to view metadata, head of unit, and
                    quick links.
                  </div>
                ) : selectedNode.kind === 'branch' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {selectedNode.data.branch_code}
                      </span>
                      <StatusBadge status={selectedNode.data.is_active} />
                    </div>
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">
                        {selectedNode.data.branch_name}
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {selectedNode.data.address || 'No street address recorded.'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {[selectedNode.data.city, selectedNode.data.province]
                          .filter(Boolean)
                          .join(', ') || '-'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Head of Branch
                      </p>
                      {selectedNode.data.head_of_branch_name ? (
                        <div className="mt-2 flex items-center gap-2">
                          <UserAvatar name={selectedNode.data.head_of_branch_name} size="xs" />
                          <span className="text-sm font-medium text-slate-800">
                            {selectedNode.data.head_of_branch_name}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs italic text-slate-400">Unassigned</p>
                      )}
                    </div>
                    {canUpdateOrg ? (
                      <Button type="button" variant="outline" size="sm" className="w-full" asChild>
                        <Link to="/organization/branches">Edit in Branches</Link>
                      </Button>
                    ) : null}
                  </div>
                ) : selectedNode.kind === 'department' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {selectedNode.data.department_code}
                      </span>
                      <StatusBadge status={selectedNode.data.is_active} />
                    </div>
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">
                        {selectedNode.data.department_name}
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {selectedNode.data.description || 'No description provided.'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Head of Department
                      </p>
                      {selectedNode.data.head_of_department_name ? (
                        <div className="mt-2 flex items-center gap-2">
                          <UserAvatar name={selectedNode.data.head_of_department_name} size="xs" />
                          <span className="text-sm font-medium text-slate-800">
                            {selectedNode.data.head_of_department_name}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs italic text-slate-400">Unassigned</p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {canUpdateOrg ? (
                        <>
                          <Button type="button" variant="outline" size="sm" asChild>
                            <Link to="/organization/departments">Edit Department</Link>
                          </Button>
                          <Button type="button" variant="outline" size="sm" asChild>
                            <Link to="/organization/placements">Assign Head / Placements</Link>
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {selectedNode.data.division_code}
                      </span>
                      <StatusBadge status={selectedNode.data.is_active} />
                    </div>
                    <div>
                      <h4 className="text-base font-semibold text-slate-900">
                        {selectedNode.data.division_name}
                      </h4>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {selectedNode.data.description || 'No description provided.'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Parent Department
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedNode.data.department_name} ({selectedNode.data.department_code})
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Head of Division
                      </p>
                      {selectedNode.data.head_of_division_name ? (
                        <div className="mt-2 flex items-center gap-2">
                          <UserAvatar name={selectedNode.data.head_of_division_name} size="xs" />
                          <span className="text-sm font-medium text-slate-800">
                            {selectedNode.data.head_of_division_name}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-1 text-xs italic text-slate-400">Unassigned</p>
                      )}
                    </div>
                    {canUpdateOrg ? (
                      <Button type="button" variant="outline" size="sm" className="w-full" asChild>
                        <Link to="/organization/divisions">Edit in Divisions</Link>
                      </Button>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrgStructurePage;
