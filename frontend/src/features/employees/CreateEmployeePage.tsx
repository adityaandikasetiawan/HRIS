import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import type { EmployeeDetail } from '@/types/api';
import { PageHeader } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { EmployeeForm, toEmployeeApiPayload, type EmployeeFormValues } from './EmployeeForm';

interface DuplicateNikInfo {
  id: string;
  employee_number: string;
  full_name: string;
  message: string;
}

export function CreateEmployeePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateNik, setDuplicateNik] = useState<DuplicateNikInfo | null>(null);

  const handleCreate = async (values: EmployeeFormValues) => {
    setIsSubmitting(true);
    setDuplicateNik(null);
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
      notifyError('Failed to create employee', err instanceof ApiError ? err.message : undefined);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Employee"
        description="Onboard a new employee with identity, organizational placement, family, and payroll bank details."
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
        isSubmitting={isSubmitting}
        submitLabel="Create Employee"
        onSubmit={handleCreate}
        onCancel={() => navigate('/employees')}
      />
    </div>
  );
}

export default CreateEmployeePage;
