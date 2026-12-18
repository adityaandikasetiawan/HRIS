import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { EmployeeDetail } from '@/types/api';
import { PageHeader } from '@/components/shared';
import { useToast } from '@/components/ui/toast';
import { EmployeeForm, toEmployeeApiPayload, type EmployeeFormValues } from './EmployeeForm';

export function CreateEmployeePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async (values: EmployeeFormValues) => {
    setIsSubmitting(true);
    try {
      const res = await apiRequest<EmployeeDetail>('/employees', {
        method: 'POST',
        body: toEmployeeApiPayload(values),
      });
      notifySuccess('Employee created', `${res.data.full_name} (${res.data.employee_number})`);
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/employees/${res.data.id}`, { replace: true });
    } catch (err) {
      notifyError('Failed to create employee', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Employee"
        description="Onboard a new employee with organizational placement and initial employment history."
      />
      <EmployeeForm
        isSubmitting={isSubmitting}
        submitLabel="Create Employee"
        onSubmit={handleCreate}
        onCancel={() => navigate('/employees')}
      />
    </div>
  );
}

export default CreateEmployeePage;
