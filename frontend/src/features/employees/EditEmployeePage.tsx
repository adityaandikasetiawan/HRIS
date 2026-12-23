import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { EmployeeDetail } from '@/types/api';
import { ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { EmployeeForm, toEmployeeApiPayload, type EmployeeFormValues } from './EmployeeForm';

interface DuplicateNikInfo {
  id: string;
  employee_number: string;
  full_name: string;
  message: string;
}

export function EditEmployeePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateNik, setDuplicateNik] = useState<DuplicateNikInfo | null>(null);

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
    setDuplicateNik(null);
    try {
      await apiRequest<EmployeeDetail>(`/employees/${id}`, {
        method: 'PUT',
        body: toEmployeeApiPayload(values),
      });
      const today = new Date().toISOString().slice(0, 10);
      const isFuture = Boolean(values.effective_date && values.effective_date > today);
      notifySuccess(
        'Employee updated',
        isFuture
          ? `Perubahan dengan tanggal efektif ${values.effective_date} dijadwalkan untuk job harian (BL-01-03).`
          : 'Perubahan oleh HR langsung berlaku sesuai tanggal efektif (BL-01-02).'
      );
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/employees/${id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE_NIK') {
        const existing = err.details?.existing_employee as
          | { id: string; employee_number: string; full_name: string }
          | undefined;
        setDuplicateNik({
          id: existing?.id ?? '',
          employee_number: existing?.employee_number ?? '-',
          full_name: existing?.full_name ?? 'Existing Employee',
          message: err.message,
        });
      }
      notifyError('Update failed', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${employeeQuery.data.full_name}`}
        description={`Employee Number: ${employeeQuery.data.employee_number}. HR changes apply immediately on effective date or are scheduled for future dates.`}
      />
      {duplicateNik ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Penyimpanan diblokir — NIK ganda terdeteksi (BL-01-01)</p>
              <p className="mt-0.5 text-xs text-rose-800">{duplicateNik.message}</p>
            </div>
          </div>
          {duplicateNik.id ? (
            <Button variant="outline" size="sm" asChild className="shrink-0 border-rose-300 bg-white text-rose-800 hover:bg-rose-100">
              <Link to={`/employees/${duplicateNik.id}`}>
                Lihat {duplicateNik.full_name} ({duplicateNik.employee_number})
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}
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
