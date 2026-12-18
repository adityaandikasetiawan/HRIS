import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { JobLevelItem, PositionItem } from '@/types/api';
import { FormField, SearchableSelect } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OrgCrudPage } from './OrgCrudPage';

const positionSchema = z.object({
  position_code: z.string().min(1, 'Position code is required').max(50),
  position_name: z.string().min(2, 'Position name is required').max(150),
  job_level_id: z.string().min(1, 'Job level is required'),
  description: z.string().optional(),
});

type PositionFormValues = z.infer<typeof positionSchema>;

function PositionForm({
  editingItem,
  onSuccess,
  onCancel,
}: {
  editingItem: PositionItem | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { notifySuccess, notifyError } = useToast();
  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'lookup-active'],
    queryFn: async () =>
      (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100&is_active=true')).data,
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PositionFormValues>({
    resolver: zodResolver(positionSchema),
    defaultValues: {
      position_code: editingItem?.position_code ?? '',
      position_name: editingItem?.position_name ?? '',
      job_level_id: editingItem?.job_level_id ?? '',
      description: editingItem?.description ?? '',
    },
  });

  const onSubmit = async (values: PositionFormValues) => {
    try {
      if (editingItem) {
        await apiRequest(`/positions/${editingItem.id}`, { method: 'PUT', body: values });
        notifySuccess('Position updated');
      } else {
        await apiRequest('/positions', { method: 'POST', body: values });
        notifySuccess('Position created');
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
          label="Position Code"
          htmlFor="position_code"
          error={errors.position_code?.message}
          required
        >
          <Input id="position_code" placeholder="SWE-SR" {...register('position_code')} />
        </FormField>
        <FormField
          label="Position Name"
          htmlFor="position_name"
          error={errors.position_name?.message}
          required
        >
          <Input
            id="position_name"
            placeholder="Senior Software Engineer"
            {...register('position_name')}
          />
        </FormField>
      </div>
      <FormField
        label="Job Level"
        htmlFor="pos_job_level_id"
        error={errors.job_level_id?.message}
        required
      >
        <SearchableSelect
          id="pos_job_level_id"
          value={watch('job_level_id')}
          onChange={(val) => setValue('job_level_id', val, { shouldValidate: true })}
          placeholder="Select job level..."
          searchPlaceholder="Search job level..."
          options={(jobLevelsQuery.data ?? []).map((lvl) => ({
            value: lvl.id,
            label: lvl.level_name,
            description: lvl.level_code,
          }))}
        />
      </FormField>
      <FormField label="Description" htmlFor="pos_desc">
        <Input id="pos_desc" {...register('description')} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingItem ? 'Update Position' : 'Create Position'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PositionsPage() {
  const [levelFilter, setLevelFilter] = useState('');
  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'lookup-filter'],
    queryFn: async () => (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100')).data,
  });

  return (
    <OrgCrudPage<PositionItem>
      title="Positions"
      description="Manage job titles mapped to organizational job levels."
      entityLabel="Position"
      endpoint="/positions"
      queryKeyBase="positions"
      defaultSortBy="position_name"
      extraQueryParams={{ job_level_id: levelFilter || undefined }}
      hasExtraFilters={Boolean(levelFilter)}
      onResetExtraFilters={() => setLevelFilter('')}
      extraFilters={
        <SearchableSelect
          ariaLabel="Filter by job level"
          value={levelFilter}
          onChange={setLevelFilter}
          placeholder="All Job Levels"
          searchPlaceholder="Search job level..."
          allowClear
          className="min-w-[180px]"
          options={(jobLevelsQuery.data ?? []).map((lvl) => ({
            value: lvl.id,
            label: lvl.level_name,
            description: lvl.level_code,
          }))}
        />
      }
      getRecordName={(p) => p.position_name}
      columns={[
        {
          key: 'code',
          header: 'Code',
          sortKey: 'position_code',
          render: (p) => (
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {p.position_code}
            </span>
          ),
        },
        {
          key: 'name',
          header: 'Position Name',
          sortKey: 'position_name',
          render: (p) => <span className="font-semibold text-slate-900">{p.position_name}</span>,
        },
        {
          key: 'level',
          header: 'Job Level',
          sortKey: 'level_name',
          render: (p) => <Badge variant="info">{p.level_name}</Badge>,
        },
      ]}
      renderForm={(props) => <PositionForm {...props} />}
    />
  );
}

export default PositionsPage;
