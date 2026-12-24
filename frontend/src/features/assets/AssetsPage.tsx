import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Download,
  Edit2,
  History,
  Laptop,
  Plus,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import type {
  AssetCondition,
  AssetItem,
  EmployeeListItem,
} from '@/types/api';
import {
  ActionMenu,
  DataTable,
  DatePicker,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  MoneyInput,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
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

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Available', value: 'AVAILABLE' },
  { label: 'Assigned', value: 'ASSIGNED' },
  { label: 'Maintenance', value: 'MAINTENANCE' },
  { label: 'Retired', value: 'RETIRED' },
];

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

const createAssetSchema = z.object({
  asset_code: z.string().min(2, 'Asset code is required').max(50),
  asset_name: z.string().min(2, 'Asset name is required').max(150),
  category: z.string().min(1, 'Category is required'),
  serial_number: z.string().optional(),
  brand_model: z.string().optional(),
  purchase_date: z.string().optional(),
  purchase_value: z.coerce.number().min(0, 'Must be 0 or greater'),
  condition: z.string().min(1, 'Condition is required'),
  notes: z.string().optional(),
});

const editAssetSchema = z.object({
  asset_name: z.string().min(2, 'Asset name is required').max(150),
  category: z.enum(['LAPTOP', 'MONITOR', 'MOBILE', 'VEHICLE', 'FURNITURE', 'OTHER']),
  serial_number: z.string().optional(),
  brand_model: z.string().optional(),
  purchase_value: z.coerce.number().min(0, 'Must be 0 or greater'),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'DAMAGED']),
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED']),
  notes: z.string().optional(),
});

type CreateAssetValues = z.infer<typeof createAssetSchema>;
type EditAssetValues = z.infer<typeof editAssetSchema>;

export function AssetsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('asset.create');
  const canUpdate = hasPermission('asset.update');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('asset_code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AssetItem | null>(null);
  const [assignTarget, setAssignTarget] = useState<AssetItem | null>(null);
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [assignDate, setAssignDate] = useState('');
  const [assignNotes, setAssignNotes] = useState('');

  const [returnTarget, setReturnTarget] = useState<AssetItem | null>(null);
  const [returnCondition, setReturnCondition] = useState<AssetCondition>('GOOD');
  const [returnNotes, setReturnNotes] = useState('');

  const filterParams = {
    search,
    status: statusFilter || undefined,
    category: categoryFilter || undefined,
  };

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_dir: sortDir,
    ...filterParams,
  });

  const assetsQuery = useQuery({
    queryKey: ['assets', 'list', page, perPage, sortBy, sortDir, filterParams],
    queryFn: async () => apiRequest<AssetItem[]>(`/assets${queryString}`),
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'asset-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
    enabled: canUpdate,
  });

  const invalidateAssets = async () => {
    await queryClient.invalidateQueries({ queryKey: ['assets'] });
  };

  const createForm = useForm<CreateAssetValues>({
    resolver: zodResolver(createAssetSchema),
    defaultValues: {
      asset_code: '',
      asset_name: '',
      category: '',
      serial_number: '',
      brand_model: '',
      purchase_date: '',
      purchase_value: 0,
      condition: '',
      notes: '',
    },
  });

  const editForm = useForm<EditAssetValues>({
    resolver: zodResolver(editAssetSchema),
    defaultValues: {
      asset_name: '',
      category: 'LAPTOP',
      serial_number: '',
      brand_model: '',
      purchase_value: 0,
      condition: 'GOOD',
      status: 'AVAILABLE',
      notes: '',
    },
  });

  const onCreateSubmit = async (values: CreateAssetValues) => {
    try {
      await apiRequest('/assets', { method: 'POST', body: values });
      notifySuccess('Asset registered');
      setCreateOpen(false);
      createForm.reset();
      await invalidateAssets();
    } catch (err) {
      notifyError('Failed to register asset', err instanceof ApiError ? err.message : undefined);
    }
  };

  const onEditSubmit = async (values: EditAssetValues) => {
    if (!editTarget) return;
    try {
      await apiRequest(`/assets/${editTarget.id}`, { method: 'PUT', body: values });
      notifySuccess('Asset updated');
      setEditTarget(null);
      await invalidateAssets();
    } catch (err) {
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  const assignMutation = useMutation({
    mutationFn: async () => {
      if (!assignTarget || !assignEmployeeId) throw new Error('Employee is required');
      return apiRequest(`/assets/${assignTarget.id}/assign`, {
        method: 'POST',
        body: {
          employee_id: assignEmployeeId,
          assigned_date: assignDate,
          notes: assignNotes,
        },
      });
    },
    onSuccess: async () => {
      notifySuccess('Asset assigned to employee');
      setAssignTarget(null);
      setAssignEmployeeId('');
      setAssignNotes('');
      await invalidateAssets();
    },
    onError: (err) => {
      notifyError('Assignment failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const returnMutation = useMutation({
    mutationFn: async () => {
      if (!returnTarget) return;
      return apiRequest(`/assets/${returnTarget.id}/return`, {
        method: 'POST',
        body: { condition: returnCondition, notes: returnNotes },
      });
    },
    onSuccess: async () => {
      notifySuccess('Asset returned to inventory');
      setReturnTarget(null);
      setReturnNotes('');
      await invalidateAssets();
    },
    onError: (err) => {
      notifyError('Return failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleExport = async () => {
    try {
      await apiDownload(`/assets/export${buildQueryString(filterParams)}`, 'assets.xlsx');
      notifySuccess('Assets exported');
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

  const columns: ColumnDef<AssetItem>[] = [
    {
      key: 'asset_code',
      header: 'Asset',
      sortKey: 'asset_code',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Laptop className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{r.asset_name}</p>
            <p className="truncate text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">{r.asset_code}</span>
              {r.serial_number ? ` · SN: ${r.serial_number}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (r) => <StatusBadge status={r.category} />,
    },
    {
      key: 'assigned_to',
      header: 'Assigned To',
      render: (r) =>
        r.assigned_to_id && r.assigned_to_name ? (
          <div className="flex items-center gap-2.5">
            <UserAvatar name={r.assigned_to_name} size="xs" />
            <div className="min-w-0 text-xs">
              <Link
                to={`/employees/${r.assigned_to_id}`}
                className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
              >
                {r.assigned_to_name}
              </Link>
              <p className="truncate text-slate-500">
                <span className="font-mono">{r.assigned_to_number}</span> · {r.assigned_department_name}
              </p>
            </div>
          </div>
        ) : (
          <span className="text-xs italic text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'purchase_value',
      header: 'Value',
      sortKey: 'purchase_value',
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
          {formatIdr(r.purchase_value)}
        </span>
      ),
    },
    {
      key: 'condition',
      header: 'Condition',
      render: (r) => <StatusBadge status={r.condition} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r: AssetItem) => (
        <ActionMenu
          ariaLabel={`Actions for ${r.asset_code}`}
          items={[
            {
              label: 'History',
              icon: <History className="h-3.5 w-3.5" />,
              to: `/inventory/${r.id}/history`,
            },
            {
              label: 'Assign',
              icon: <UserPlus className="h-3.5 w-3.5" />,
              tone: 'primary',
              hidden: !(canUpdate && r.status === 'AVAILABLE'),
              onClick: () => {
                setAssignEmployeeId('');
                setAssignDate('');
                setAssignNotes('');
                setAssignTarget(r);
              },
            },
            {
              label: 'Return',
              icon: <RotateCcw className="h-3.5 w-3.5" />,
              tone: 'warning',
              hidden: !(canUpdate && r.status === 'ASSIGNED'),
              onClick: () => {
                setReturnCondition(r.condition);
                setReturnNotes('');
                setReturnTarget(r);
              },
            },
            {
              label: 'Edit',
              icon: <Edit2 className="h-3.5 w-3.5" />,
              hidden: !canUpdate,
              onClick: () => {
                setEditTarget(r);
                editForm.reset({
                  asset_name: r.asset_name,
                  category: r.category,
                  serial_number: r.serial_number ?? '',
                  brand_model: r.brand_model ?? '',
                  purchase_value: r.purchase_value,
                  condition: r.condition,
                  status: r.status,
                  notes: r.notes ?? '',
                });
              },
            },
          ]}
        />
      ),
    },
  ];

  const hasFilters = Boolean(search || statusFilter || categoryFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Track company hardware, equipment assignments, item conditions, and returns."
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export
            </Button>
            {canCreate ? (
              <Button
                type="button"
                onClick={() => {
                  createForm.reset({
                    asset_code: '',
                    asset_name: '',
                    category: '',
                    serial_number: '',
                    brand_model: '',
                    purchase_date: '',
                    purchase_value: 0,
                    condition: '',
                    notes: '',
                  });
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Asset
              </Button>
            ) : null}
          </>
        }
      />

      {/* Filters */}
      <FilterPanel
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setCategoryFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search code, name, SN, or assignee..."
        />
        <SearchableSelect
          ariaLabel="Filter by asset status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          placeholder="All Statuses"
          searchPlaceholder="Search status..."
          allowClear
          className="min-w-[160px]"
          options={STATUS_OPTIONS.filter((o) => o.value !== '')}
        />
        <SearchableSelect
          ariaLabel="Filter by category"
          value={categoryFilter}
          onChange={(val) => {
            setCategoryFilter(val);
            setPage(1);
          }}
          placeholder="All Categories"
          searchPlaceholder="Search category..."
          allowClear
          className="min-w-[165px]"
          options={[
            { value: 'LAPTOP', label: 'Laptop' },
            { value: 'MONITOR', label: 'Monitor' },
            { value: 'MOBILE', label: 'Mobile' },
            { value: 'VEHICLE', label: 'Vehicle' },
            { value: 'FURNITURE', label: 'Furniture' },
            { value: 'OTHER', label: 'Other' },
          ]}
        />
      </FilterPanel>

      {assetsQuery.isLoading ? (
        <LoadingState variant="table" label="Loading inventory assets..." />
      ) : assetsQuery.isError ? (
        <ErrorState onRetry={() => void assetsQuery.refetch()} />
      ) : !assetsQuery.data?.data.length ? (
        <EmptyState
          title="No assets found"
          description="Register a new asset or adjust your active filters."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={assetsQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {assetsQuery.data.meta ? (
            <Pagination
              meta={assetsQuery.data.meta}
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

      {/* Add Asset Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Register New Asset</DialogTitle>
            <DialogDescription>Add hardware or equipment to company inventory.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                label="Asset Code"
                htmlFor="ast-code"
                error={createForm.formState.errors.asset_code?.message}
                required
              >
                <Input id="ast-code" placeholder="AST-LPT-004" {...createForm.register('asset_code')} />
              </FormField>
              <FormField label="Category" htmlFor="ast-cat" required error={createForm.formState.errors.category?.message}>
                <SearchableSelect
                  id="ast-cat"
                  value={createForm.watch('category')}
                  onChange={(val) =>
                    createForm.setValue('category', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select category"
                  searchPlaceholder="Search category..."
                  options={[
                    { value: 'LAPTOP', label: 'Laptop' },
                    { value: 'MONITOR', label: 'Monitor' },
                    { value: 'MOBILE', label: 'Mobile' },
                    { value: 'VEHICLE', label: 'Vehicle' },
                    { value: 'FURNITURE', label: 'Furniture' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </FormField>
            </div>

            <FormField
              label="Asset Name"
              htmlFor="ast-name"
              error={createForm.formState.errors.asset_name?.message}
              required
            >
              <Input id="ast-name" placeholder="MacBook Pro 14 M3" {...createForm.register('asset_name')} />
            </FormField>

            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Serial Number" htmlFor="ast-sn">
                <Input id="ast-sn" placeholder="SN-123456" {...createForm.register('serial_number')} />
              </FormField>
              <FormField label="Brand / Model" htmlFor="ast-brand">
                <Input id="ast-brand" placeholder="Apple / Lenovo / Dell" {...createForm.register('brand_model')} />
              </FormField>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Purchase Date" htmlFor="ast-date">
                <DatePicker
                  id="ast-date"
                  value={createForm.watch('purchase_date') ?? ''}
                  onChange={(val) =>
                    createForm.setValue('purchase_date', val, { shouldValidate: true })
                  }
                  allowClear
                />
              </FormField>
              <FormField label="Value (IDR)" htmlFor="ast-val">
                <MoneyInput
                  id="ast-val"
                  value={createForm.watch('purchase_value')}
                  onChange={(num) =>
                    createForm.setValue('purchase_value', num, { shouldValidate: true })
                  }
                />
              </FormField>
              <FormField label="Condition" htmlFor="ast-cond" required error={createForm.formState.errors.condition?.message}>
                <SearchableSelect
                  id="ast-cond"
                  value={createForm.watch('condition')}
                  onChange={(val) =>
                    createForm.setValue('condition', val, {
                      shouldValidate: true,
                    })
                  }
                  placeholder="Select condition"
                  searchPlaceholder="Search condition..."
                  options={[
                    { value: 'NEW', label: 'New' },
                    { value: 'GOOD', label: 'Good' },
                    { value: 'FAIR', label: 'Fair' },
                    { value: 'DAMAGED', label: 'Damaged' },
                  ]}
                />
              </FormField>
            </div>

            <FormField label="Notes" htmlFor="ast-notes">
              <Input id="ast-notes" {...createForm.register('notes')} />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting}>
                {createForm.formState.isSubmitting ? 'Saving...' : 'Register Asset'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Asset Modal */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Asset — {editTarget?.asset_code}</DialogTitle>
            <DialogDescription>Update asset specifications, condition, or status.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <FormField
              label="Asset Name"
              htmlFor="edit-ast-name"
              error={editForm.formState.errors.asset_name?.message}
              required
            >
              <Input id="edit-ast-name" {...editForm.register('asset_name')} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Category" htmlFor="edit-ast-cat" required>
                <SearchableSelect
                  id="edit-ast-cat"
                  value={editForm.watch('category')}
                  onChange={(val) =>
                    editForm.setValue('category', val as AssetItem['category'], {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search category..."
                  options={[
                    { value: 'LAPTOP', label: 'Laptop' },
                    { value: 'MONITOR', label: 'Monitor' },
                    { value: 'MOBILE', label: 'Mobile' },
                    { value: 'VEHICLE', label: 'Vehicle' },
                    { value: 'FURNITURE', label: 'Furniture' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </FormField>
              <FormField label="Serial Number" htmlFor="edit-ast-sn">
                <Input id="edit-ast-sn" {...editForm.register('serial_number')} />
              </FormField>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField label="Value (IDR)" htmlFor="edit-ast-val">
                <MoneyInput
                  id="edit-ast-val"
                  value={editForm.watch('purchase_value')}
                  onChange={(num) =>
                    editForm.setValue('purchase_value', num, { shouldValidate: true })
                  }
                />
              </FormField>
              <FormField label="Condition" htmlFor="edit-ast-cond" required>
                <SearchableSelect
                  id="edit-ast-cond"
                  value={editForm.watch('condition')}
                  onChange={(val) =>
                    editForm.setValue('condition', val as AssetCondition, {
                      shouldValidate: true,
                    })
                  }
                  searchPlaceholder="Search condition..."
                  options={[
                    { value: 'NEW', label: 'New' },
                    { value: 'GOOD', label: 'Good' },
                    { value: 'FAIR', label: 'Fair' },
                    { value: 'DAMAGED', label: 'Damaged' },
                  ]}
                />
              </FormField>
              <FormField label="Status" htmlFor="edit-ast-status" required>
                <SearchableSelect
                  id="edit-ast-status"
                  value={editForm.watch('status')}
                  onChange={(val) =>
                    editForm.setValue('status', val as AssetItem['status'], {
                      shouldValidate: true,
                    })
                  }
                  disabled={editTarget?.status === 'ASSIGNED'}
                  searchPlaceholder="Search status..."
                  options={[
                    { value: 'AVAILABLE', label: 'Available' },
                    { value: 'ASSIGNED', label: 'Assigned' },
                    { value: 'MAINTENANCE', label: 'Maintenance' },
                    { value: 'RETIRED', label: 'Retired' },
                  ]}
                />
              </FormField>
            </div>
            <FormField label="Notes" htmlFor="edit-ast-notes">
              <Input id="edit-ast-notes" {...editForm.register('notes')} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Asset Modal */}
      <Dialog open={Boolean(assignTarget)} onOpenChange={(open) => !open && setAssignTarget(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Assign Asset</DialogTitle>
            <DialogDescription>
              {assignTarget ? `${assignTarget.asset_code} · ${assignTarget.asset_name}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Assign to Employee" htmlFor="assign-emp" required>
              <SearchableSelect
                id="assign-emp"
                value={assignEmployeeId}
                onChange={setAssignEmployeeId}
                placeholder="Select employee..."
                searchPlaceholder="Search employee name or ID..."
                options={(employeesQuery.data ?? []).map((emp) => ({
                  value: emp.id,
                  label: emp.full_name,
                  description: `${emp.employee_number} · ${emp.department_name}`,
                }))}
              />
            </FormField>
            <FormField label="Assignment Date" htmlFor="assign-date">
              <DatePicker
                id="assign-date"
                value={assignDate}
                onChange={setAssignDate}
                allowClear
              />
            </FormField>
            <FormField label="Handover Notes" htmlFor="assign-notes">
              <Input
                id="assign-notes"
                placeholder="e.g., Includes charger and sleeve"
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!assignEmployeeId || assignMutation.isPending}
              onClick={() => assignMutation.mutate()}
            >
              {assignMutation.isPending ? 'Assigning...' : 'Confirm Assignment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Asset Modal */}
      <Dialog open={Boolean(returnTarget)} onOpenChange={(open) => !open && setReturnTarget(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Return Asset to Inventory</DialogTitle>
            <DialogDescription>
              {returnTarget
                ? `${returnTarget.asset_code} · Held by ${returnTarget.assigned_to_name}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Return Condition" htmlFor="return-cond" required>
              <SearchableSelect
                id="return-cond"
                value={returnCondition}
                onChange={(val) => setReturnCondition(val as AssetCondition)}
                searchPlaceholder="Search condition..."
                options={[
                  { value: 'NEW', label: 'New' },
                  { value: 'GOOD', label: 'Good' },
                  { value: 'FAIR', label: 'Fair' },
                  { value: 'DAMAGED', label: 'Damaged (Moves to Maintenance)' },
                ]}
              />
            </FormField>
            <FormField label="Return Notes" htmlFor="return-notes">
              <Input
                id="return-notes"
                placeholder="Optional inspection notes..."
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReturnTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={returnMutation.isPending}
              onClick={() => returnMutation.mutate()}
            >
              {returnMutation.isPending ? 'Processing...' : 'Confirm Return'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AssetsPage;
