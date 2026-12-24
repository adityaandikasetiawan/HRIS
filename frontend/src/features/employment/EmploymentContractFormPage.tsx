import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, ArrowLeft, ShieldAlert } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  ContractCategory,
  ContractPolicyVersion,
  EmployeeListItem,
  EmploymentContractRecord,
} from '@/types/api';
import {
  DatePicker,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const CONTRACT_TYPE_OPTIONS: Array<{ label: string; value: ContractCategory }> = [
  { label: 'PKWT (Perjanjian Kerja Waktu Tertentu)', value: 'PKWT' },
  { label: 'PKWTT (Perjanjian Kerja Waktu Tidak Tertentu)', value: 'PKWTT' },
  { label: 'Probation (Masa Percobaan)', value: 'PROBATION' },
  { label: 'Internship (Pemagangan)', value: 'INTERNSHIP' },
  { label: 'Outsource (Alih Daya)', value: 'OUTSOURCE' },
];

const contractFormSchema = z
  .object({
    employee_id: z.string().min(1, 'Karyawan wajib dipilih'),
    contract_type: z.enum(['PKWT', 'PKWTT', 'PROBATION', 'INTERNSHIP', 'OUTSOURCE']),
    start_date: z.string().min(1, 'Tanggal mulai wajib diisi'),
    end_date: z.string().optional(),
    probation_end_date: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.contract_type !== 'PKWTT' && !val.end_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_date'],
        message: 'Tanggal berakhir wajib diisi untuk kontrak non-PKWTT',
      });
    }
    if (val.end_date && val.start_date && val.end_date < val.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_date'],
        message: 'Tanggal berakhir tidak boleh lebih awal dari tanggal mulai',
      });
    }
  });

type ContractFormValues = z.infer<typeof contractFormSchema>;

function approxMonths(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`).getTime();
  const e = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.max(1, Math.round((e - s) / 86_400_000 / 30));
}

function nextDayIso(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export default function EmploymentContractFormPage() {
  const { id: sourceContractId } = useParams<{ id: string }>();
  const isRenewal = Boolean(sourceContractId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();

  const [acknowledgeWarnings, setAcknowledgeWarnings] = useState(false);
  const [serverConflict, setServerConflict] = useState<string | null>(null);

  const employeesQuery = useQuery({
    queryKey: ['employees', 'contract-form-options'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?per_page=100')).data,
  });

  const policiesQuery = useQuery({
    queryKey: ['employment', 'policies'],
    queryFn: async () => (await apiRequest<ContractPolicyVersion[]>('/employment/policies')).data,
  });

  const sourceContractQuery = useQuery({
    queryKey: ['employment', 'contracts', sourceContractId],
    queryFn: async () =>
      (await apiRequest<EmploymentContractRecord>(`/employment/contracts/${sourceContractId}`)).data,
    enabled: isRenewal,
  });

  const form = useForm<ContractFormValues>({
    resolver: zodResolver(contractFormSchema),
    defaultValues: {
      employee_id: '',
      contract_type: 'PKWT',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: '',
      probation_end_date: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (isRenewal && sourceContractQuery.data) {
      const src = sourceContractQuery.data;
      const defaultStart = src.end_date ? nextDayIso(src.end_date) : new Date().toISOString().slice(0, 10);
      form.reset({
        employee_id: src.employee_id,
        contract_type: src.contract_type,
        start_date: defaultStart,
        end_date: '',
        probation_end_date: '',
        notes: `Perpanjangan dari ${src.contract_number}`,
      });
    }
  }, [isRenewal, sourceContractQuery.data, form]);

  const activePolicy = (policiesQuery.data ?? []).find((p) => p.is_active) ?? policiesQuery.data?.[0];
  const watchedType = form.watch('contract_type');
  const watchedStart = form.watch('start_date');
  const watchedEnd = form.watch('end_date');
  const watchedProbEnd = form.watch('probation_end_date');

  const activeRule = useMemo(
    () => activePolicy?.rules.find((r) => r.contract_type === watchedType),
    [activePolicy, watchedType]
  );

  // Client-side preview of BL-03-01 policy evaluation
  const policyFeedback = useMemo(() => {
    if (!activeRule) return { mode: 'WARN' as const, messages: [] as string[] };
    const messages: string[] = [];
    const nextExt = isRenewal ? (sourceContractQuery.data?.extension_sequence ?? 0) + 1 : 0;

    if (watchedStart && watchedEnd && activeRule.max_duration_months !== null) {
      const months = approxMonths(watchedStart, watchedEnd);
      if (months > activeRule.max_duration_months) {
        messages.push(
          `Durasi ${months} bulan melebihi batas kebijakan ${watchedType} (${activeRule.max_duration_months} bulan).`
        );
      }
    }
    if (activeRule.max_extensions !== null && nextExt > activeRule.max_extensions) {
      messages.push(
        `Perpanjangan ke-${nextExt} melebihi batas maksimal ${activeRule.max_extensions}x.`
      );
    }
    if (watchedStart && watchedProbEnd && activeRule.probation_max_months !== null) {
      const pMonths = approxMonths(watchedStart, watchedProbEnd);
      if (activeRule.probation_max_months === 0) {
        messages.push(`Jenis ${watchedType} tidak memperbolehkan masa percobaan.`);
      } else if (pMonths > activeRule.probation_max_months) {
        messages.push(
          `Masa percobaan (${pMonths} bulan) melebihi batas maksimal ${activeRule.probation_max_months} bulan.`
        );
      }
    }
    return { mode: activeRule.enforcement_mode, messages };
  }, [activeRule, isRenewal, sourceContractQuery.data, watchedType, watchedStart, watchedEnd, watchedProbEnd]);

  const submitMutation = useMutation({
    mutationFn: async (values: ContractFormValues) => {
      setServerConflict(null);
      const endpoint = isRenewal
        ? `/employment/contracts/${sourceContractId}/renew`
        : '/employment/contracts';
      return apiRequest<EmploymentContractRecord>(endpoint, {
        method: 'POST',
        body: {
          employee_id: values.employee_id,
          contract_type: values.contract_type,
          start_date: values.start_date,
          end_date: values.contract_type === 'PKWTT' ? null : values.end_date || null,
          probation_end_date: values.probation_end_date || null,
          notes: values.notes || undefined,
          acknowledge_warnings: acknowledgeWarnings,
        },
      });
    },
    onSuccess: (res) => {
      notifySuccess(
        isRenewal ? 'Perpanjangan kontrak tersimpan' : 'Kontrak baru tersimpan',
        `Nomor kontrak ${res.data.contract_number} telah tercatat.`
      );
      void queryClient.invalidateQueries({ queryKey: ['employment'] });
      navigate('/employment/contracts');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setServerConflict(err.message);
        notifyError('Validasi kontrak gagal', err.message);
      } else {
        notifyError('Gagal menyimpan kontrak', 'Terjadi kesalahan tidak terduga');
      }
    },
  });

  if (isRenewal && sourceContractQuery.isLoading) {
    return <LoadingState label="Memuat data kontrak asal..." />;
  }
  if (isRenewal && sourceContractQuery.isError) {
    return (
      <ErrorState
        title="Kontrak asal tidak ditemukan"
        onRetry={() => void sourceContractQuery.refetch()}
      />
    );
  }

  const isBlocked = policyFeedback.messages.length > 0 && policyFeedback.mode === 'BLOCK';
  const hasWarnings = policyFeedback.messages.length > 0 && policyFeedback.mode === 'WARN';

  const employeeOptions = (employeesQuery.data ?? []).map((e) => ({
    label: `${e.full_name} (${e.employee_number})`,
    value: e.id,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={isRenewal ? 'Perpanjangan Kontrak Kerja' : 'Formulir Kontrak Kerja Baru'}
        description={
          isRenewal && sourceContractQuery.data
            ? `Memperpanjang ${sourceContractQuery.data.contract_number} milik ${sourceContractQuery.data.employee_name}. Kontrak lama akan ditutup otomatis pada H-1 tanggal mulai baru.`
            : 'Catat kontrak PKWT, PKWTT, Probation, Magang, atau Alih Daya dengan validasi aturan berversi dan anti-overlap.'
        }
        actions={
          <Button variant="outline" asChild>
            <Link to="/employment/contracts">
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Detail Kontrak</CardTitle>
            <CardDescription>
              Sistem akan menolak dua kontrak aktif yang tanggalnya tumpang tindih (BL-03-03).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit((values) => submitMutation.mutate(values))}
              className="space-y-4"
            >
              {serverConflict ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <div className="font-semibold">Penolakan Aturan / Konflik Kontrak</div>
                    <p className="mt-0.5">{serverConflict}</p>
                  </div>
                </div>
              ) : null}

              <FormField
                label="Karyawan"
                required
                error={form.formState.errors.employee_id?.message}
              >
                {isRenewal && sourceContractQuery.data ? (
                  <Input
                    value={`${sourceContractQuery.data.employee_name} (${sourceContractQuery.data.employee_number})`}
                    readOnly
                    disabled
                  />
                ) : (
                  <SearchableSelect
                    value={form.watch('employee_id')}
                    onChange={(val) =>
                      form.setValue('employee_id', val, { shouldValidate: true })
                    }
                    options={employeeOptions}
                    placeholder="Pilih karyawan..."
                  />
                )}
              </FormField>

              <FormField
                label="Jenis Hubungan Kerja"
                required
                error={form.formState.errors.contract_type?.message}
              >
                <SearchableSelect
                  value={watchedType}
                  onChange={(val) => {
                    form.setValue('contract_type', val as ContractCategory, {
                      shouldValidate: true,
                    });
                    setAcknowledgeWarnings(false);
                  }}
                  options={CONTRACT_TYPE_OPTIONS}
                  placeholder="Pilih jenis kontrak..."
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Tanggal Mulai"
                  required
                  htmlFor="contract-start-date"
                  error={form.formState.errors.start_date?.message}
                >
                  <DatePicker
                    id="contract-start-date"
                    value={form.watch('start_date') ?? ''}
                    onChange={(val) =>
                      form.setValue('start_date', val, { shouldValidate: true })
                    }
                    placeholder="Pilih tanggal mulai"
                  />
                </FormField>

                <FormField
                  label="Tanggal Berakhir"
                  required={watchedType !== 'PKWTT'}
                  htmlFor="contract-end-date"
                  hint={watchedType === 'PKWTT' ? 'Kosongkan untuk karyawan tetap (PKWTT)' : undefined}
                  error={form.formState.errors.end_date?.message}
                >
                  <DatePicker
                    id="contract-end-date"
                    value={form.watch('end_date') ?? ''}
                    onChange={(val) =>
                      form.setValue('end_date', val, { shouldValidate: true })
                    }
                    disabled={watchedType === 'PKWTT'}
                    placeholder="Pilih tanggal berakhir"
                    allowClear
                  />
                </FormField>
              </div>

              <FormField
                label="Akhir Masa Percobaan (Opsional)"
                htmlFor="contract-probation-end-date"
                hint="PKWT tidak diperbolehkan memiliki masa percobaan sesuai regulasi."
              >
                <DatePicker
                  id="contract-probation-end-date"
                  value={form.watch('probation_end_date') ?? ''}
                  onChange={(val) =>
                    form.setValue('probation_end_date', val, { shouldValidate: true })
                  }
                  placeholder="Pilih akhir masa percobaan"
                  allowClear
                />
              </FormField>

              <FormField label="Catatan Kontrak">
                <Input
                  placeholder="Keterangan tambahan, addendum, atau alasan perpanjangan..."
                  {...form.register('notes')}
                />
              </FormField>

              {isBlocked ? (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                    Diblokir Kebijakan ({activePolicy?.version} · Mode BLOCK)
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {policyFeedback.messages.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {hasWarnings ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Peringatan Kebijakan ({activePolicy?.version} · Mode WARN)
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {policyFeedback.messages.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                  <label className="mt-2.5 flex items-center gap-2 font-medium text-amber-950">
                    <input
                      type="checkbox"
                      checked={acknowledgeWarnings}
                      onChange={(e) => setAcknowledgeWarnings(e.target.checked)}
                    />
                    Saya memahami peringatan di atas dan tetap melanjutkan penyimpanan.
                  </label>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" asChild>
                  <Link to="/employment/contracts">Batal</Link>
                </Button>
                <Button
                  type="submit"
                  disabled={
                    submitMutation.isPending || isBlocked || (hasWarnings && !acknowledgeWarnings)
                  }
                >
                  {submitMutation.isPending
                    ? 'Menyimpan...'
                    : isRenewal
                      ? 'Simpan Perpanjangan'
                      : 'Simpan Kontrak'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Policy reference card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ringkasan Aturan Aktif</CardTitle>
            <CardDescription>
              Versi {activePolicy?.version ?? '—'} · Efektif{' '}
              {activePolicy ? formatDateDMY(activePolicy.effective_date) : '—'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {activeRule ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Mode Penegakan</span>
                  <Badge variant={activeRule.enforcement_mode === 'BLOCK' ? 'danger' : 'warning'}>
                    {activeRule.enforcement_mode === 'BLOCK' ? 'Blokir (BLOCK)' : 'Peringatan (WARN)'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Batas Durasi</span>
                  <span className="font-semibold text-slate-900">
                    {activeRule.max_duration_months !== null
                      ? `${activeRule.max_duration_months} bulan`
                      : 'Tidak terbatas'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Maks Perpanjangan</span>
                  <span className="font-semibold text-slate-900">
                    {activeRule.max_extensions !== null
                      ? `${activeRule.max_extensions} kali`
                      : 'Tidak terbatas'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Maks Masa Percobaan</span>
                  <span className="font-semibold text-slate-900">
                    {activeRule.probation_max_months !== null
                      ? `${activeRule.probation_max_months} bulan`
                      : 'Tidak dibatasi'}
                  </span>
                </div>
                <p className="rounded-md bg-slate-50 p-2.5 text-slate-600">{activeRule.notes}</p>
              </>
            ) : (
              <p className="text-slate-500">Aturan untuk jenis kontrak ini belum dikonfigurasi.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
