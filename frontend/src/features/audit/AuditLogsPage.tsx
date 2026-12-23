import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, RotateCcw } from 'lucide-react';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateTimeDMY } from '@/lib/utils';
import type { AuditLogItem } from '@/types/api';
import {
  DataTable,
  DateRangePicker,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  type ColumnDef,
  type DateRangeValue,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

const MODULE_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Auth', value: 'auth' },
  { label: 'Security', value: 'security' },
  { label: 'Users', value: 'users' },
  { label: 'Roles', value: 'roles' },
  { label: 'Org', value: 'organization' },
  { label: 'Employees', value: 'employee' },
  { label: 'Attendance', value: 'attendance' },
  { label: 'Leave', value: 'leave' },
  { label: 'Overtime', value: 'overtime' },
  { label: 'Payroll', value: 'payroll' },
  { label: 'Reimbursement', value: 'reimbursement' },
  { label: 'Inventory', value: 'asset' },
  { label: 'Tasks', value: 'task' },
];

function getActionVariant(action: string): 'success' | 'info' | 'warning' | 'danger' | 'outline' {
  const upper = action.toUpperCase();
  if (upper.includes('CREATE') || upper.includes('LOGIN')) return 'success';
  if (upper.includes('UPDATE') || upper.includes('UPLOAD')) return 'info';
  if (upper.includes('STATUS') || upper.includes('PASSWORD')) return 'warning';
  if (upper.includes('DELETE') || upper.includes('REVOKE') || upper.includes('LOGOUT')) {
    return 'danger';
  }
  return 'outline';
}

const HIDDEN_AUDIT_FIELDS = new Set(['created_at', 'updated_at']);

function formatAuditText(value: string): string {
  return value.replace(/_/g, ' ');
}

function formatFieldLabel(key: string): string {
  return key
    .split('_')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function toRecordEntries(value: unknown): Array<[string, unknown]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [];
  }
  return Object.entries(value as Record<string, unknown>).filter(
    ([key]) => !HIDDEN_AUDIT_FIELDS.has(key)
  );
}

function AuditValueCard({
  title,
  value,
  compareWith,
  tone,
}: {
  title: string;
  value: unknown;
  compareWith?: unknown;
  tone: 'previous' | 'new';
}) {
  const entries = toRecordEntries(value);
  const compareMap = new Map(toRecordEntries(compareWith));

  return (
    <div className="flex flex-col">
      <p className="mb-2 text-xs font-semibold text-slate-700">{title}</p>
      <div className="max-h-72 flex-1 overflow-auto rounded-xl border border-slate-200 bg-white">
        {entries.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-slate-400">No recorded data</p>
        ) : (
          <dl className="divide-y divide-slate-100 text-xs">
            {entries.map(([key, val]) => {
              const hasCompare = compareMap.size > 0;
              const isChanged =
                hasCompare &&
                JSON.stringify(compareMap.get(key) ?? null) !== JSON.stringify(val ?? null);
              const highlightClass = isChanged
                ? tone === 'previous'
                  ? 'bg-rose-50/60'
                  : 'bg-emerald-50/60'
                : '';
              return (
                <div
                  key={key}
                  className={`grid grid-cols-12 items-start gap-3 px-4 py-2.5 ${highlightClass}`}
                >
                  <dt className="col-span-5 font-medium text-slate-500">
                    {formatFieldLabel(key)}
                  </dt>
                  <dd className="col-span-7 break-words font-medium text-slate-900">
                    {formatFieldValue(val)}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const { notifySuccess, notifyError } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeValue>({ startDate: '', endDate: '' });
  const [detailTarget, setDetailTarget] = useState<AuditLogItem | null>(null);

  const filterParams = {
    search,
    module: moduleFilter || undefined,
    start_date: dateRange.startDate || undefined,
    end_date: dateRange.endDate || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    ...filterParams,
  });

  const auditQuery = useQuery({
    queryKey: ['audit-logs', page, perPage, filterParams],
    queryFn: async () => apiRequest<AuditLogItem[]>(`/audit-logs${queryString}`),
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/audit-logs/export${buildQueryString(filterParams)}`, 'audit-logs.xlsx');
      notifySuccess('Audit logs Excel exported');
    } catch (err) {
      notifyError('Export failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const columns: ColumnDef<AuditLogItem>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
          {formatDateTimeDMY(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div className="flex items-center gap-2.5 text-xs">
          <UserAvatar name={row.user_name ?? 'System'} size="xs" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{row.user_name ?? 'System'}</p>
            <p className="truncate text-slate-500">{row.user_email ?? '-'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'module',
      header: 'Module',
      render: (row) => (
        <Badge variant="secondary" className="capitalize">
          {formatAuditText(row.module)}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <Badge variant={getActionVariant(row.action)}>{formatAuditText(row.action)}</Badge>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (row) => (
        <span className="inline-flex rounded-md bg-slate-100/80 px-2 py-0.5 font-mono text-xs text-slate-600">
          {formatAuditText(row.entity_type)}
          {row.entity_id ? ` · ${row.entity_id.slice(0, 8)}` : ''}
        </span>
      ),
    },
    {
      key: 'ip',
      header: 'IP Address',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500">{row.ip_address ?? '-'}</span>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDetailTarget(row)}
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    search || moduleFilter || dateRange.startDate || dateRange.endDate
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Immutable security and operational change trail across HRIS modules. Entries cannot be edited or deleted (BL-39-05)."
      />

      <FilterPanel>
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search action, module, actor..."
        />
        <SearchableSelect
          ariaLabel="Filter by module"
          value={moduleFilter}
          onChange={(val) => {
            setModuleFilter(val);
            setPage(1);
          }}
          placeholder="All Modules"
          searchPlaceholder="Search module..."
          allowClear
          className="min-w-[160px]"
          options={MODULE_OPTIONS.filter((o) => o.value !== '')}
        />
        <DateRangePicker
          value={dateRange}
          presetsMode="history"
          onChange={(next) => {
            setDateRange(next);
            setPage(1);
          }}
          className="min-w-[235px]"
        />
        {hasFilters ? (
          <Tooltip content="Clear filters">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Clear filters"
              onClick={() => {
                setSearch('');
                setModuleFilter('');
                setDateRange({ startDate: '', endDate: '' });
                setPage(1);
              }}
              className="h-9 w-9 shrink-0 rounded-xl text-slate-500 hover:text-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </Tooltip>
        ) : null}
        <Button
          type="button"
          className="ml-auto bg-blue-600 text-white hover:bg-blue-700"
          onClick={handleExport}
        >
          <Download className="h-4 w-4" />
          Export
        </Button>
      </FilterPanel>

      {auditQuery.isLoading ? (
        <LoadingState variant="table" label="Loading audit logs..." />
      ) : auditQuery.isError ? (
        <ErrorState onRetry={() => void auditQuery.refetch()} />
      ) : !auditQuery.data?.data.length ? (
        <EmptyState title="No audit entries matched" />
      ) : (
        <>
          <DataTable columns={columns} data={auditQuery.data.data} rowKey={(r) => r.id} />
          {auditQuery.data.meta ? (
            <Pagination
              meta={auditQuery.data.meta}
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

      {/* Audit Log Detail Modal */}
      <Dialog open={Boolean(detailTarget)} onOpenChange={(open) => !open && setDetailTarget(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Audit Entry Details</DialogTitle>
            <DialogDescription>
              {detailTarget
                ? `${formatAuditText(detailTarget.action)} · ${formatDateTimeDMY(detailTarget.created_at)}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {detailTarget ? (
            <div className="space-y-5">
              <dl className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-slate-500">Actor</dt>
                  <dd className="mt-1 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {detailTarget.user_name ?? 'System'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {detailTarget.user_email ?? '-'}
                    </p>
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Module / Action</dt>
                  <dd className="mt-1 flex items-center gap-1.5">
                    <Badge variant="secondary" className="capitalize">
                      {formatAuditText(detailTarget.module)}
                    </Badge>
                    <Badge variant={getActionVariant(detailTarget.action)}>
                      {formatAuditText(detailTarget.action)}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Entity</dt>
                  <dd className="mt-1 font-mono text-slate-800">
                    {formatAuditText(detailTarget.entity_type)}
                    {detailTarget.entity_id ? ` · ${detailTarget.entity_id}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">IP Address</dt>
                  <dd className="mt-1 font-mono text-slate-800">
                    {detailTarget.ip_address ?? '-'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium text-slate-500">User Agent</dt>
                  <dd className="mt-1 break-all text-slate-600">
                    {detailTarget.user_agent ?? '-'}
                  </dd>
                </div>
              </dl>

              <div className="grid gap-4 sm:grid-cols-2">
                <AuditValueCard
                  title="Previous Value"
                  value={detailTarget.previous_value}
                  compareWith={detailTarget.new_value}
                  tone="previous"
                />
                <AuditValueCard
                  title="New Value"
                  value={detailTarget.new_value}
                  compareWith={detailTarget.previous_value}
                  tone="new"
                />
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AuditLogsPage;
