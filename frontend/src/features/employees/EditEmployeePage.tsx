import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { EmployeeDetail } from '@/types/api';
import { ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useToast } from '@/components/ui/toast';
import { EmployeeForm, toEmployeeApiPayload, type EmployeeFormValues } from './EmployeeForm';

export function EditEmployeePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const employeeQuery = useQuery({
    queryKey: ['employees', id],
    queryFn: async () => (await apiRequest<EmployeeDetail>(`/employees/${id}`)).data,
    enabled: Boolean(id),
  });

  if (employeeQuery.isLoading) {
    return <LoadingState label="Loading employee profile..." />;
  }

  if (employeeQuery.isError || !employeeQuery.data) {
    return (
      <ErrorState
        message={employeeQuery.error instanceof Error ? employeeQuery.error.message : undefined}
        onRetry={() => void employeeQuery.refetch()}
      />
    );
  }

  const handleUpdate = async (values: EmployeeFormValues) => {
    if (!id) return;
    setIsSubmitting(true);
    try {
      await apiRequest<EmployeeDetail>(`/employees/${id}`, {
        method: 'PUT',
        body: toEmployeeApiPayload(values),
      });
      notifySuccess('Employee updated');
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/employees/${id}`);
    } catch (err) {
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${employeeQuery.data.full_name}`}
        description={`Employee Number: ${employeeQuery.data.employee_number}. Employment or organizational changes are logged with the effective date.`}
      />
      <EmployeeForm
        initialData={employeeQuery.data}
        isSubmitting={isSubmitting}
        submitLabel="Save Changes"
        onSubmit={handleUpdate}
        onCancel={() => navigate(`/employees/${id}`)}
      />
    </div>
  );
}

export default EditEmployeePage;
