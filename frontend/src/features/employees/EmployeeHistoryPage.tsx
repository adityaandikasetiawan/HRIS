import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarClock } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { cn, formatDateDMY, formatDateTimeDMY } from '@/lib/utils';
import type { EmployeeDetail, EmployeeHistoryItem } from '@/types/api';
import {
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  SearchableSelect,
  SegmentedFilter,
  StatusBadge,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function EmployeeHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'APPLIED' | 'SCHEDULED'>('ALL');
  const [changeTypeFilter, setChangeTypeFilter] = useState('');

  const employeeQuery = useQuery({
    queryKey: ['employees', id],
    queryFn: async () => (await apiRequest<EmployeeDetail>(`/employees/${id}`)).data,
    enabled: Boolean(id),
  });

  const historyQuery = useQuery({
    queryKey: ['employees', id, 'history'],
    queryFn: async () =>
      (await apiRequest<EmployeeHistoryItem[]>(`/employees/${id}/history`)).data,
    enabled: Boolean(id),
  });

  if (employeeQuery.isLoading || historyQuery.isLoading) {
    return <LoadingState label="Loading employment history..." />;
  }

  if (employeeQuery.isError || historyQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void employeeQuery.refetch();
          void historyQuery.refetch();
        }}
      />
    );
  }

  const emp = employeeQuery.data;
  const allItems = historyQuery.data ?? [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const resolvedItems = allItems.map((item) => ({
    ...item,
    resolvedApplyStatus:
      item.apply_status ?? (item.effective_date > todayStr ? ('SCHEDULED' as const) : ('APPLIED' as const)),
  }));
  const changeTypes = Array.from(new Set(allItems.map((i) => i.change_type)));
  const items = resolvedItems.filter((item) => {
    if (statusFilter !== 'ALL' && item.resolvedApplyStatus !== statusFilter) return false;
    if (changeTypeFilter && item.change_type !== changeTypeFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Employment History — ${emp?.full_name ?? ''}`}
        description={`Effective-dated organizational, employment, and sensitive data audit trail (${emp?.employee_number ?? ''}).`}
        actions={
          <Button variant="outline" asChild>
            <Link to={`/employees/${id}`}>
              <ArrowLeft className="h-4 w-4" />
              Back to Profile
            </Link>
          </Button>
        }
      />

      <FilterPanel
        hasActiveFilters={statusFilter !== 'ALL' || Boolean(changeTypeFilter)}
        onReset={() => {
          setStatusFilter('ALL');
          setChangeTypeFilter('');
        }}
      >
        <SegmentedFilter
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as 'ALL' | 'APPLIED' | 'SCHEDULED')}
          options={[
            { value: 'ALL', label: `All (${resolvedItems.length})` },
            {
              value: 'APPLIED',
              label: `Applied (${resolvedItems.filter((i) => i.resolvedApplyStatus === 'APPLIED').length})`,
            },
            {
              value: 'SCHEDULED',
              label: `Scheduled (${resolvedItems.filter((i) => i.resolvedApplyStatus === 'SCHEDULED').length})`,
            },
          ]}
        />
        <SearchableSelect
          ariaLabel="Filter by change type"
          value={changeTypeFilter}
          onChange={setChangeTypeFilter}
          placeholder="All Change Types"
          searchPlaceholder="Search type..."
          allowClear
          className="min-w-[200px]"
          options={changeTypes.map((ct) => ({
            value: ct,
            label: ct.replace(/_/g, ' '),
          }))}
        />
      </FilterPanel>

      {items.length === 0 ? (
        <EmptyState title="No history entries recorded" />
      ) : (
        <div className="relative space-y-5 pl-8 before:absolute before:bottom-3 before:left-3.5 before:top-3 before:w-0.5 before:bg-gradient-to-b before:from-indigo-500 before:via-indigo-200 before:to-slate-200">
          {items.map((item, idx) => {
            const changedKeys = Object.keys(item.new_values ?? {});
            const isLatest = idx === 0;
            const isScheduled = item.resolvedApplyStatus === 'SCHEDULED';
            return (
              <div key={item.id} className="relative">
                {/* Timeline node */}
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute -left-8 top-5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm',
                    isScheduled
                      ? 'bg-amber-500 text-white ring-4 ring-amber-100'
                      : isLatest
                        ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                        : 'bg-white text-indigo-600 ring-2 ring-indigo-200'
                  )}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>

                <Card>
                  <CardContent className="space-y-4 p-5">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={isLatest ? 'info' : 'secondary'}>
                          {item.change_type.replace(/_/g, ' ')}
                        </Badge>
                        <Badge variant={isScheduled ? 'warning' : 'success'}>
                          {isScheduled ? 'Scheduled (BL-01-03)' : 'Applied'}
                        </Badge>
                        <span className="font-display text-sm font-semibold text-slate-900 tabular-nums">
                          Effective {formatDateDMY(item.effective_date)}
                        </span>
                        {item.employment_status ? (
                          <StatusBadge status={item.employment_status} />
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                        {item.changed_by_name ? (
                          <>
                            <UserAvatar name={item.changed_by_name} size="xs" />
                            <span className="font-medium text-slate-700">
                              {item.changed_by_name}
                            </span>
                            <span className="text-slate-300">·</span>
                          </>
                        ) : null}
                        <span>{formatDateTimeDMY(item.created_at)}</span>
                      </div>
                    </div>

                    {item.reason ? (
                      <p className="rounded-xl border border-indigo-100/80 bg-indigo-50/40 px-3.5 py-2 text-xs font-medium text-indigo-900">
                        Reason: {item.reason}
                      </p>
                    ) : null}

                    <div className="grid gap-3 rounded-xl bg-slate-50/80 p-3.5 text-xs sm:grid-cols-3">
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Branch / Department
                        </span>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {item.branch_name ?? '-'} / {item.department_name ?? '-'}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Position / Level
                        </span>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {item.position_name ?? '-'} ({item.job_level_name ?? '-'})
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Direct Manager
                        </span>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {item.direct_manager_name ?? 'None'}
                        </p>
                      </div>
                    </div>

                    {changedKeys.length > 0 && Object.keys(item.previous_values ?? {}).length > 0 ? (
                      <div className="rounded-xl border border-slate-200/70 bg-white p-3.5 text-xs">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Field Changes
                        </p>
                        <div className="space-y-1.5">
                          {changedKeys.map((field) => (
                            <div
                              key={field}
                              className="flex flex-wrap items-center gap-2 font-mono text-xs"
                            >
                              <span className="font-semibold text-slate-700">{field}</span>
                              <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700 line-through">
                                {String(item.previous_values[field] ?? 'none')}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                              <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                                {String(item.new_values[field] ?? 'none')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default EmployeeHistoryPage;
