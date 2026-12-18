import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { DepartmentItem, DivisionItem } from '@/types/api';
import { FormField, SearchableSelect } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OrgCrudPage } from './OrgCrudPage';

const divisionSchema = z.object({
  department_id: z.string().min(1, 'Department is required'),
  division_code: z.string().min(1, 'Division code is required').max(50),
  division_name: z.string().min(2, 'Division name is required').max(150),
  description: z.string().optional(),
});

type DivisionFormValues = z.infer<typeof divisionSchema>;

function DivisionForm({
  editingItem,
  onSuccess,
  onCancel,
}: {
  editingItem: DivisionItem | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { notifySuccess, notifyError } = useToast();
  const departmentsQuery = useQuery({
    queryKey: ['departments', 'lookup-active'],
    queryFn: async () =>
      (await apiRequest<DepartmentItem[]>('/departments?per_page=100&is_active=true')).data,
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DivisionFormValues>({
    resolver: zodResolver(divisionSchema),
    defaultValues: {
      department_id: editingItem?.department_id ?? '',
      division_code: editingItem?.division_code ?? '',
      division_name: editingItem?.division_name ?? '',
      description: editingItem?.description ?? '',
    },
  });

  const onSubmit = async (values: DivisionFormValues) => {
    try {
      if (editingItem) {
        await apiRequest(`/divisions/${editingItem.id}`, { method: 'PUT', body: values });
        notifySuccess('Division updated');
      } else {
        await apiRequest('/divisions', { method: 'POST', body: values });
        notifySuccess('Division created');
      }
      onSuccess();
    } catch (err) {
      notifyError('Save failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <FormField
        label="Department"
        htmlFor="div_dept_id"
        error={errors.department_id?.message}
        required
      >
        <SearchableSelect
          id="div_dept_id"
          value={watch('department_id')}
          onChange={(val) => setValue('department_id', val, { shouldValidate: true })}
          placeholder="Select department..."
          searchPlaceholder="Search department..."
          options={(departmentsQuery.data ?? []).map((dept) => ({
            value: dept.id,
            label: dept.department_name,
            description: dept.department_code,
          }))}
        />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Division Code"
          htmlFor="division_code"
          error={errors.division_code?.message}
          required
        >
          <Input id="division_code" placeholder="PLAT" {...register('division_code')} />
        </FormField>
        <FormField
          label="Division Name"
          htmlFor="division_name"
          error={errors.division_name?.message}
          required
        >
          <Input
            id="division_name"
            placeholder="Platform Engineering"
            {...register('division_name')}
          />
        </FormField>
      </div>
      <FormField label="Description" htmlFor="div_desc">
        <Input id="div_desc" {...register('description')} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingItem ? 'Update Division' : 'Create Division'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DivisionsPage() {
  const [deptFilter, setDeptFilter] = useState('');
  const departmentsQuery = useQuery({
    queryKey: ['departments', 'lookup-filter'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
  });

  return (
    <OrgCrudPage<DivisionItem>
      title="Divisions"
      description="Manage sub-units belonging to departments."
      entityLabel="Division"
      endpoint="/divisions"
      queryKeyBase="divisions"
      defaultSortBy="division_name"
      extraQueryParams={{ department_id: deptFilter || undefined }}
      hasExtraFilters={Boolean(deptFilter)}
      onResetExtraFilters={() => setDeptFilter('')}
      extraFilters={
        <SearchableSelect
          ariaLabel="Filter by department"
          value={deptFilter}
          onChange={setDeptFilter}
          placeholder="All Departments"
          searchPlaceholder="Search department..."
          allowClear
          className="min-w-[190px]"
          options={(departmentsQuery.data ?? []).map((dept) => ({
            value: dept.id,
            label: dept.department_name,
            description: dept.department_code,
          }))}
        />
      }
      getRecordName={(d) => d.division_name}
      columns={[
        {
          key: 'code',
          header: 'Code',
          sortKey: 'division_code',
          render: (d) => (
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {d.division_code}
            </span>
          ),
        },
        {
          key: 'name',
          header: 'Division Name',
          sortKey: 'division_name',
          render: (d) => (
            <div>
              <p className="font-semibold text-slate-900">{d.division_name}</p>
              {d.description ? <p className="text-xs text-slate-500">{d.description}</p> : null}
            </div>
          ),
        },
        {
          key: 'dept',
          header: 'Department',
          sortKey: 'department_name',
          render: (d) => <Badge variant="secondary">{d.department_name}</Badge>,
        },
      ]}
      renderForm={(props) => <DivisionForm {...props} />}
    />
  );
}

export default DivisionsPage;
