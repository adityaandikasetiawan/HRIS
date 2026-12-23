import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit2, Plus, Power } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, formatDateTimeDMY } from '@/lib/utils';
import type { RoleDetail, UserListItem } from '@/types/api';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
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

const createUserSchema = z.object({
  email: z.string().email('Valid email is required'),
  full_name: z.string().min(2, 'Full name is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain an uppercase letter')
    .regex(/[a-z]/, 'Must contain a lowercase letter')
    .regex(/[0-9]/, 'Must contain a digit'),
  role_ids: z.array(z.string()).min(1, 'Select at least one role'),
});

const editUserSchema = z.object({
  email: z.string().email('Valid email is required'),
  full_name: z.string().min(2, 'Full name is required'),
  role_ids: z.array(z.string()).min(1, 'Select at least one role'),
});

type CreateUserValues = z.infer<typeof createUserSchema>;
type EditUserValues = z.infer<typeof editUserSchema>;

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'true' },
  { label: 'Inactive', value: 'false' },
];

export function UsersPage() {
  const { user: currentUser, hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('user.create');
  const canUpdate = hasPermission('user.update');

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserListItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserListItem | null>(null);

  const queryString = buildQueryString({
    page,
    per_page: perPage,
    search,
    sort_by: sortBy,
    sort_dir: sortDir,
    is_active: statusFilter === '' ? undefined : statusFilter === 'true',
  });

  const usersQuery = useQuery({
    queryKey: ['users', page, perPage, search, statusFilter, sortBy, sortDir],
    queryFn: async () => apiRequest<UserListItem[]>(`/users${queryString}`),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles', 'all-active'],
    queryFn: async () =>
      (await apiRequest<RoleDetail[]>('/roles?per_page=100&is_active=true')).data,
  });

  const createForm = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { email: '', full_name: '', password: '', role_ids: [] },
  });

  const editForm = useForm<EditUserValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { email: '', full_name: '', role_ids: [] },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      apiRequest<UserListItem>(`/users/${id}/status`, {
        method: 'PATCH',
        body: { is_active },
      }),
    onSuccess: () => {
      notifySuccess('User status updated');
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => {
      notifyError('Status update failed', err instanceof ApiError ? err.message : undefined);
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

  const toggleRoleInForm = (
    current: string[],
    roleId: string,
    setter: (next: string[]) => void
  ) => {
    if (current.includes(roleId)) {
      setter(current.filter((id) => id !== roleId));
    } else {
      setter([...current, roleId]);
    }
  };

  const onCreateSubmit = async (values: CreateUserValues) => {
    try {
      await apiRequest('/users', { method: 'POST', body: values });
      notifySuccess('User account created');
      setCreateOpen(false);
      createForm.reset();
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      notifyError('Failed to create user', err instanceof ApiError ? err.message : undefined);
    }
  };

  const onEditSubmit = async (values: EditUserValues) => {
    if (!editTarget) return;
    try {
      await apiRequest(`/users/${editTarget.id}`, { method: 'PUT', body: values });
      notifySuccess('User account updated');
      setEditTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      notifyError('Failed to update user', err instanceof ApiError ? err.message : undefined);
    }
  };

  const openEditDialog = (target: UserListItem) => {
    setEditTarget(target);
    editForm.reset({
      email: target.email,
      full_name: target.full_name,
      role_ids: target.roles.map((r) => r.id),
    });
  };

  const columns: ColumnDef<UserListItem>[] = [
    {
      key: 'full_name',
      header: 'User',
      sortKey: 'full_name',
      render: (row) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={row.full_name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{row.full_name}</p>
            <p className="truncate text-xs text-slate-500">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Assigned Roles',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.roles.map((r) => (
            <Badge key={r.id} variant="info">
              {r.name}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'employee',
      header: 'Linked Employee',
      render: (row) =>
        row.employee_number ? (
          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
            {row.employee_number}
          </span>
        ) : (
          <span className="text-xs italic text-slate-400">Not linked</span>
        ),
    },
    {
      key: 'last_login_at',
      header: 'Last Login',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500 tabular-nums">
          {row.last_login_at ? formatDateTimeDMY(row.last_login_at) : 'Never'}
        </span>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      sortKey: 'is_active',
      render: (row) => <StatusBadge status={row.is_active} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) =>
        canUpdate ? (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
              onClick={() => openEditDialog(row)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Button>
            {row.id !== currentUser?.id ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={
                  row.is_active
                    ? 'text-slate-500 hover:bg-rose-50 hover:text-rose-700'
                    : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                }
                onClick={() => setStatusTarget(row)}
              >
                <Power className="h-3.5 w-3.5" />
                {row.is_active ? 'Deactivate' : 'Activate'}
              </Button>
            ) : null}
          </div>
        ) : null,
    },
  ];

  const availableRoles = rolesQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management"
        description="Manage login accounts, role assignments, and account activation."
        actions={
          canCreate ? (
            <Button
              type="button"
              onClick={() => {
                createForm.reset({ email: '', full_name: '', password: '', role_ids: [] });
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New User
            </Button>
          ) : null
        }
      />

      <FilterPanel
        hasActiveFilters={Boolean(search || statusFilter)}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search name or email..."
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
          options={STATUS_OPTIONS.filter((o) => o.value !== '')}
        />
      </FilterPanel>

      {usersQuery.isLoading ? (
        <LoadingState variant="table" label="Loading users..." />
      ) : usersQuery.isError ? (
        <ErrorState onRetry={() => void usersQuery.refetch()} />
      ) : !usersQuery.data?.data.length ? (
        <EmptyState title="No users found" />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={usersQuery.data.data}
            rowKey={(r) => r.id}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
          />
          {usersQuery.data.meta ? (
            <Pagination
              meta={usersQuery.data.meta}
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create User Account</DialogTitle>
            <DialogDescription>Provision a new user and assign RBAC roles.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4">
            <FormField
              label="Full Name"
              htmlFor="create-full-name"
              error={createForm.formState.errors.full_name?.message}
              required
            >
              <Input id="create-full-name" {...createForm.register('full_name')} />
            </FormField>

            <FormField
              label="Email"
              htmlFor="create-email"
              error={createForm.formState.errors.email?.message}
              required
            >
              <Input id="create-email" type="email" {...createForm.register('email')} />
            </FormField>

            <FormField
              label="Initial Password"
              htmlFor="create-password"
              error={createForm.formState.errors.password?.message}
              required
            >
              <Input id="create-password" type="password" {...createForm.register('password')} />
            </FormField>

            <FormField
              label="Assign Roles"
              error={createForm.formState.errors.role_ids?.message}
              required
            >
              <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto p-0.5">
                {availableRoles.map((role) => {
                  const selected = createForm.watch('role_ids').includes(role.id);
                  return (
                    <label
                      key={role.id}
                      className={cn(
                        'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all',
                        selected
                          ? 'border-indigo-300 bg-indigo-50/70 text-indigo-900 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      )}
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-indigo-600"
                        checked={selected}
                        onChange={() =>
                          toggleRoleInForm(createForm.getValues('role_ids'), role.id, (next) =>
                            createForm.setValue('role_ids', next, { shouldValidate: true })
                          )
                        }
                      />
                      <span className="truncate">{role.name}</span>
                    </label>
                  );
                })}
              </div>
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createForm.formState.isSubmitting}>
                {createForm.formState.isSubmitting ? 'Creating...' : 'Create User'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User Account</DialogTitle>
            <DialogDescription>Update user details and assigned roles.</DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
            <FormField
              label="Full Name"
              htmlFor="edit-full-name"
              error={editForm.formState.errors.full_name?.message}
              required
            >
              <Input id="edit-full-name" {...editForm.register('full_name')} />
            </FormField>

            <FormField
              label="Email"
              htmlFor="edit-email"
              error={editForm.formState.errors.email?.message}
              required
            >
              <Input id="edit-email" type="email" {...editForm.register('email')} />
            </FormField>

            <FormField
              label="Assign Roles"
              error={editForm.formState.errors.role_ids?.message}
              required
            >
              <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto p-0.5">
                {availableRoles.map((role) => {
                  const selected = editForm.watch('role_ids').includes(role.id);
                  return (
                    <label
                      key={role.id}
                      className={cn(
                        'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all',
                        selected
                          ? 'border-indigo-300 bg-indigo-50/70 text-indigo-900 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      )}
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-indigo-600"
                        checked={selected}
                        onChange={() =>
                          toggleRoleInForm(editForm.getValues('role_ids'), role.id, (next) =>
                            editForm.setValue('role_ids', next, { shouldValidate: true })
                          )
                        }
                      />
                      <span className="truncate">{role.name}</span>
                    </label>
                  );
                })}
              </div>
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

      <ConfirmationDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => !open && setStatusTarget(null)}
        title={statusTarget?.is_active ? 'Deactivate User Account' : 'Activate User Account'}
        description={
          statusTarget?.is_active
            ? `Deactivating ${statusTarget.full_name} will immediately revoke all active sessions and block login.`
            : `Restore login access for ${statusTarget?.full_name}?`
        }
        confirmLabel={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'destructive' : 'default'}
        isPending={statusMutation.isPending}
        onConfirm={() =>
          statusTarget &&
          statusMutation.mutate({ id: statusTarget.id, is_active: !statusTarget.is_active })
        }
      />
    </div>
  );
}

export default UsersPage;
