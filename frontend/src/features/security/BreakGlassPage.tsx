import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, XCircle } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateTimeDMY } from '@/lib/utils';
import type { BreakGlassSessionItem, BreakGlassStatus } from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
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

function breakGlassVariant(status: BreakGlassStatus): 'warning' | 'danger' | 'outline' | 'secondary' {
  if (status === 'ACTIVE') return 'danger';
  if (status === 'PENDING_APPROVAL') return 'warning';
  if (status === 'REVOKED') return 'secondary';
  return 'outline';
}

export function BreakGlassPage() {
  const { user, hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canRequest = hasPermission('user.update');
  const canApproveOrRevoke = hasPermission('role.update');

  const [statusFilter, setStatusFilter] = useState('');
  const [requestOpen, setRequestOpen] = useState(false);
  const [incidentTicket, setIncidentTicket] = useState('');
  const [targetScope, setTargetScope] = useState('');
  const [durationHours, setDurationHours] = useState('2');
  const [reason, setReason] = useState('');

  const [revokeTarget, setRevokeTarget] = useState<BreakGlassSessionItem | null>(null);

  const queryString = buildQueryString({ status: statusFilter || undefined });

  const sessionsQuery = useQuery({
    queryKey: ['security', 'break-glass', statusFilter],
    queryFn: async () =>
      (await apiRequest<BreakGlassSessionItem[]>(`/security/break-glass${queryString}`)).data,
  });

  const requestMutation = useMutation({
    mutationFn: async () =>
      apiRequest<BreakGlassSessionItem>('/security/break-glass', {
        method: 'POST',
        body: {
          incident_ticket: incidentTicket.trim(),
          target_scope: targetScope.trim(),
          duration_hours: Number(durationHours),
          reason: reason.trim(),
        },
      }),
    onSuccess: () => {
      notifySuccess(
        'Break-glass request submitted',
        'Awaiting Tenant Administrator approval (maker-checker BL-39-07).'
      );
      setRequestOpen(false);
      setIncidentTicket('');
      setTargetScope('');
      setDurationHours('2');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'break-glass'] });
    },
    onError: (err) => {
      notifyError('Break-glass request failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest<BreakGlassSessionItem>(`/security/break-glass/${id}/approve`, {
        method: 'PATCH',
      }),
    onSuccess: () => {
      notifySuccess(
        'Break-glass session activated',
        'Time-limited emergency access is live; all actions are specially tagged.'
      );
      void queryClient.invalidateQueries({ queryKey: ['security', 'break-glass'] });
    },
    onError: (err) => {
      notifyError('Approval blocked', err instanceof ApiError ? err.message : undefined);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest<BreakGlassSessionItem>(`/security/break-glass/${id}/revoke`, {
        method: 'PATCH',
        body: { revoke_reason: 'Manually revoked via Break-Glass Console' },
      }),
    onSuccess: () => {
      notifySuccess('Break-glass access revoked');
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['security', 'break-glass'] });
    },
    onError: (err) => {
      notifyError('Revocation failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const columns: ColumnDef<BreakGlassSessionItem>[] = [
    {
      key: 'incident',
      header: 'Incident & Audit Tag',
      render: (row) => (
        <div className="space-y-1">
          <p className="font-mono text-xs font-semibold text-slate-900">{row.incident_ticket}</p>
          <Badge variant="outline" className="font-mono text-[10px]">
            {row.audit_tag}
          </Badge>
        </div>
      ),
    },
    {
      key: 'requester',
      header: 'Requester & Target Scope',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.requester_name}</p>
          <p className="text-xs text-slate-600">{row.target_scope}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{row.reason}</p>
        </div>
      ),
    },
    {
      key: 'window',
      header: 'Duration & Expiry',
      render: (row) => (
        <div className="text-xs tabular-nums">
          <p className="font-semibold text-slate-800">{row.duration_hours} hour(s)</p>
          <p className="text-slate-500">
            {row.expires_at ? `Expires ${formatDateTimeDMY(row.expires_at)}` : 'Not yet active'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="space-y-0.5">
          <Badge variant={breakGlassVariant(row.status)}>{row.status}</Badge>
          {row.approver_name ? (
            <p className="text-[11px] text-slate-500">Approved by {row.approver_name}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => {
        if (!canApproveOrRevoke) return null;
        if (row.status === 'PENDING_APPROVAL') {
          const isSelf = row.requester_id === user?.id;
          return (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSelf || approveMutation.isPending}
              title={
                isSelf
                  ? 'Maker-checker rule (BL-39-06/07): requester cannot approve their own request'
                  : 'Approve break-glass access'
              }
              onClick={() => approveMutation.mutate(row.id)}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Approve
            </Button>
          );
        }
        if (row.status === 'ACTIVE') {
          return (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => setRevokeTarget(row)}
            >
              <XCircle className="h-3.5 w-3.5" />
              Revoke Now
            </Button>
          );
        }
        return <span className="text-xs text-slate-400">{row.revoke_reason ?? 'Closed'}</span>;
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Emergency Break-Glass Access"
        description="Time-limited emergency elevation requiring tenant maker-checker approval. All actions are specially tagged in Audit Logs (BL-39-07)."
        actions={
          canRequest ? (
            <Button type="button" onClick={() => setRequestOpen(true)}>
              <Plus className="h-4 w-4" />
              Request Break-Glass
            </Button>
          ) : null
        }
      />

      <FilterPanel hasActiveFilters={Boolean(statusFilter)} onReset={() => setStatusFilter('')}>
        <SearchableSelect
          ariaLabel="Filter by break-glass status"
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[180px]"
          options={[
            { label: 'Pending Approval', value: 'PENDING_APPROVAL' },
            { label: 'Active', value: 'ACTIVE' },
            { label: 'Expired', value: 'EXPIRED' },
            { label: 'Revoked', value: 'REVOKED' },
          ]}
        />
      </FilterPanel>

      {sessionsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading break-glass sessions..." />
      ) : sessionsQuery.isError ? (
        <ErrorState onRetry={() => void sessionsQuery.refetch()} />
      ) : !sessionsQuery.data?.length ? (
        <EmptyState
          title="No break-glass sessions recorded"
          description="Emergency access requests require an incident ticket and tenant approval."
        />
      ) : (
        <DataTable columns={columns} data={sessionsQuery.data} rowKey={(r) => r.id} />
      )}

      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Emergency Break-Glass Access</DialogTitle>
            <DialogDescription>
              Access is time-limited and requires approval from another Tenant Administrator.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              requestMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Incident Ticket ID" htmlFor="bg-ticket" required>
              <Input
                id="bg-ticket"
                placeholder="INC-2026-5012"
                value={incidentTicket}
                onChange={(e) => setIncidentTicket(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Target Scope / Module" htmlFor="bg-scope" required>
              <Input
                id="bg-scope"
                placeholder="Payroll Lock Override / Production Auth Recovery"
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Duration (Hours, max 8)" htmlFor="bg-duration" required>
              <Input
                id="bg-duration"
                type="number"
                min={1}
                max={8}
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Emergency Justification" htmlFor="bg-reason" required>
              <Input
                id="bg-reason"
                placeholder="Explain why standard RBAC elevation is insufficient..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRequestOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  requestMutation.isPending ||
                  !incidentTicket.trim() ||
                  !targetScope.trim() ||
                  !reason.trim()
                }
              >
                {requestMutation.isPending ? 'Submitting...' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => !open && setRevokeTarget(null)}
        title="Revoke Break-Glass Access"
        description={
          revokeTarget
            ? `Immediately terminate emergency session ${revokeTarget.incident_ticket} for ${revokeTarget.requester_name}?`
            : ''
        }
        confirmLabel="Revoke Immediately"
        variant="destructive"
        isPending={revokeMutation.isPending}
        onConfirm={() => revokeTarget && revokeMutation.mutate(revokeTarget.id)}
      />
    </div>
  );
}

export default BreakGlassPage;
