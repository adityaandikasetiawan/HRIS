import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { EmployeeDetail } from '@/types/api';
import { ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useToast } from '@/components/ui/toast';
import { EmployeeForm, toEmployeeApiPayload, type EmployeeFormValues } from './EmployeeForm';

export function EmployeePlacementPage() {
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
    return <LoadingState label="Loading employment placement..." />;
  }

  if (employeeQuery.isError || !employeeQuery.data) {
    return (
      <ErrorState
        message={employeeQuery.error instanceof Error ? employeeQuery.error.message : undefined}
        onRetry={() => void employeeQuery.refetch()}
      />
    );
  }

  const handleUpdatePlacement = async (values: EmployeeFormValues) => {
    if (!id) return;
    setIsSubmitting(true);
    try {
      const res = await apiRequest<EmployeeDetail>(`/employees/${id}`, {
        method: 'PUT',
        body: toEmployeeApiPayload(values),
      });
      const meta = res.meta as
        | { pending_approval?: boolean; scheduled?: boolean; message?: string }
        | undefined;
      if (meta?.pending_approval) {
        notifySuccess('Submitted for HRM approval', meta.message);
      } else if (meta?.scheduled) {
        notifySuccess('Change scheduled', meta.message);
      } else {
        notifySuccess('Employment & placement updated');
      }
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/employees');
    } catch (err) {
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employment & Placement Change"
        description={`${employeeQuery.data.full_name} (${employeeQuery.data.employee_number}) — Update employment status, organizational placement, or contract dates.`}
      />
      <EmployeeForm
        mode="placement"
        initialData={employeeQuery.data}
        isSubmitting={isSubmitting}
        submitLabel="Save Placement"
        onSubmit={handleUpdatePlacement}
        onCancel={() => navigate('/employees')}
      />
    </div>
  );
}

export default EmployeePlacementPage;
