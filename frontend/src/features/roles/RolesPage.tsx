import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { RoleDetail } from '@/types/api';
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

const createRoleSchema = z.object({
  code: z.string().min(2, 'Code must be at least 2 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().optional(),
});

const editRoleSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().optional(),
  is_active: z.boolean(),
});

type CreateRoleValues = z.infer<typeof createRoleSchema>;
type EditRoleValues = z.infer<typeof editRoleSchema>;

export function RolesPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('role.create');
  const canUpdate = hasPermission('role.update');
  const canAssignPerms = hasPermission('permission.assign');

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RoleDetail | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['roles', search],
    queryFn: async () =>
      (await apiRequest<RoleDetail[]>(`/roles?per_page=100&search=${encodeURIComponent(search)}`))
        .data,
  });

  const createForm = useForm<CreateRoleValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { code: '', name: '', description: '' },
  });

  const editForm = useForm<EditRoleValues>({
    resolver: zodResolver(editRoleSchema),
    defaultValues: { name: '', description: '', is_active: true },
  });

  const onCreate = async (values: CreateRoleValues) => {
    try {
      await apiRequest('/roles', { method: 'POST', body: values });
      notifySuccess('Role created');
      setCreateOpen(false);
      createForm.reset();
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    } catch (err) {
      notifyError('Failed to create role', err instanceof ApiError ? err.message : undefined);
    }
  };

  const onEdit = async (values: EditRoleValues) => {
    if (!editTarget) return;
    try {
      await apiRequest(`/roles/${editTarget.id}`, { method: 'PUT', body: values });
      notifySuccess('Role updated');
      setEditTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    } catch (err) {
      notifyError('Failed to update role', err instanceof ApiError ? err.message : undefined);
    }
  };

  const columns: ColumnDef<RoleDetail>[] = [
    {
      key: 'name',
      header: 'Role',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900">{row.name}</span>
              {row.is_system ? <Badge variant="info">System</Badge> : null}
            </div>
            <p className="font-mono text-xs text-slate-500">{row.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.description ?? '-'}</span>
      ),
    },
    {
      key: 'counts',
      header: 'Coverage',
      render: (row) => (
        <div className="flex items-center gap-1.5 tabular-nums">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            {row.user_count} users
          </span>
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
            {row.permission_count} perms
          </span>
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (row) => <StatusBadge status={row.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1">
          {canAssignPerms ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
              asChild
            >
              <Link to={`/settings/permissions?roleId=${row.id}`}>
                <KeyRound className="h-3.5 w-3.5" />
                Permissions
              </Link>
            </Button>
          ) : null}
          {canUpdate ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => {
                setEditTarget(row);
                editForm.reset({
                  name: row.name,
                  description: row.description ?? '',
                  is_active: row.is_active,
                });
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Role Management"
        description="Configure organizational roles and review assigned permission counts."
        actions={
          canCreate ? (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Role
            </Button>
          ) : null
        }
      />

      <FilterPanel hasActiveFilters={Boolean(search)} onReset={() => setSearch('')}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search roles..." />
      </FilterPanel>

      {rolesQuery.isLoading ? (
        <LoadingState variant="table" label="Loading roles..." />
      ) : rolesQuery.isError ? (
        <ErrorState onRetry={() => void rolesQuery.refetch()} />
      ) : !rolesQuery.data?.length ? (
        <EmptyState title="No roles found" />
      ) : (
        <DataTable columns={columns} data={rolesQuery.data} rowKey={(r) => r.id} />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Role</DialogTitle>
            <DialogDescription>Add a configurable RBAC role.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreate)} className="space-y-4">
            <FormField
              label="Role Code"
              htmlFor="role-code"
              error={createForm.formState.errors.code?.message}
              required
            >
              <Input id="role-code" placeholder="RECRUITER" {...createForm.register('code')} />
            </FormField>
            <FormField
              label="Role Name"
              htmlFor="role-name"
              error={createForm.formState.errors.name?.message}
              required
            >
              <Input
                id="role-name"
                placeholder="Talent Acquisition"
                {...createForm.register('name')}
              />
            </FormField>
            <FormField label="Description" htmlFor="role-desc">
              <Input id="role-desc" {...createForm.register('description')} />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting}>
                Create Role
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Role</DialogTitle>
            <DialogDescription>Update role metadata and activation state.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEdit)} className="space-y-4">
            <FormField
              label="Role Name"
              htmlFor="edit-role-name"
              error={editForm.formState.errors.name?.message}
              required
            >
              <Input id="edit-role-name" {...editForm.register('name')} />
            </FormField>
            <FormField label="Description" htmlFor="edit-role-desc">
              <Input id="edit-role-desc" {...editForm.register('description')} />
            </FormField>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                {...editForm.register('is_active')}
              />
              <span>Active role</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default RolesPage;
