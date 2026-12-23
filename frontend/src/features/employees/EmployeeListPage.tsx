import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Briefcase, CheckCircle2, ClipboardCheck, Download, Edit2, Eye, History, Plus, Power, Upload, XCircle } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  BranchItem,
  BulkImportEmployeesResult,
  DepartmentItem,
  EmployeeChangeRequestItem,
  EmployeeListItem,
  ExpiringContractItem,
} from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FileDropzone,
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
import { Tooltip } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function parseSpreadsheetFilePreview(buffer: ArrayBuffer): { headers: string[]; rows: string[][] } {
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { headers: [], rows: [] };
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return { headers: [], rows: [] };

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  const cleaned = rawRows
    .map((row) => row.map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (cleaned.length === 0) return { headers: [], rows: [] };
  return {
    headers: cleaned[0] ?? [],
    rows: cleaned.slice(1),
  };
}

const EXPECTED_IMPORT_HEADERS = [
  'employee_number',
  'nik',
  'full_name',
  'npwp',
  'gender',
  'place_of_birth',
  'date_of_birth',
  'marital_status',
  'nationality',
  'phone_number',
  'company_email',
  'personal_email',
  'join_date',
  'employment_type',
  'employment_status',
  'branch_code',
  'department_code',
  'division_code',
  'position_code',
  'job_level_code',
  'direct_manager_number',
  'contract_start_date',
  'contract_end_date',
  'probation_end_date',
  'street_address',
  'city',
  'province',
  'postal_code',
  'country',
  'emergency_contact_name',
  'emergency_relationship',
  'emergency_phone',
  'bpjs_kesehatan',
  'bpjs_ketenagakerjaan',
  'bank_name',
  'bank_account_number',
  'bank_account_holder',
];

function validateImportTemplateHeaders(headers: string[]): string | null {
  if (headers.length === 0) return null;
  const normalized = headers.map((h) => h.trim().toLowerCase());
  const isExact =
    normalized.length === EXPECTED_IMPORT_HEADERS.length &&
    EXPECTED_IMPORT_HEADERS.every((col, idx) => normalized[idx] === col);
  if (isExact) return null;

  const missing = EXPECTED_IMPORT_HEADERS.filter((h) => !normalized.includes(h));
  const extra = normalized.filter((h) => !EXPECTED_IMPORT_HEADERS.includes(h));
  if (missing.length > 0 || extra.length > 0) {
    const parts: string[] = ['File tidak sesuai template import.'];
    if (missing.length > 0) {
      parts.push(`Kolom kurang: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '...' : ''}.`);
    }
    if (extra.length > 0) {
      parts.push(`Kolom tidak dikenal: ${extra.slice(0, 5).join(', ')}.`);
    }
    return parts.join(' ');
  }
  return 'Urutan kolom file tidak sesuai dengan template import. Silakan download template terbaru.';
}

export function EmployeeListPage() {
  const { hasPermission, permissionScope } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const canCreate = hasPermission('employee.create');
  const canUpdate = hasPermission('employee.update');
  const canExport = hasPermission('employee.export');
  const isHrApprover = permissionScope('employee.update') === 'ALL';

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
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importFileBase64, setImportFileBase64] = useState('');
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] }>({
    headers: [],
    rows: [],
  });
  const [applyValidOnly, setApplyValidOnly] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportEmployeesResult | null>(null);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [showAllExpiring, setShowAllExpiring] = useState(false);

  const expiringContractsQuery = useQuery({
    queryKey: ['employees', 'expiring-contracts'],
    queryFn: async () =>
      (await apiRequest<ExpiringContractItem[]>('/employees/expiring-contracts?days=30')).data,
  });

  const changeRequestsQuery = useQuery({
    queryKey: ['employees', 'change-requests'],
    queryFn: async () => (await apiRequest<EmployeeChangeRequestItem[]>('/employees/change-requests')).data,
    enabled: approvalsOpen && isHrApprover,
  });

  const resetImportDialogState = () => {
    setImportFileName(null);
    setImportFileBase64('');
    setImportPreview({ headers: [], rows: [] });
    setImportResult(null);
    setApplyValidOnly(false);
  };

  const closeImportDialog = () => {
    setImportOpen(false);
    resetImportDialogState();
  };

  const importMutation = useMutation({
    mutationFn: async () =>
      apiRequest<BulkImportEmployeesResult>('/employees/import', {
        method: 'POST',
        body: { file_base64: importFileBase64, apply_valid_only: applyValidOnly },
      }),
    onSuccess: async (res) => {
      setImportResult(res.data);
      if (res.data.applied_count > 0) {
        notifySuccess(
          'Import completed',
          `${res.data.applied_count} of ${res.data.total_rows} rows imported.`
        );
        await queryClient.invalidateQueries({ queryKey: ['employees'] });
        if (res.data.error_count === 0) {
          closeImportDialog();
        }
      } else if (res.data.blocked_by_errors) {
        notifyError(
          'Import blocked by validation errors',
          `${res.data.error_count} error(s) found. Fix errors or enable "Apply valid rows only".`
        );
      }
    },
    onError: (err) => {
      notifyError('Import failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const approveChangeMutation = useMutation({
    mutationFn: async (reqId: string) =>
      apiRequest(`/employees/change-requests/${reqId}/approve`, { method: 'POST' }),
    onSuccess: async () => {
      notifySuccess('Change request approved');
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError('Approval failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const rejectChangeMutation = useMutation({
    mutationFn: async (reqId: string) =>
      apiRequest(`/employees/change-requests/${reqId}/reject`, {
        method: 'POST',
        body: { rejection_reason: 'Rejected by HRM' },
      }),
    onSuccess: async () => {
      notifySuccess('Change request rejected');
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => {
      notifyError('Rejection failed', err instanceof ApiError ? err.message : undefined);
    },
  });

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
      await apiDownload(`/employees/export${exportQs}`, 'employees.xlsx');
      notifySuccess('Employee export downloaded');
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
          <Tooltip content="View profile">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
              asChild
            >
              <Link
                to={`/employees/${e.id}`}
                aria-label={`View ${e.full_name}`}
              >
                <Eye className="h-4 w-4" />
              </Link>
            </Button>
          </Tooltip>
          <Tooltip content="Employment history">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
              asChild
            >
              <Link
                to={`/employees/${e.id}/history`}
                aria-label={`History for ${e.full_name}`}
              >
                <History className="h-4 w-4" />
              </Link>
            </Button>
          </Tooltip>
          {canUpdate ? (
            <>
              <Tooltip content="Edit employee">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                  asChild
                >
                  <Link
                    to={`/employees/${e.id}/edit`}
                    aria-label={`Edit ${e.full_name}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Link>
                </Button>
              </Tooltip>
              <Tooltip content="Employment & placement">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-500 hover:bg-violet-50 hover:text-violet-700"
                  asChild
                >
                  <Link
                    to={`/employees/${e.id}/placement`}
                    aria-label={`Placement for ${e.full_name}`}
                  >
                    <Briefcase className="h-4 w-4" />
                  </Link>
                </Button>
              </Tooltip>
              <Tooltip content={e.is_active ? 'Deactivate employee' : 'Activate employee'}>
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
                >
                  <Power className="h-4 w-4" />
                </Button>
              </Tooltip>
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
            {isHrApprover && canUpdate ? (
              <Button type="button" variant="outline" onClick={() => setApprovalsOpen(true)}>
                <ClipboardCheck className="h-4 w-4" />
                Approvals
              </Button>
            ) : null}
            {canExport ? (
              <Button type="button" variant="outline" onClick={handleExport}>
                <Download className="h-4 w-4" />
                Export
              </Button>
            ) : null}
            {canCreate ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setImportResult(null);
                    setImportOpen(true);
                  }}
                >
                  <Upload className="h-4 w-4" />
                  Import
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

      {(() => {
        const expiring = expiringContractsQuery.data ?? [];
        if (expiring.length === 0) return null;
        const visibleExpiring = showAllExpiring ? expiring : expiring.slice(0, 6);
        return (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-3.5 text-amber-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-900">
                    Peringatan Kontrak Hampir Habis (H-30)
                  </p>
                  <p className="text-[11px] text-amber-700">
                    {expiring.length} karyawan aktif akan berakhir masa kontraknya dalam 30 hari ke depan.
                  </p>
                </div>
              </div>
              {expiring.length > 6 ? (
                <button
                  type="button"
                  onClick={() => setShowAllExpiring((prev) => !prev)}
                  className="text-xs font-semibold text-amber-800 underline-offset-2 hover:underline"
                >
                  {showAllExpiring ? 'Tampilkan lebih sedikit' : `Lihat semua (+${expiring.length - 6})`}
                </button>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {visibleExpiring.map((emp) => (
                <Link
                  key={emp.id}
                  to={`/employees/${emp.id}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-200/90 bg-white px-3 py-1.5 text-xs transition-colors hover:border-amber-300 hover:bg-amber-50"
                >
                  <span className="font-semibold text-slate-900">{emp.full_name}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {formatDateDMY(emp.contract_end_date)}
                  </span>
                  <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 tabular-nums">
                    {emp.days_remaining === 0 ? 'Hari ini' : `H-${emp.days_remaining}`}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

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

      {/* Bulk CSV Import Dialog (AC-04) */}
      <Dialog
        open={importOpen}
        onOpenChange={(open) => {
          if (open) {
            setImportOpen(true);
          } else {
            closeImportDialog();
          }
        }}
      >
        <DialogContent className="w-[95vw] max-w-5xl">
          <DialogHeader>
            <DialogTitle>Bulk Import Employees (Excel)</DialogTitle>
            <DialogDescription>
              All rows are validated first. Import applies only when 0 errors occur unless "Apply valid rows only" is checked.
            </DialogDescription>
          </DialogHeader>
          <div className="min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Upload Excel File</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void apiDownload('/employees/import/template', 'employees-import-template.xlsx')
                }
              >
                <Download className="h-3.5 w-3.5" />
                Download Template
              </Button>
            </div>
            <FileDropzone
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              fileName={importFileName}
              title="Drag & drop Excel file here, or click to browse"
              description="Accepted format: .xlsx, .xls, or .csv"
              onFileSelect={(file) => {
                setImportFileName(file.name);
                setImportResult(null);
                void file.arrayBuffer().then((buf) => {
                  setImportFileBase64(arrayBufferToBase64(buf));
                  setImportPreview(parseSpreadsheetFilePreview(buf));
                });
              }}
              onClear={resetImportDialogState}
            />

            {(() => {
              const templateError = validateImportTemplateHeaders(importPreview.headers);
              return templateError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {templateError}
                </div>
              ) : null;
            })()}

            {importPreview.headers.length > 0 ? (
              <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-700">File Data Preview</span>
                  <span className="text-slate-500 tabular-nums">
                    {importPreview.rows.length} row{importPreview.rows.length === 1 ? '' : 's'}
                    {importPreview.rows.length > 50 ? ' (showing first 50)' : ''}
                  </span>
                </div>
                {importPreview.rows.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    Header detected, no data rows found in this file.
                  </p>
                ) : (
                  <div className="max-h-64 w-full overflow-auto">
                    <table className="w-max min-w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                        <tr>
                          <th className="px-3 py-2 text-slate-400">#</th>
                          {importPreview.headers.map((header, idx) => (
                            <th key={`${header}-${idx}`} className="whitespace-nowrap px-3 py-2">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {importPreview.rows.slice(0, 50).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-400 tabular-nums">
                              {rIdx + 1}
                            </td>
                            {importPreview.headers.map((_, cIdx) => (
                              <td
                                key={cIdx}
                                className="whitespace-nowrap px-3 py-2 text-slate-700"
                              >
                                {row[cIdx] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={applyValidOnly}
                onChange={(e) => setApplyValidOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>Terapkan baris valid saja (Apply valid rows only if errors exist)</span>
            </label>

            {importResult ? (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex flex-wrap gap-4 font-semibold">
                  <span>Total: {importResult.total_rows}</span>
                  <span className="text-emerald-700">Valid: {importResult.valid_count}</span>
                  <span className="text-rose-700">Errors: {importResult.error_count}</span>
                  <span className="text-indigo-700">Applied: {importResult.applied_count}</span>
                </div>
                {importResult.errors.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-rose-200 bg-white p-2">
                    {importResult.errors.map((err, idx) => (
                      <div key={idx} className="py-0.5 text-rose-700">
                        Row {err.row} ({err.employee_number}) · <strong>{err.field}</strong>: {err.message}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeImportDialog}>
              Close
            </Button>
            <Button
              type="button"
              disabled={
                !importFileBase64 ||
                importMutation.isPending ||
                Boolean(validateImportTemplateHeaders(importPreview.headers))
              }
              onClick={() => importMutation.mutate()}
            >
              {importMutation.isPending ? 'Validating & Importing...' : 'Run Import'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* HRM Approval Queue & Scheduled Changes Dialog (AC-02 / AC-03) */}
      <Dialog open={approvalsOpen} onOpenChange={setApprovalsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Sensitive Change Approvals & Scheduled Updates</DialogTitle>
            <DialogDescription>
              Review employee-submitted sensitive changes (NIK, NPWP, Bank, Marital Status, Family, Address) and scheduled future-dated updates.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {changeRequestsQuery.isLoading ? (
              <LoadingState label="Loading change requests..." />
            ) : (changeRequestsQuery.data ?? []).length === 0 ? (
              <EmptyState title="No change requests" description="All employee updates are up to date." />
            ) : (
              (changeRequestsQuery.data ?? []).map((cr) => (
                <div
                  key={cr.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {cr.employee_name} ({cr.employee_number})
                      </span>
                      <StatusBadge status={cr.status} />
                    </div>
                    <div className="text-slate-500">
                      Effective: {formatDateDMY(cr.effective_date)} · Fields:{' '}
                      {Object.keys(cr.sensitive_changes ?? {}).join(', ') || 'Profile'}
                    </div>
                    {cr.reason ? <div className="text-slate-600">Reason: {cr.reason}</div> : null}
                  </div>
                  {cr.status === 'PENDING_APPROVAL' ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        disabled={approveChangeMutation.isPending}
                        onClick={() => approveChangeMutation.mutate(cr.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50"
                        disabled={rejectChangeMutation.isPending}
                        onClick={() => rejectChangeMutation.mutate(cr.id)}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setApprovalsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default EmployeeListPage;
