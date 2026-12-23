import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Lock, Plus } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateTimeDMY } from '@/lib/utils';
import type { RetentionAction, RetentionPolicyItem, RetentionSchedule } from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchInput,
  StatusBadge,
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

export function RetentionPoliciesPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('role.update');

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RetentionPolicyItem | null>(null);

  const [policyCode, setPolicyCode] = useState('');
  const [dataCategory, setDataCategory] = useState('');
  const [retentionMonths, setRetentionMonths] = useState('60');
  const [action, setAction] = useState<RetentionAction>('ARCHIVE');
  const [schedule, setSchedule] = useState<RetentionSchedule>('MONTHLY');
  const [legalBasis, setLegalBasis] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [legalHold, setLegalHold] = useState(false);
  const [legalHoldReason, setLegalHoldReason] = useState('');

  const queryString = buildQueryString({ search });

  const policiesQuery = useQuery({
    queryKey: ['security', 'retention-policies', search],
    queryFn: async () =>
      (await apiRequest<RetentionPolicyItem[]>(`/security/retention-policies${queryString}`)).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest<RetentionPolicyItem>('/security/retention-policies', {
        method: 'POST',
        body: {
          policy_code: policyCode.trim(),
          data_category: dataCategory.trim(),
          retention_months: Number(retentionMonths),
          action,
          schedule,
          legal_basis: legalBasis.trim(),
        },
      }),
    onSuccess: () => {
      notifySuccess('Retention policy created');
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['security', 'retention-policies'] });
    },
    onError: (err) => {
      notifyError('Failed to create policy', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editTarget) return;
      return apiRequest<RetentionPolicyItem>(`/security/retention-policies/${editTarget.id}`, {
        method: 'PUT',
        body: {
          data_category: dataCategory.trim(),
          retention_months: Number(retentionMonths),
          action,
          schedule,
          legal_basis: legalBasis.trim(),
          is_active: isActive,
          legal_hold: legalHold,
          legal_hold_reason: legalHold ? legalHoldReason.trim() : null,
        },
      });
    },
    onSuccess: () => {
      notifySuccess('Retention policy updated');
      setEditTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['security', 'retention-policies'] });
    },
    onError: (err) => {
      notifyError('Failed to update policy', err instanceof ApiError ? err.message : undefined);
    },
  });

  const openCreate = () => {
    setPolicyCode('');
    setDataCategory('');
    setRetentionMonths('60');
    setAction('ARCHIVE');
    setSchedule('MONTHLY');
    setLegalBasis('');
    setCreateOpen(true);
  };

  const openEdit = (row: RetentionPolicyItem) => {
    setEditTarget(row);
    setPolicyCode(row.policy_code);
    setDataCategory(row.data_category);
    setRetentionMonths(String(row.retention_months));
    setAction(row.action);
    setSchedule(row.schedule);
    setLegalBasis(row.legal_basis);
    setIsActive(row.is_active);
    setLegalHold(row.legal_hold);
    setLegalHoldReason(row.legal_hold_reason ?? '');
  };

  const columns: ColumnDef<RetentionPolicyItem>[] = [
    {
      key: 'category',
      header: 'Data Category',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.data_category}</p>
          <p className="font-mono text-xs text-slate-500">{row.policy_code}</p>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Retention & Action',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold tabular-nums text-slate-900">
            {row.retention_months} months
          </span>
          <Badge variant={row.action === 'PURGE' ? 'danger' : 'info'}>{row.action}</Badge>
          <Badge variant="outline">{row.schedule}</Badge>
        </div>
      ),
    },
    {
      key: 'legal',
      header: 'Legal Basis & Hold',
      render: (row) => (
        <div className="space-y-1 text-xs">
          <p className="text-slate-600">{row.legal_basis}</p>
          {row.legal_hold ? (
            <div className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
              <Lock className="h-3 w-3" />
              Legal Hold: {row.legal_hold_reason ?? 'Deletion suspended'}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'next_run',
      header: 'Scheduled Job',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
          {row.legal_hold
            ? 'Paused (Legal Hold)'
            : row.next_run_at
              ? formatDateTimeDMY(row.next_run_at)
              : '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) =>
        canManage ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Edit2 className="h-3.5 w-3.5" />
            Configure
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Retention Policies"
        description="Configure scheduled archive, anonymization, and purge jobs. Legal holds suspend scheduled deletion (BL-39-08)."
        actions={
          canManage ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Policy
            </Button>
          ) : null
        }
      />

      <FilterPanel hasActiveFilters={Boolean(search)} onReset={() => setSearch('')}>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search category, code, or legal basis..."
        />
      </FilterPanel>

      {policiesQuery.isLoading ? (
        <LoadingState variant="table" label="Loading retention policies..." />
      ) : policiesQuery.isError ? (
        <ErrorState onRetry={() => void policiesQuery.refetch()} />
      ) : !policiesQuery.data?.length ? (
        <EmptyState
          title="No retention policies configured"
          description="Define data lifecycle rules to comply with UU PDP and labor regulations."
        />
      ) : (
        <DataTable columns={columns} data={policiesQuery.data} rowKey={(r) => r.id} />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Retention Policy</DialogTitle>
            <DialogDescription>
              Define automated retention duration and post-retention action.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Policy Code" htmlFor="ret-code" required>
              <Input
                id="ret-code"
                placeholder="RET-ATTENDANCE"
                value={policyCode}
                onChange={(e) => setPolicyCode(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Data Category" htmlFor="ret-cat" required>
              <Input
                id="ret-cat"
                placeholder="Daily Attendance & Geofence Logs"
                value={dataCategory}
                onChange={(e) => setDataCategory(e.target.value)}
                required
              />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Retention (Months)" htmlFor="ret-months" required>
                <Input
                  id="ret-months"
                  type="number"
                  min={1}
                  value={retentionMonths}
                  onChange={(e) => setRetentionMonths(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Post-Retention Action" htmlFor="ret-action" required>
                <select
                  id="ret-action"
                  value={action}
                  onChange={(e) => setAction(e.target.value as RetentionAction)}
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="ARCHIVE">ARCHIVE</option>
                  <option value="ANONYMIZE">ANONYMIZE</option>
                  <option value="PURGE">PURGE</option>
                </select>
              </FormField>
            </div>
            <FormField label="Job Schedule" htmlFor="ret-schedule" required>
              <select
                id="ret-schedule"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value as RetentionSchedule)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="DAILY">DAILY</option>
                <option value="WEEKLY">WEEKLY</option>
                <option value="MONTHLY">MONTHLY</option>
              </select>
            </FormField>
            <FormField label="Legal Basis" htmlFor="ret-legal" required>
              <Input
                id="ret-legal"
                placeholder="UU PDP No. 27/2022"
                value={legalBasis}
                onChange={(e) => setLegalBasis(e.target.value)}
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Policy'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure Policy {editTarget?.policy_code}</DialogTitle>
            <DialogDescription>
              Update retention schedule or place a Legal Hold to suspend automated deletion.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Data Category" htmlFor="edit-ret-cat" required>
              <Input
                id="edit-ret-cat"
                value={dataCategory}
                onChange={(e) => setDataCategory(e.target.value)}
                required
              />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Retention (Months)" htmlFor="edit-ret-months" required>
                <Input
                  id="edit-ret-months"
                  type="number"
                  min={1}
                  value={retentionMonths}
                  onChange={(e) => setRetentionMonths(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Action" htmlFor="edit-ret-action" required>
                <select
                  id="edit-ret-action"
                  value={action}
                  onChange={(e) => setAction(e.target.value as RetentionAction)}
                  className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="ARCHIVE">ARCHIVE</option>
                  <option value="ANONYMIZE">ANONYMIZE</option>
                  <option value="PURGE">PURGE</option>
                </select>
              </FormField>
            </div>
            <FormField label="Legal Basis" htmlFor="edit-ret-legal" required>
              <Input
                id="edit-ret-legal"
                value={legalBasis}
                onChange={(e) => setLegalBasis(e.target.value)}
                required
              />
            </FormField>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span>Policy Active</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 font-medium text-rose-700">
                <input
                  type="checkbox"
                  checked={legalHold}
                  onChange={(e) => setLegalHold(e.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
                <span>Enable Legal Hold (Suspend scheduled deletion/anonymization)</span>
              </label>
            </div>

            {legalHold ? (
              <FormField label="Legal Hold Reason" htmlFor="edit-legal-hold-reason" required>
                <Input
                  id="edit-legal-hold-reason"
                  placeholder="Case / Audit reference number..."
                  value={legalHoldReason}
                  onChange={(e) => setLegalHoldReason(e.target.value)}
                  required
                />
              </FormField>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default RetentionPoliciesPage;
