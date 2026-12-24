import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2 } from 'lucide-react';
import { z } from 'zod';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { BranchItem, DivisionItem, EmployeeListItem } from '@/types/api';
import { FormField, SearchableSelect } from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OrgCrudPage } from './OrgCrudPage';

const branchSchema = z.object({
  branch_code: z.string().min(1, 'Branch code is required').max(50),
  branch_name: z.string().min(2, 'Branch name is required').max(150),
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  division_id: z.string().min(1, 'Division is required'),
  head_of_branch_id: z.string().optional(),
});

type BranchFormValues = z.infer<typeof branchSchema>;

function BranchForm({
  editingItem,
  onSuccess,
  onCancel,
}: {
  editingItem: BranchItem | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { notifySuccess, notifyError } = useToast();
  const divisionsQuery = useQuery({
    queryKey: ['divisions', 'lookup-active'],
    queryFn: async () =>
      (await apiRequest<DivisionItem[]>('/divisions?per_page=100&is_active=true')).data,
  });
  const employeesQuery = useQuery({
    queryKey: ['employees', 'lookup-active'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      branch_code: editingItem?.branch_code ?? '',
      branch_name: editingItem?.branch_name ?? '',
      address: editingItem?.address ?? '',
      city: editingItem?.city ?? '',
      province: editingItem?.province ?? '',
      division_id: editingItem?.division_id ?? '',
      head_of_branch_id: editingItem?.head_of_branch_id ?? '',
    },
  });

  const onSubmit = async (values: BranchFormValues) => {
    try {
      const payload = {
        ...values,
        division_id: values.division_id,
        head_of_branch_id: values.head_of_branch_id || null,
      };
      if (editingItem) {
        await apiRequest(`/branches/${editingItem.id}`, { method: 'PUT', body: payload });
        notifySuccess('Branch updated');
      } else {
        await apiRequest('/branches', { method: 'POST', body: payload });
        notifySuccess('Branch created');
      }
      onSuccess();
    } catch (err) {
      notifyError('Save failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Branch Code"
          htmlFor="branch_code"
          error={errors.branch_code?.message}
          required
        >
          <Input id="branch_code" placeholder="HQ-JKT" {...register('branch_code')} />
        </FormField>
        <FormField
          label="Branch Name"
          htmlFor="branch_name"
          error={errors.branch_name?.message}
          required
        >
          <Input id="branch_name" placeholder="Jakarta Head Office" {...register('branch_name')} />
        </FormField>
      </div>
      <FormField label="Address" htmlFor="address">
        <Input id="address" {...register('address')} />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="City" htmlFor="city">
          <Input id="city" {...register('city')} />
        </FormField>
        <FormField label="Province" htmlFor="province">
          <Input id="province" {...register('province')} />
        </FormField>
      </div>
      <FormField
        label="Division"
        htmlFor="branch_division_id"
        error={errors.division_id?.message}
        required
      >
        <SearchableSelect
          id="branch_division_id"
          value={watch('division_id')}
          onChange={(val) => setValue('division_id', val, { shouldValidate: true })}
          placeholder="Select division..."
          searchPlaceholder="Search division..."
          options={(divisionsQuery.data ?? []).map((dv) => ({
            value: dv.id,
            label: dv.division_name,
            description: `${dv.division_code} · ${dv.department_name}`,
          }))}
        />
      </FormField>
      <FormField label="Head of Branch" htmlFor="head_of_branch_id">
        <SearchableSelect
          id="head_of_branch_id"
          value={watch('head_of_branch_id') ?? ''}
          onChange={(val) => setValue('head_of_branch_id', val)}
          placeholder="Unassigned"
          searchPlaceholder="Search employee..."
          allowClear
          options={(employeesQuery.data ?? []).map((emp) => ({
            value: emp.id,
            label: emp.full_name,
            description: emp.employee_number,
          }))}
        />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingItem ? 'Update Branch' : 'Create Branch'}
        </Button>
      </DialogFooter>
    </form>
  );
}

// TODO: integrasi setelah HRS-76 selesai — ganti profil perusahaan placeholder ini dengan GET /api/v1/companies saat tabel & endpoint companies tersedia di backend
function CompanyProfileCard() {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5 pt-5 sm:flex-row sm:items-center sm:justify-between sm:pt-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                PT Smartify Enterprise Indonesia
              </h2>
              <Badge variant="info">Company Profile</Badge>
              <Badge variant="secondary">Read-Only</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Legal Entity Code: <span className="font-mono font-medium text-slate-700">CMP-001</span>{' '}
              · NPWP: <span className="font-mono font-medium text-slate-700">01.234.567.8-012.000</span>{' '}
              · HQ: Jakarta Selatan, DKI Jakarta
            </p>
          </div>
        </div>
        <p className="text-xs italic text-slate-400 sm:text-right">
          Master perusahaan terkelola pusat (read-only)
        </p>
      </CardContent>
    </Card>
  );
}

export function BranchesPage() {
  const [divisionFilter, setDivisionFilter] = useState('');
  const divisionsQuery = useQuery({
    queryKey: ['divisions', 'lookup-filter'],
    queryFn: async () => (await apiRequest<DivisionItem[]>('/divisions?per_page=100')).data,
  });

  return (
    <OrgCrudPage<BranchItem>
      title="Company & Branches"
      description="View company profile and manage office branch locations."
      entityLabel="Branch"
      endpoint="/branches"
      queryKeyBase="branches"
      defaultSortBy="branch_name"
      topContent={<CompanyProfileCard />}
      extraQueryParams={{ division_id: divisionFilter || undefined }}
      hasExtraFilters={Boolean(divisionFilter)}
      onResetExtraFilters={() => setDivisionFilter('')}
      extraFilters={
        <SearchableSelect
          ariaLabel="Filter by division"
          value={divisionFilter}
          onChange={setDivisionFilter}
          placeholder="All Divisions"
          searchPlaceholder="Search division..."
          allowClear
          className="min-w-[190px]"
          options={(divisionsQuery.data ?? []).map((dv) => ({
            value: dv.id,
            label: dv.division_name,
            description: dv.division_code,
          }))}
        />
      }
      getRecordName={(b) => b.branch_name}
      columns={[
        {
          key: 'code',
          header: 'Code',
          sortKey: 'branch_code',
          render: (b) => (
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {b.branch_code}
            </span>
          ),
        },
        {
          key: 'name',
          header: 'Branch Name',
          sortKey: 'branch_name',
          render: (b) => (
            <div>
              <p className="font-semibold text-slate-900">{b.branch_name}</p>
              {b.address ? <p className="text-xs text-slate-500">{b.address}</p> : null}
            </div>
          ),
        },
        {
          key: 'division',
          header: 'Division',
          sortKey: 'division_name',
          render: (b) =>
            b.division_name ? (
              <Badge variant="secondary">{b.division_name}</Badge>
            ) : (
              <span className="text-xs italic text-slate-400">Unassigned</span>
            ),
        },
        {
          key: 'city',
          header: 'City / Province',
          sortKey: 'city',
          render: (b) => (
            <span className="text-xs text-muted-foreground">
              {[b.city, b.province].filter(Boolean).join(', ') || '-'}
            </span>
          ),
        },
        {
          key: 'head',
          header: 'Head of Branch',
          render: (b) =>
            b.head_of_branch_name ? (
              <div className="flex items-center gap-2">
                <UserAvatar name={b.head_of_branch_name} size="xs" />
                <span className="text-xs font-medium text-slate-700">
                  {b.head_of_branch_name}
                </span>
              </div>
            ) : (
              <span className="text-xs italic text-slate-400">Unassigned</span>
            ),
        },
      ]}
      renderForm={(props) => <BranchForm {...props} />}
    />
  );
}

export default BranchesPage;
