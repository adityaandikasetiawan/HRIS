import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  const [duplicateNikEmp, setDuplicateNikEmp] = useState<{
    id: string;
    employee_number: string;
    full_name: string;
    department_name?: string | null;
    position_name?: string | null;
  } | null>(null);

  const handleCreate = async (values: EmployeeFormValues) => {
    setIsSubmitting(true);
    setDuplicateNikEmp(null);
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
      if (
        err instanceof ApiError &&
        ['DUPLICATE_NIK', 'DUPLICATE_NPWP', 'DUPLICATE_PHONE_NUMBER', 'DUPLICATE_EMPLOYEE_NUMBER'].includes(
          err.code
        )
      ) {
        const details = err.details as {
          existing_employee?: {
            id: string;
            employee_number: string;
            full_name: string;
            department_name?: string | null;
            position_name?: string | null;
          };
        };
        if (details?.existing_employee) {
          setDuplicateNikEmp(details.existing_employee);
        }
      }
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
      {duplicateNikEmp ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span className="font-semibold">NIK ganda terdeteksi:</span> NIK sudah terdaftar atas nama{' '}
          <Link to={`/employees/${duplicateNikEmp.id}`} className="font-semibold underline">
            {duplicateNikEmp.full_name} ({duplicateNikEmp.employee_number})
          </Link>
          {duplicateNikEmp.department_name ? ` · ${duplicateNikEmp.department_name}` : ''}
          {duplicateNikEmp.position_name ? ` (${duplicateNikEmp.position_name})` : ''}.
        </div>
      ) : null}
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
