import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { cn, formatDateDMY, formatDateTimeDMY } from '@/lib/utils';
import type { AssetHistoryResponse } from '@/types/api';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function AssetHistoryPage() {
  const { id } = useParams<{ id: string }>();

  const historyQuery = useQuery({
    queryKey: ['assets', id, 'history'],
    queryFn: async () => (await apiRequest<AssetHistoryResponse>(`/assets/${id}/history`)).data,
    enabled: Boolean(id),
  });

  if (historyQuery.isLoading) {
    return <LoadingState label="Loading asset history..." />;
  }

  if (historyQuery.isError || !historyQuery.data) {
    return (
      <ErrorState
        message={historyQuery.error instanceof Error ? historyQuery.error.message : undefined}
        onRetry={() => void historyQuery.refetch()}
      />
    );
  }

  const { asset, history } = historyQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Asset History — ${asset.asset_name}`}
        description={`${asset.asset_code} · ${asset.category}${asset.brand_model ? ` · ${asset.brand_model}` : ''}`}
        actions={
          <Button variant="outline" asChild>
            <Link to="/inventory">
              <ArrowLeft className="h-4 w-4" />
              Back to Inventory
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-4 p-5 pt-5 text-xs sm:grid-cols-4 sm:p-6 sm:pt-6">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Asset Code
            </span>
            <p className="mt-1 font-mono font-semibold text-slate-900">{asset.asset_code}</p>
          </div>
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Serial Number
            </span>
            <p className="mt-1 font-mono font-semibold text-slate-900">
              {asset.serial_number ?? '-'}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Current Holder
            </span>
            <p className="mt-1 font-semibold text-slate-900">
              {asset.assigned_to_name
                ? `${asset.assigned_to_name} (${asset.assigned_to_number ?? ''})`
                : 'Unassigned'}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Current Status
            </span>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={asset.status} />
              <Badge variant="outline">{asset.condition}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {history.length === 0 ? (
        <EmptyState
          title="No history entries recorded"
          description="Asset registration, assignments, updates, and returns will appear here."
        />
      ) : (
        <div className="relative space-y-5 pl-8 before:absolute before:bottom-3 before:left-3.5 before:top-3 before:w-0.5 before:bg-gradient-to-b before:from-indigo-500 before:via-indigo-200 before:to-slate-200">
          {history.map((item, idx) => {
            const isLatest = idx === 0;
            return (
              <div key={item.id} className="relative">
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute -left-8 top-5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm',
                    isLatest
                      ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                      : 'bg-white text-indigo-600 ring-2 ring-indigo-200'
                  )}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>

                <Card>
                  <CardContent className="space-y-3 p-5 pt-5 sm:p-6 sm:pt-6">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={isLatest ? 'info' : 'secondary'}>
                          {item.event_type.replace(/_/g, ' ')}
                        </Badge>
                        <span className="font-display text-sm font-semibold text-slate-900 tabular-nums">
                          {formatDateDMY(item.event_date)}
                        </span>
                        {item.status ? <StatusBadge status={item.status} /> : null}
                        {item.condition ? <Badge variant="outline">{item.condition}</Badge> : null}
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

                    {item.employee_name ? (
                      <div className="rounded-xl bg-slate-50/80 px-3.5 py-2.5 text-xs">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          Employee
                        </span>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {item.employee_name}
                          {item.employee_number ? (
                            <span className="ml-1.5 font-mono text-slate-500">
                              ({item.employee_number})
                            </span>
                          ) : null}
                        </p>
                      </div>
                    ) : null}

                    {item.notes ? (
                      <p className="rounded-xl border border-indigo-100/80 bg-indigo-50/40 px-3.5 py-2 text-xs font-medium text-indigo-900">
                        Notes: {item.notes}
                      </p>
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

export default AssetHistoryPage;
