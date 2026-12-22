import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { DepartmentItem, EmployeeListItem } from '@/types/api';
import { FormField, SearchableSelect } from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { OrgCrudPage } from './OrgCrudPage';

const departmentSchema = z.object({
  department_code: z.string().min(1, 'Department code is required').max(50),
  department_name: z.string().min(2, 'Department name is required').max(150),
  description: z.string().optional(),
  head_of_department_id: z.string().optional(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

function DepartmentForm({
  editingItem,
  onSuccess,
  onCancel,
}: {
  editingItem: DepartmentItem | null;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const { hasPermission } = useAuth();
  const canReadEmployees = hasPermission('employee.read');
  const { notifySuccess, notifyError } = useToast();
  const employeesQuery = useQuery({
    queryKey: ['employees', 'lookup-active'],
    enabled: canReadEmployees,
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      department_code: editingItem?.department_code ?? '',
      department_name: editingItem?.department_name ?? '',
      description: editingItem?.description ?? '',
      head_of_department_id: editingItem?.head_of_department_id ?? '',
    },
  });

  const onSubmit = async (values: DepartmentFormValues) => {
    const payload = {
      ...values,
      head_of_department_id: values.head_of_department_id || null,
    };
    try {
      if (editingItem) {
        await apiRequest(`/departments/${editingItem.id}`, { method: 'PUT', body: payload });
        notifySuccess('Department updated');
      } else {
        await apiRequest('/departments', { method: 'POST', body: payload });
        notifySuccess('Department created');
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
          label="Department Code"
          htmlFor="department_code"
          error={errors.department_code?.message}
          required
        >
          <Input id="department_code" placeholder="ENG" {...register('department_code')} />
        </FormField>
        <FormField
          label="Department Name"
          htmlFor="department_name"
          error={errors.department_name?.message}
          required
        >
          <Input id="department_name" placeholder="Engineering" {...register('department_name')} />
        </FormField>
      </div>
      <FormField
        label="Head of Department"
        htmlFor="head_of_department_id"
        hint={
          !canReadEmployees
            ? 'Requires employee.read permission to browse employee directory.'
            : undefined
        }
      >
        <SearchableSelect
          id="head_of_department_id"
          value={watch('head_of_department_id') ?? ''}
          onChange={(val) => setValue('head_of_department_id', val)}
          placeholder={canReadEmployees ? 'Unassigned' : 'Employee lookup unavailable'}
          searchPlaceholder="Search employee..."
          allowClear
          disabled={!canReadEmployees}
          options={(employeesQuery.data ?? []).map((emp) => ({
            value: emp.id,
            label: emp.full_name,
            description: emp.employee_number,
          }))}
        />
      </FormField>
      <FormField label="Description" htmlFor="dept_desc">
        <Input id="dept_desc" {...register('description')} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : editingItem ? 'Update Department' : 'Create Department'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DepartmentsPage() {
  return (
    <OrgCrudPage<DepartmentItem>
      title="Departments"
      description="Manage company departments and department heads."
      entityLabel="Department"
      endpoint="/departments"
      queryKeyBase="departments"
      defaultSortBy="department_name"
      getRecordName={(d) => d.department_name}
      columns={[
        {
          key: 'code',
          header: 'Code',
          sortKey: 'department_code',
          render: (d) => (
            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {d.department_code}
            </span>
          ),
        },
        {
          key: 'name',
          header: 'Department Name',
          sortKey: 'department_name',
          render: (d) => (
            <div>
              <p className="font-semibold text-slate-900">{d.department_name}</p>
              {d.description ? <p className="text-xs text-slate-500">{d.description}</p> : null}
            </div>
          ),
        },
        {
          key: 'head',
          header: 'Head of Department',
          render: (d) =>
            d.head_of_department_name ? (
              <div className="flex items-center gap-2">
                <UserAvatar name={d.head_of_department_name} size="xs" />
                <span className="text-xs font-medium text-slate-700">
                  {d.head_of_department_name}
                </span>
              </div>
            ) : (
              <span className="text-xs italic text-slate-400">Unassigned</span>
            ),
        },
      ]}
      renderForm={(props) => <DepartmentForm {...props} />}
    />
  );
}

export default DepartmentsPage;
