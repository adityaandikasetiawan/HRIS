import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { JobLevelItem } from '@/types/api';
import { FormField } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OrgCrudPage } from './OrgCrudPage';

const jobLevelSchema = z.object({
  level_code: z.string().min(1, 'Level code is required').max(50),
  level_name: z.string().min(2, 'Level name is required').max(150),
  description: z.string().optional(),
  sort_order: z.coerce
    .number()
    .int('Sort order must be an integer')
    .min(1, 'Sort order must be at least 1'),
});

type JobLevelFormValues = z.infer<typeof jobLevelSchema>;

function JobLevelForm({
  editingItem,
  onSuccess,
  onCancel,
}: {
  editingItem: JobLevelItem | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { notifySuccess, notifyError } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<JobLevelFormValues>({
    resolver: zodResolver(jobLevelSchema),
    defaultValues: {
      level_code: editingItem?.level_code ?? '',
      level_name: editingItem?.level_name ?? '',
      description: editingItem?.description ?? '',
      sort_order: editingItem?.sort_order ?? 1,
    },
  });

  const onSubmit = async (values: JobLevelFormValues) => {
    try {
      if (editingItem) {
        await apiRequest(`/job-levels/${editingItem.id}`, { method: 'PUT', body: values });
        notifySuccess('Job level updated');
      } else {
        await apiRequest('/job-levels', { method: 'POST', body: values });
        notifySuccess('Job level created');
      }
      onSuccess();
    } catch (err) {
      notifyError('Save failed', err instanceof ApiError ? err.message : undefined);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Level Code"
          htmlFor="level_code"
          error={errors.level_code?.message}
          required
        >
          <Input id="level_code" placeholder="L3" {...register('level_code')} />
        </FormField>
        <FormField
          label="Level Name"
          htmlFor="level_name"
          error={errors.level_name?.message}
          required
        >
          <Input id="level_name" placeholder="Senior Specialist" {...register('level_name')} />
        </FormField>
      </div>
      <FormField
        label="Sort Order"
        htmlFor="sort_order"
        error={errors.sort_order?.message}
        required
      >
        <Input id="sort_order" type="number" min={1} {...register('sort_order')} />
      </FormField>
      <FormField label="Description" htmlFor="lvl_desc">
        <Input id="lvl_desc" {...register('description')} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingItem ? 'Update Job Level' : 'Create Job Level'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function JobLevelsPage() {
  return (
    <OrgCrudPage<JobLevelItem>
      title="Job Levels"
      description="Configure organizational seniority bands and grade ordering."
      entityLabel="Job Level"
      endpoint="/job-levels"
      queryKeyBase="job-levels"
      defaultSortBy="sort_order"
      getRecordName={(l) => l.level_name}
      columns={[
        {
          key: 'sort_order',
          header: 'Order',
          sortKey: 'sort_order',
          render: (l) => (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 font-mono text-xs font-semibold text-indigo-700 tabular-nums">
              {l.sort_order}
            </span>
          ),
        },
        {
          key: 'code',
          header: 'Code',
          sortKey: 'level_code',
          render: (l) => (
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {l.level_code}
            </span>
          ),
        },
        {
          key: 'name',
          header: 'Level Name',
          sortKey: 'level_name',
          render: (l) => <span className="font-semibold text-slate-900">{l.level_name}</span>,
        },
        {
          key: 'desc',
          header: 'Description',
          render: (l) => (
            <span className="text-xs text-muted-foreground">{l.description ?? '-'}</span>
          ),
        },
      ]}
      renderForm={(props) => <JobLevelForm {...props} />}
    />
  );
}

export default JobLevelsPage;
