import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, XCircle } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY, formatDateTimeDMY } from '@/lib/utils';
import type { AccessReviewItem, AccessReviewStatus } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  SearchInput,
  type ColumnDef,
} from '@/components/shared';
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

function statusBadgeVariant(status: AccessReviewStatus): 'warning' | 'success' | 'danger' {
  if (status === 'CERTIFIED') return 'success';
  if (status === 'REVOKED') return 'danger';
  return 'warning';
}

export function AccessReviewsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('role.update');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cycleOpen, setCycleOpen] = useState(false);
  const [cycleName, setCycleName] = useState('');
  const [cycleDueDate, setCycleDueDate] = useState('');

  const [decisionTarget, setDecisionTarget] = useState<{
    item: AccessReviewItem;
    status: 'CERTIFIED' | 'REVOKED';
  } | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');

  const queryString = buildQueryString({
    search,
    status: statusFilter || undefined,
  });

  const reviewsQuery = useQuery({
    queryKey: ['security', 'access-reviews', search, statusFilter],
    queryFn: async () =>
      (await apiRequest<AccessReviewItem[]>(`/security/access-reviews${queryString}`)).data,
  });

  const createCycleMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AccessReviewItem>('/security/access-reviews/cycles', {
        method: 'POST',
        body: { cycle_name: cycleName.trim(), due_date: cycleDueDate.trim() },
      }),
    onSuccess: () => {
      notifySuccess('Access review cycle started');
      setCycleOpen(false);
      setCycleName('');
      setCycleDueDate('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'access-reviews'] });
    },
    onError: (err) => {
      notifyError('Failed to start review cycle', err instanceof ApiError ? err.message : undefined);
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      notes,
    }: {
      id: string;
      status: 'CERTIFIED' | 'REVOKED';
      notes: string;
    }) =>
      apiRequest<AccessReviewItem>(`/security/access-reviews/${id}/decision`, {
        method: 'PATCH',
        body: { status, decision_notes: notes },
      }),
    onSuccess: (_, vars) => {
      notifySuccess(
        vars.status === 'CERTIFIED' ? 'Access certified' : 'Access revoked',
        'Decision recorded in the immutable audit log.'
      );
      setDecisionTarget(null);
      setDecisionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'access-reviews'] });
    },
    onError: (err) => {
      notifyError('Decision failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const columns: ColumnDef<AccessReviewItem>[] = [
    {
      key: 'cycle',
      header: 'Review Cycle',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.cycle_name}</p>
          <p className="text-xs text-slate-500 tabular-nums">Due {formatDateDMY(row.due_date)}</p>
        </div>
      ),
    },
    {
      key: 'user',
      header: 'Account & Department',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.user_name}</p>
          <p className="text-xs text-slate-500">
            {row.user_email} · {row.department_name}
          </p>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Roles Under Review',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.role_codes.map((code) => (
            <Badge key={code} variant="info">
              {code}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'last_login',
      header: 'Last Login',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
          {row.last_login_at ? formatDateTimeDMY(row.last_login_at) : 'Never'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Decision',
      render: (row) => (
        <div className="space-y-0.5">
          <Badge variant={statusBadgeVariant(row.status)}>{row.status}</Badge>
          {row.reviewer_name ? (
            <p className="text-[11px] text-slate-500">By {row.reviewer_name}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) =>
        canManage && row.status === 'PENDING' ? (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
              onClick={() => {
                setDecisionTarget({ item: row, status: 'CERTIFIED' });
                setDecisionNotes('');
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Certify
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => {
                setDecisionTarget({ item: row, status: 'REVOKED' });
                setDecisionNotes('');
              }}
            >
              <XCircle className="h-3.5 w-3.5" />
              Revoke
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">{row.decision_notes ?? '-'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Periodic Access Reviews"
        description="Certify or revoke privileged user roles periodically to prevent privilege creep."
        actions={
          canManage ? (
            <Button type="button" onClick={() => setCycleOpen(true)}>
              <Plus className="h-4 w-4" />
              Start Review Cycle
            </Button>
          ) : null
        }
      />

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter)}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search user, role, or cycle..."
        />
        <SearchableSelect
          ariaLabel="Filter by decision status"
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={[
            { label: 'Pending', value: 'PENDING' },
            { label: 'Certified', value: 'CERTIFIED' },
            { label: 'Revoked', value: 'REVOKED' },
          ]}
        />
      </FilterPanel>

      {reviewsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading access reviews..." />
      ) : reviewsQuery.isError ? (
        <ErrorState onRetry={() => void reviewsQuery.refetch()} />
      ) : !reviewsQuery.data?.length ? (
        <EmptyState
          title="No access review items found"
          description="Start a new periodic review cycle to certify privileged roles."
        />
      ) : (
        <DataTable columns={columns} data={reviewsQuery.data} rowKey={(r) => r.id} />
      )}

      <Dialog open={cycleOpen} onOpenChange={setCycleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start Periodic Access Review Cycle</DialogTitle>
            <DialogDescription>
              Create a certification campaign for privileged workspace accounts.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createCycleMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Cycle Name" htmlFor="cycle-name" required>
              <Input
                id="cycle-name"
                placeholder="Q1 2027 Privileged Access Review"
                value={cycleName}
                onChange={(e) => setCycleName(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Due Date" htmlFor="cycle-due" required>
              <Input
                id="cycle-due"
                type="date"
                value={cycleDueDate}
                onChange={(e) => setCycleDueDate(e.target.value)}
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCycleOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  createCycleMutation.isPending || !cycleName.trim() || !cycleDueDate.trim()
                }
              >
                {createCycleMutation.isPending ? 'Starting...' : 'Start Cycle'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => !open && setDecisionTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionTarget?.status === 'CERTIFIED'
                ? 'Certify User Access'
                : 'Revoke User Access'}
            </DialogTitle>
            <DialogDescription>
              {decisionTarget
                ? `Record decision for ${decisionTarget.item.user_name} (${decisionTarget.item.role_codes.join(', ')}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!decisionTarget) return;
              decisionMutation.mutate({
                id: decisionTarget.item.id,
                status: decisionTarget.status,
                notes: decisionNotes,
              });
            }}
            className="space-y-4"
          >
            <FormField label="Audit Justification Notes" htmlFor="decision-notes" required>
              <Input
                id="decision-notes"
                placeholder="Reason for certifying or revoking access..."
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDecisionTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={decisionTarget?.status === 'REVOKED' ? 'destructive' : 'default'}
                disabled={decisionMutation.isPending || !decisionNotes.trim()}
              >
                {decisionMutation.isPending ? 'Saving...' : 'Confirm Decision'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AccessReviewsPage;
