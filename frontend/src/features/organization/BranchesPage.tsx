import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { BranchItem } from '@/types/api';
import { FormField } from '@/components/shared';
import { Button } from '@/components/ui/button';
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
  const {
    register,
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
    },
  });

  const onSubmit = async (values: BranchFormValues) => {
    try {
      if (editingItem) {
        await apiRequest(`/branches/${editingItem.id}`, { method: 'PUT', body: values });
        notifySuccess('Branch updated');
      } else {
        await apiRequest('/branches', { method: 'POST', body: values });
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

export function BranchesPage() {
  return (
    <OrgCrudPage<BranchItem>
      title="Branches"
      description="Manage company offices and branch locations."
      entityLabel="Branch"
      endpoint="/branches"
      queryKeyBase="branches"
      defaultSortBy="branch_name"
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
          key: 'city',
          header: 'City / Province',
          sortKey: 'city',
          render: (b) => (
            <span className="text-xs text-muted-foreground">
              {[b.city, b.province].filter(Boolean).join(', ') || '-'}
            </span>
          ),
        },
      ]}
      renderForm={(props) => <BranchForm {...props} />}
    />
  );
}

export default BranchesPage;
