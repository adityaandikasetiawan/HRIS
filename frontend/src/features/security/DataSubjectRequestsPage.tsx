import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { DataSubjectRequestItem, DsarRequestType, DsarStatus } from '@/types/api';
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

function dsarStatusVariant(status: DsarStatus): 'warning' | 'info' | 'success' | 'danger' {
  if (status === 'COMPLETED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'IN_REVIEW') return 'info';
  return 'warning';
}

export function DataSubjectRequestsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('user.update');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [subjectName, setSubjectName] = useState('');
  const [subjectEmail, setSubjectEmail] = useState('');
  const [employeeNumber, setEmployeeNumber] = useState('');
  const [requestType, setRequestType] = useState<DsarRequestType>('ACCESS');
  const [reason, setReason] = useState('');

  const [processTarget, setProcessTarget] = useState<DataSubjectRequestItem | null>(null);
  const [nextStatus, setNextStatus] = useState<DsarStatus>('IN_REVIEW');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const queryString = buildQueryString({
    search,
    status: statusFilter || undefined,
    request_type: typeFilter || undefined,
  });

  const dsarQuery = useQuery({
    queryKey: ['security', 'dsar', search, statusFilter, typeFilter],
    queryFn: async () =>
      (await apiRequest<DataSubjectRequestItem[]>(`/security/dsar${queryString}`)).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      apiRequest<DataSubjectRequestItem>('/security/dsar', {
        method: 'POST',
        body: {
          subject_name: subjectName.trim(),
          subject_email: subjectEmail.trim(),
          employee_number: employeeNumber.trim() || undefined,
          request_type: requestType,
          reason: reason.trim(),
        },
      }),
    onSuccess: () => {
      notifySuccess('Data subject request registered');
      setCreateOpen(false);
      setSubjectName('');
      setSubjectEmail('');
      setEmployeeNumber('');
      setRequestType('ACCESS');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'dsar'] });
    },
    onError: (err) => {
      notifyError('Failed to register request', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      notes,
    }: {
      id: string;
      status: DsarStatus;
      notes: string;
    }) =>
      apiRequest<DataSubjectRequestItem>(`/security/dsar/${id}/status`, {
        method: 'PATCH',
        body: { status, resolution_notes: notes },
      }),
    onSuccess: () => {
      notifySuccess('DSAR status updated');
      setProcessTarget(null);
      setResolutionNotes('');
      void queryClient.invalidateQueries({ queryKey: ['security', 'dsar'] });
    },
    onError: (err) => {
      notifyError('Failed to update DSAR', err instanceof ApiError ? err.message : undefined);
    },
  });

  const columns: ColumnDef<DataSubjectRequestItem>[] = [
    {
      key: 'code',
      header: 'Request',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-slate-900">{row.request_code}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            SLA Due {formatDateDMY(row.sla_due_date)}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Data Subject',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.subject_name}</p>
          <p className="text-xs text-slate-500">
            {row.subject_email}
            {row.employee_number ? ` · ${row.employee_number}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Right Exercised',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{row.request_type}</Badge>
          {row.legal_hold_blocked ? (
            <Badge variant="danger" className="gap-1">
              <Lock className="h-3 w-3" />
              Legal Hold
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={dsarStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) =>
        canManage && row.status !== 'COMPLETED' && row.status !== 'REJECTED' ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setProcessTarget(row);
              setNextStatus(row.status === 'SUBMITTED' ? 'IN_REVIEW' : 'COMPLETED');
              setResolutionNotes(row.resolution_notes ?? '');
            }}
          >
            Process
          </Button>
        ) : (
          <span className="text-xs text-slate-400">{row.handler_name ?? '-'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Subject Requests (DSAR)"
        description="Track and fulfill personal data access, rectification, portability, and erasure requests under UU PDP."
        actions={
          canManage ? (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Log Request
            </Button>
          ) : null
        }
      />

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter || typeFilter)}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setTypeFilter('');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search code, name, or email..."
        />
        <SearchableSelect
          ariaLabel="Filter by request type"
          value={typeFilter}
          onChange={setTypeFilter}
          placeholder="All Types"
          searchPlaceholder="Search type..."
          allowClear
          className="min-w-[160px]"
          options={[
            { label: 'Access', value: 'ACCESS' },
            { label: 'Rectification', value: 'RECTIFICATION' },
            { label: 'Erasure', value: 'ERASURE' },
            { label: 'Portability', value: 'PORTABILITY' },
          ]}
        />
        <SearchableSelect
          ariaLabel="Filter by status"
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={[
            { label: 'Submitted', value: 'SUBMITTED' },
            { label: 'In Review', value: 'IN_REVIEW' },
            { label: 'Completed', value: 'COMPLETED' },
            { label: 'Rejected', value: 'REJECTED' },
          ]}
        />
      </FilterPanel>

      {dsarQuery.isLoading ? (
        <LoadingState variant="table" label="Loading data subject requests..." />
      ) : dsarQuery.isError ? (
        <ErrorState onRetry={() => void dsarQuery.refetch()} />
      ) : !dsarQuery.data?.length ? (
        <EmptyState
          title="No data subject requests"
          description="All incoming privacy rights requests will appear here with SLA tracking."
        />
      ) : (
        <DataTable columns={columns} data={dsarQuery.data} rowKey={(r) => r.id} />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Data Subject Request</DialogTitle>
            <DialogDescription>
              Log a privacy right request with automatic 14-day SLA tracking.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Subject Full Name" htmlFor="dsar-name" required>
              <Input
                id="dsar-name"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Subject Email" htmlFor="dsar-email" required>
              <Input
                id="dsar-email"
                type="email"
                value={subjectEmail}
                onChange={(e) => setSubjectEmail(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Employee Number (Optional)" htmlFor="dsar-emp">
              <Input
                id="dsar-emp"
                placeholder="EMP-2024-002"
                value={employeeNumber}
                onChange={(e) => setEmployeeNumber(e.target.value)}
              />
            </FormField>
            <FormField label="Request Type" htmlFor="dsar-type" required>
              <select
                id="dsar-type"
                value={requestType}
                onChange={(e) => setRequestType(e.target.value as DsarRequestType)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="ACCESS">ACCESS — Data Copy</option>
                <option value="RECTIFICATION">RECTIFICATION — Data Correction</option>
                <option value="ERASURE">ERASURE — Right to Delete</option>
                <option value="PORTABILITY">PORTABILITY — Machine-Readable Export</option>
              </select>
            </FormField>
            <FormField label="Request Details / Reason" htmlFor="dsar-reason" required>
              <Input
                id="dsar-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending ||
                  !subjectName.trim() ||
                  !subjectEmail.trim() ||
                  !reason.trim()
                }
              >
                {createMutation.isPending ? 'Submitting...' : 'Register Request'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(processTarget)}
        onOpenChange={(open) => !open && setProcessTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Process DSAR {processTarget?.request_code}</DialogTitle>
            <DialogDescription>
              {processTarget
                ? `${processTarget.subject_name} · ${processTarget.request_type}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!processTarget) return;
              updateStatusMutation.mutate({
                id: processTarget.id,
                status: nextStatus,
                notes: resolutionNotes,
              });
            }}
            className="space-y-4"
          >
            {processTarget?.legal_hold_blocked ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                <p className="font-semibold">Legal Hold Active (BL-39-08)</p>
                <p className="mt-0.5">
                  Completion of an Erasure request is blocked until the active Legal Hold is lifted
                  on the corresponding retention policy.
                </p>
              </div>
            ) : null}

            <FormField label="Target Status" htmlFor="dsar-next-status" required>
              <select
                id="dsar-next-status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as DsarStatus)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="IN_REVIEW">IN_REVIEW</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </FormField>

            <FormField label="Resolution / Handling Notes" htmlFor="dsar-notes" required>
              <Input
                id="dsar-notes"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                required
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProcessTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateStatusMutation.isPending || !resolutionNotes.trim()}
              >
                {updateStatusMutation.isPending ? 'Updating...' : 'Save Status'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default DataSubjectRequestsPage;
