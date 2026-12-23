import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  const [duplicateNikEmp, setDuplicateNikEmp] = useState<{
    id: string;
    employee_number: string;
    full_name: string;
  } | null>(null);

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
    setDuplicateNikEmp(null);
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
        notifySuccess('Employee updated');
      }
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/employees/${id}`);
    } catch (err) {
      if (
        err instanceof ApiError &&
        ['DUPLICATE_NIK', 'DUPLICATE_NPWP', 'DUPLICATE_PHONE_NUMBER', 'DUPLICATE_EMPLOYEE_NUMBER'].includes(
          err.code
        )
      ) {
        const details = err.details as {
          existing_employee?: { id: string; employee_number: string; full_name: string };
        };
        if (details?.existing_employee) setDuplicateNikEmp(details.existing_employee);
      }
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Employee"
        description="Employment or organizational changes are logged with the effective date."
      />
      {duplicateNikEmp ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span className="font-semibold">NIK ganda terdeteksi:</span> NIK sudah terdaftar atas nama{' '}
          <Link to={`/employees/${duplicateNikEmp.id}`} className="font-semibold underline">
            {duplicateNikEmp.full_name} ({duplicateNikEmp.employee_number})
          </Link>
          .
        </div>
      ) : null}
      <EmployeeForm
        initialData={employeeQuery.data}
        isSubmitting={isSubmitting}
        submitLabel="Save Changes"
        onSubmit={handleUpdate}
        onCancel={() => navigate('/employees')}
      />
    </div>
  );
}

export default EditEmployeePage;
