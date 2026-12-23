import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Save } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { DataScope, PermissionItem, RoleDetail } from '@/types/api';
import { ErrorState, LoadingState, PageHeader, SearchableSelect } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

const DATA_SCOPES: DataScope[] = ['ALL', 'DEPARTMENT', 'TEAM', 'ASSIGNED', 'OWN'];

export function PermissionsPage() {
  const { hasPermission, refreshUser } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canAssign = hasPermission('permission.assign');

  const rolesQuery = useQuery({
    queryKey: ['roles', 'matrix'],
    queryFn: async () => (await apiRequest<RoleDetail[]>('/roles?per_page=100')).data,
  });

  const permissionsQuery = useQuery({
    queryKey: ['permissions', 'catalog'],
    queryFn: async () => (await apiRequest<PermissionItem[]>('/permissions')).data,
  });

  const selectedRoleId = searchParams.get('roleId') ?? rolesQuery.data?.[0]?.id ?? '';

  const selectedRole = useMemo(
    () => rolesQuery.data?.find((r) => r.id === selectedRoleId) ?? null,
    [rolesQuery.data, selectedRoleId]
  );

  const [draftGrants, setDraftGrants] = useState<Record<string, DataScope>>({});

  useEffect(() => {
    if (selectedRole) {
      const next: Record<string, DataScope> = {};
      for (const p of selectedRole.permissions) {
        const permId = p.permission_id || (p as unknown as { id?: string }).id;
        if (permId) {
          next[permId] = p.data_scope;
        }
      }
      setDraftGrants(next);
    }
  }, [selectedRole]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionItem[]>();
    for (const perm of permissionsQuery.data ?? []) {
      const arr = groups.get(perm.module) ?? [];
      arr.push(perm);
      groups.set(perm.module, arr);
    }
    return Array.from(groups.entries());
  }, [permissionsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedRole) return;
      const permissions = Object.entries(draftGrants).map(([permission_id, data_scope]) => ({
        permission_id,
        data_scope,
      }));
      return apiRequest<RoleDetail>(`/roles/${selectedRole.id}/permissions`, {
        method: 'PUT',
        body: { permissions },
      });
    },
    onSuccess: async () => {
      notifySuccess('Role permissions saved');
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await refreshUser();
    },
    onError: (err) => {
      notifyError('Failed to update permissions', err instanceof ApiError ? err.message : undefined);
    },
  });

  if (rolesQuery.isLoading || permissionsQuery.isLoading) {
    return <LoadingState label="Loading RBAC permission matrix..." />;
  }

  if (rolesQuery.isError || permissionsQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void rolesQuery.refetch();
          void permissionsQuery.refetch();
        }}
      />
    );
  }

  const totalPermissions = permissionsQuery.data?.length ?? 0;
  const enabledCount = Object.keys(draftGrants).length;

  const toggleModuleAll = (perms: PermissionItem[], enableAll: boolean) => {
    setDraftGrants((prev) => {
      const copy = { ...prev };
      for (const p of perms) {
        if (enableAll) {
          copy[p.id] = copy[p.id] ?? 'ALL';
        } else {
          delete copy[p.id];
        }
      }
      return copy;
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permission Management"
        description="Assign module.action permissions and data authorization scopes per role. Sensitive role/permission updates follow maker-checker governance (BL-39-06)."
        actions={
          canAssign && selectedRole ? (
            <Button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            >
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save Permissions'}
            </Button>
          ) : null
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Select Target Role</CardTitle>
              <CardDescription>
                Data scopes control row-level access: ALL, DEPARTMENT, TEAM, ASSIGNED, or OWN.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="info" className="tabular-nums">
              {enabledCount} / {totalPermissions} active
            </Badge>
            <SearchableSelect
              ariaLabel="Select Role"
              value={selectedRoleId}
              onChange={(val) => setSearchParams({ roleId: val })}
              placeholder="Select role..."
              searchPlaceholder="Search role..."
              className="min-w-[230px]"
              options={(rolesQuery.data ?? []).map((role) => ({
                value: role.id,
                label: role.name,
                description: role.code,
              }))}
            />
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {groupedPermissions.map(([moduleName, perms]) => {
          const moduleEnabledCount = perms.filter((p) => Boolean(draftGrants[p.id])).length;
          const allSelected = moduleEnabledCount === perms.length;

          return (
            <Card key={moduleName}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CardTitle className="capitalize">{moduleName.replace(/_/g, ' ')}</CardTitle>
                    <Badge variant={moduleEnabledCount > 0 ? 'info' : 'outline'} className="tabular-nums">
                      {moduleEnabledCount}/{perms.length}
                    </Badge>
                  </div>
                  {canAssign ? (
                    <button
                      type="button"
                      onClick={() => toggleModuleAll(perms, !allSelected)}
                      className="text-xs font-medium text-indigo-600 transition-colors hover:text-indigo-800"
                    >
                      {allSelected ? 'Clear all' : 'Enable all'}
                    </button>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {perms.map((perm) => {
                  const grantedScope = draftGrants[perm.id];
                  const isChecked = Boolean(grantedScope);
                  return (
                    <div
                      key={perm.id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-all',
                        isChecked
                          ? 'border-indigo-200/80 bg-indigo-50/35'
                          : 'border-slate-200/70 bg-white hover:border-slate-300/80'
                      )}
                    >
                      <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          disabled={!canAssign}
                          checked={isChecked}
                          onChange={(e) => {
                            setDraftGrants((prev) => {
                              const copy = { ...prev };
                              if (e.target.checked) {
                                copy[perm.id] = 'ALL';
                              } else {
                                delete copy[perm.id];
                              }
                              return copy;
                            });
                          }}
                          className="mt-0.5 h-4 w-4 accent-indigo-600"
                        />
                        <div>
                          <p className="font-mono font-semibold text-slate-900">{perm.code}</p>
                          {perm.description ? (
                            <p className="mt-0.5 text-slate-500">{perm.description}</p>
                          ) : null}
                        </div>
                      </label>

                      <SearchableSelect
                        ariaLabel={`Scope for ${perm.code}`}
                        disabled={!canAssign || !isChecked}
                        value={grantedScope ?? 'OWN'}
                        onChange={(val) => {
                          const scope = val as DataScope;
                          setDraftGrants((prev) => ({ ...prev, [perm.id]: scope }));
                        }}
                        searchPlaceholder="Search scope..."
                        className="w-36"
                        options={DATA_SCOPES.map((scope) => ({
                          value: scope,
                          label: scope,
                        }))}
                      />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default PermissionsPage;
