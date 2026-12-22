import * as React from 'react';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Power, Trash2 } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import type { PaginationMeta } from '@/types/api';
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
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export interface OrgRecordBase {
  id: string;
  is_active: boolean;
}

interface OrgCrudPageProps<T extends OrgRecordBase> {
  title: string;
  description: string;
  entityLabel: string;
  endpoint: string;
  queryKeyBase: string;
  defaultSortBy: string;
  columns: ColumnDef<T>[];
  topContent?: React.ReactNode;
  extraFilters?: React.ReactNode;
  extraQueryParams?: Record<string, string | undefined>;
  hasExtraFilters?: boolean;
  onResetExtraFilters?: () => void;
  getRecordName: (item: T) => string;
  renderForm: (props: {
    editingItem: T | null;
    onSuccess: () => void;
    onCancel: () => void;
  }) => React.ReactNode;
}

export function OrgCrudPage<T extends OrgRecordBase>({
  title,
  description,
  entityLabel,
  endpoint,
  queryKeyBase,
  defaultSortBy,
  columns,
  topContent,
  extraFilters,
  extraQueryParams,
  hasExtraFilters = false,
  onResetExtraFilters,
  getRecordName,
  renderForm,
}: OrgCrudPageProps<T>) {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('organization.create');
  const canUpdate = hasPermission('organization.update');
  const canDelete = hasPermission('organization.delete');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState(defaultSortBy);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const extraQueryKey = JSON.stringify(extraQueryParams ?? {});
  useEffect(() => {
    setPage(1);
  }, [extraQueryKey]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [statusTarget, setStatusTarget] = useState<T | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<T | null>(null);

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    search,
    sort_by: sortBy,
    sort_dir: sortDir,
    is_active: statusFilter === '' ? undefined : statusFilter === 'true',
    ...extraQueryParams,
  });

  const listQuery = useQuery({
    queryKey: [queryKeyBase, page, perPage, search, statusFilter, sortBy, sortDir, extraQueryParams],
    queryFn: async () => apiRequest<T[]>(`${endpoint}${queryString}`),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      apiRequest(`${endpoint}/${id}/status`, { method: 'PATCH', body: { is_active } }),
    onSuccess: () => {
      notifySuccess(`${entityLabel} status updated`);
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: [queryKeyBase] });
    },
    onError: (err) => {
      notifyError('Status update failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest(`${endpoint}/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess(`${entityLabel} deleted`);
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: [queryKeyBase] });
    },
    onError: (err) => {
      notifyError('Delete blocked', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleSortChange = (key: string) => {
    setPage(1);
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const fullColumns: ColumnDef<T>[] = [
    ...columns,
    {
      key: 'is_active',
      header: 'Status',
      sortKey: 'is_active',
      render: (row) => <StatusBadge status={row.is_active} />,
    },
    ...(canUpdate || canDelete
      ? [
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right',
            render: (row: T) => (
              <div className="flex justify-end gap-1">
                {canUpdate ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                      onClick={() => {
                        setEditingItem(row);
                        setFormOpen(true);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={
                        row.is_active
                          ? 'text-slate-500 hover:bg-amber-50 hover:text-amber-700'
                          : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                      }
                      onClick={() => setStatusTarget(row)}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {row.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </>
                ) : null}
                {canDelete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => setDeleteTarget(row)}
                    aria-label={`Delete ${getRecordName(row)}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ];

  const meta: PaginationMeta | null | undefined = listQuery.data?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description={description}
        actions={
          canCreate ? (
            <Button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New {entityLabel}
            </Button>
          ) : null
        }
      />

      {topContent}

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter || hasExtraFilters)}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          onResetExtraFilters?.();
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder={`Search ${entityLabel.toLowerCase()}...`}
        />
        <SearchableSelect
          ariaLabel="Filter by status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[155px]"
          options={[
            { label: 'Active', value: 'true' },
            { label: 'Inactive', value: 'false' },
          ]}
        />
        {extraFilters}
      </FilterPanel>

      {listQuery.isLoading ? (
        <LoadingState variant="table" label={`Loading ${title.toLowerCase()}...`} />
      ) : listQuery.isError ? (
        <ErrorState onRetry={() => void listQuery.refetch()} />
      ) : !listQuery.data?.data.length ? (
        <EmptyState title={`No ${title.toLowerCase()} found`} />
      ) : (
        <>
          <DataTable
            columns={fullColumns}
            data={listQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {meta ? (
            <Pagination
              meta={meta}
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

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? `Edit ${entityLabel}` : `Create ${entityLabel}`}
            </DialogTitle>
            <DialogDescription>
              Business codes must be unique across active organization records.
            </DialogDescription>
          </DialogHeader>
          {renderForm({
            editingItem,
            onSuccess: () => {
              setFormOpen(false);
              setEditingItem(null);
              void queryClient.invalidateQueries({ queryKey: [queryKeyBase] });
            },
            onCancel: () => {
              setFormOpen(false);
              setEditingItem(null);
            },
          })}
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={statusTarget?.is_active ? `Deactivate ${entityLabel}` : `Activate ${entityLabel}`}
        description={statusTarget ? `Change status for "${getRecordName(statusTarget)}"?` : ''}
        confirmLabel={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'destructive' : 'default'}
        isPending={statusMutation.isPending}
        onConfirm={() =>
          statusTarget &&
          statusMutation.mutate({ id: statusTarget.id, is_active: !statusTarget.is_active })
        }
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${entityLabel}`}
        description={
          deleteTarget
            ? `Delete "${getRecordName(deleteTarget)}"? Records referenced by employees cannot be deleted and must be deactivated instead.`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </div>
  );
}
