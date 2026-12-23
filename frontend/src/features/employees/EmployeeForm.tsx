import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Briefcase, ChevronLeft, ChevronRight, CreditCard, MapPin, PhoneCall, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/lib/api-client';
import type {
  BranchItem,
  DepartmentItem,
  DivisionItem,
  EmployeeDetail,
  EmployeeListItem,
  JobLevelItem,
  PositionItem,
} from '@/types/api';
import { DatePicker, DateRangePicker, FormField, SearchableSelect } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const employeeFormSchema = z
  .object({
    user_id: z.string().optional(),
    employee_number: z.string().max(50).optional(),
    full_name: z.string().min(2, 'Full name is required').max(150),
    preferred_name: z.string().max(100).optional(),
    gender: z.string().min(1, 'Gender is required'),
    place_of_birth: z.string().min(1, 'Place of birth is required'),
    date_of_birth: z.string().min(1, 'Date of birth is required'),
    marital_status: z.string().min(1, 'Marital status is required'),
    nationality: z.string().min(1, 'Nationality is required'),
    personal_email: z.string().email('Valid personal email is required'),
    company_email: z.string().email('Valid company email is required'),
    phone_number: z.string().regex(/^\d+$/, 'Phone number must contain digits only'),
    join_date: z.string().min(1, 'Join date is required'),
    employment_type: z.string().min(1, 'Employment type is required'),
    employment_status: z.string().min(1, 'Employment status is required'),
    branch_id: z.string().min(1, 'Branch is required'),
    department_id: z.string().min(1, 'Department is required'),
    division_id: z.string().optional(),
    position_id: z.string().min(1, 'Position is required'),
    job_level_id: z.string().min(1, 'Job level is required'),
    direct_manager_id: z.string().optional(),
    contract_start_date: z.string().optional(),
    contract_end_date: z.string().optional(),
    probation_end_date: z.string().optional(),
    nik: z.string().regex(/^\d{16}$/, 'NIK must be exactly 16 digits'),
    npwp: z.string().regex(/^\d+$/, 'NPWP must contain digits only'),
    bpjs_kesehatan: z.string().regex(/^\d+$/, 'BPJS Kesehatan must contain digits only'),
    bpjs_ketenagakerjaan: z.string().regex(/^\d+$/, 'BPJS Ketenagakerjaan must contain digits only'),
    bank_name: z.string().min(1, 'Bank name is required'),
    bank_account_number: z.string().regex(/^\d+$/, 'Bank account number must contain digits only'),
    bank_account_holder: z.string().min(1, 'Account holder name is required'),
    street_address: z.string().min(1, 'Street address is required'),
    address_city: z.string().min(1, 'City is required'),
    address_province: z.string().min(1, 'Province is required'),
    address_postal_code: z.string().regex(/^\d+$/, 'Postal code must contain digits only'),
    address_country: z.string().min(1, 'Country is required'),
    emergency_contact_name: z.string().min(1, 'Emergency contact name is required'),
    emergency_contact_relationship: z.string().min(1, 'Relationship is required'),
    emergency_contact_phone: z.string().regex(/^\d+$/, 'Emergency phone must contain digits only'),
    effective_date: z.string().optional(),
    change_reason: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.contract_start_date && data.contract_end_date) {
        return data.contract_end_date >= data.contract_start_date;
      }
      return true;
    },
    {
      message: 'Contract end date must be on or after start date',
      path: ['contract_end_date'],
    }
  );

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export function toEmployeeApiPayload(values: EmployeeFormValues) {
  const hasAddress = Boolean(values.street_address?.trim());
  const hasContact =
    Boolean(values.emergency_contact_name?.trim()) &&
    Boolean(values.emergency_contact_phone?.trim());

  return {
    user_id: values.user_id || null,
    employee_number: values.employee_number?.trim() || undefined,
    full_name: values.full_name.trim(),
    preferred_name: values.preferred_name?.trim() || null,
    gender: values.gender || null,
    place_of_birth: values.place_of_birth?.trim() || null,
    date_of_birth: values.date_of_birth || null,
    marital_status: values.marital_status || null,
    nationality: values.nationality?.trim() || null,
    personal_email: values.personal_email?.trim() || null,
    company_email: values.company_email?.trim() || null,
    phone_number: values.phone_number?.trim() || null,
    join_date: values.join_date,
    employment_type: values.employment_type,
    employment_status: values.employment_status,
    branch_id: values.branch_id,
    department_id: values.department_id,
    division_id: values.division_id || null,
    position_id: values.position_id,
    job_level_id: values.job_level_id,
    direct_manager_id: values.direct_manager_id || null,
    contract_start_date: values.contract_start_date || null,
    contract_end_date: values.contract_end_date || null,
    probation_end_date: values.probation_end_date || null,
    nik: values.nik?.trim() || null,
    npwp: values.npwp?.trim() || null,
    bpjs_kesehatan: values.bpjs_kesehatan?.trim() || null,
    bpjs_ketenagakerjaan: values.bpjs_ketenagakerjaan?.trim() || null,
    bank_name: values.bank_name?.trim() || null,
    bank_account_number: values.bank_account_number?.trim() || null,
    bank_account_holder: values.bank_account_holder?.trim() || null,
    addresses: hasAddress
      ? [
          {
            address_type: 'RESIDENTIAL',
            street_address: values.street_address!.trim(),
            city: values.address_city?.trim() || null,
            province: values.address_province?.trim() || null,
            postal_code: values.address_postal_code?.trim() || null,
            country: values.address_country?.trim() || 'Indonesia',
            is_primary: true,
          },
        ]
      : undefined,
    contacts: hasContact
      ? [
          {
            contact_type: 'EMERGENCY',
            contact_name: values.emergency_contact_name!.trim(),
            relationship: values.emergency_contact_relationship?.trim() || null,
            phone_number: values.emergency_contact_phone!.trim(),
            email: null,
            is_primary: true,
          },
        ]
      : undefined,
    residential_address: hasAddress
      ? {
          address_type: 'RESIDENTIAL',
          street_address: values.street_address!.trim(),
          city: values.address_city?.trim() || null,
          province: values.address_province?.trim() || null,
          postal_code: values.address_postal_code?.trim() || null,
          country: values.address_country?.trim() || 'Indonesia',
          is_primary: true,
        }
      : null,
    emergency_contact: hasContact
      ? {
          contact_type: 'EMERGENCY',
          contact_name: values.emergency_contact_name!.trim(),
          relationship: values.emergency_contact_relationship?.trim() || null,
          phone_number: values.emergency_contact_phone!.trim(),
          email: null,
          is_primary: true,
        }
      : null,
    effective_date: values.effective_date || null,
    change_reason: values.change_reason?.trim() || null,
  };
}

interface EmployeeFormProps {
  initialData?: EmployeeDetail;
  mode?: 'create' | 'edit' | 'placement';
  isSubmitting: boolean;
  submitLabel: string;
  onSubmit: (values: EmployeeFormValues) => Promise<void>;
  onCancel: () => void;
}

export function EmployeeForm({
  initialData,
  mode,
  isSubmitting,
  submitLabel,
  onSubmit,
  onCancel,
}: EmployeeFormProps) {
  const formMode = mode ?? (initialData ? 'edit' : 'create');
  const primaryAddress =
    initialData?.addresses.find((a) => a.is_primary) ?? initialData?.addresses[0];
  const primaryContact =
    initialData?.contacts.find((c) => c.is_primary) ?? initialData?.contacts[0];

  const [activeStep, setActiveStep] = useState(0);
  const [isCheckingUnique, setIsCheckingUnique] = useState(false);

  const allSteps: Array<{
    id: 'personal' | 'placement' | 'address' | 'bank';
    title: string;
    icon: typeof User;
    fields: Array<keyof EmployeeFormValues>;
  }> = [
    {
      id: 'personal',
      title: 'Personal Information',
      icon: User,
      fields: [
        'nik',
        'full_name',
        'npwp',
        'gender',
        'place_of_birth',
        'date_of_birth',
        'marital_status',
        'nationality',
        'phone_number',
        'company_email',
        'personal_email',
      ],
    },
    {
      id: 'placement',
      title: 'Employment & Placement',
      icon: Briefcase,
      fields: [
        'join_date',
        'employment_type',
        'employment_status',
        'branch_id',
        'department_id',
        'position_id',
        'job_level_id',
        'contract_end_date',
      ],
    },
    {
      id: 'address',
      title: 'Address & Emergency Contact',
      icon: MapPin,
      fields: [
        'street_address',
        'address_city',
        'address_province',
        'address_postal_code',
        'address_country',
        'emergency_contact_name',
        'emergency_contact_relationship',
        'emergency_contact_phone',
      ],
    },
    {
      id: 'bank',
      title: 'BPJS & Bank Account',
      icon: CreditCard,
      fields: [
        'bpjs_kesehatan',
        'bpjs_ketenagakerjaan',
        'bank_name',
        'bank_account_number',
        'bank_account_holder',
      ],
    },
  ];

  const steps = allSteps.filter((step) => {
    if (formMode === 'placement') return step.id === 'placement';
    if (formMode === 'edit') return step.id !== 'placement';
    return true;
  });

  const activeStepId = steps[activeStep]?.id ?? steps[0]?.id;

  const {
    register,
    watch,
    setValue,
    setError,
    getValues,
    trigger,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      user_id: initialData?.user_id ?? '',
      employee_number: initialData?.employee_number ?? '',
      full_name: initialData?.full_name ?? '',
      preferred_name: initialData?.preferred_name ?? '',
      gender: initialData?.gender ?? '',
      place_of_birth: initialData?.place_of_birth ?? '',
      date_of_birth: initialData?.date_of_birth ?? '',
      marital_status: initialData?.marital_status ?? '',
      nationality: initialData?.nationality ?? 'Indonesia',
      personal_email: initialData?.personal_email ?? '',
      company_email: initialData?.company_email ?? '',
      phone_number: initialData?.phone_number ?? '',
      join_date: initialData?.join_date ?? new Date().toISOString().slice(0, 10),
      employment_type: initialData?.employment_type ?? '',
      employment_status: initialData?.employment_status ?? '',
      branch_id: initialData?.branch_id ?? '',
      department_id: initialData?.department_id ?? '',
      division_id: initialData?.division_id ?? '',
      position_id: initialData?.position_id ?? '',
      job_level_id: initialData?.job_level_id ?? '',
      direct_manager_id: initialData?.direct_manager_id ?? '',
      contract_start_date: initialData?.contract_start_date ?? '',
      contract_end_date: initialData?.contract_end_date ?? '',
      probation_end_date: initialData?.probation_end_date ?? '',
      nik: initialData?.nik ?? '',
      npwp: initialData?.npwp ?? '',
      bpjs_kesehatan: initialData?.bpjs_kesehatan ?? initialData?.bpjs_kesehatan_number ?? '',
      bpjs_ketenagakerjaan:
        initialData?.bpjs_ketenagakerjaan ?? initialData?.bpjs_ketenagakerjaan_number ?? '',
      bank_name: initialData?.bank_name ?? initialData?.bank_account?.bank_name ?? '',
      bank_account_number:
        initialData?.bank_account_number ?? initialData?.bank_account?.account_number ?? '',
      bank_account_holder:
        initialData?.bank_account_holder ?? initialData?.bank_account?.account_holder_name ?? '',
      street_address: primaryAddress?.street_address ?? '',
      address_city: primaryAddress?.city ?? '',
      address_province: primaryAddress?.province ?? '',
      address_postal_code: primaryAddress?.postal_code ?? '',
      address_country: primaryAddress?.country ?? 'Indonesia',
      emergency_contact_name: primaryContact?.contact_name ?? '',
      emergency_contact_relationship: primaryContact?.relationship ?? '',
      emergency_contact_phone: primaryContact?.phone_number ?? '',
      effective_date: new Date().toISOString().slice(0, 10),
      change_reason: '',
    },
  });

  const selectedDeptId = watch('department_id');
  const selectedPositionId = watch('position_id');

  const branchesQuery = useQuery({
    queryKey: ['branches', 'form-lookup'],
    queryFn: async () =>
      (await apiRequest<BranchItem[]>('/branches?per_page=100&is_active=true')).data,
  });
  const departmentsQuery = useQuery({
    queryKey: ['departments', 'form-lookup'],
    queryFn: async () =>
      (await apiRequest<DepartmentItem[]>('/departments?per_page=100&is_active=true')).data,
  });
  const divisionsQuery = useQuery({
    queryKey: ['divisions', 'form-lookup'],
    queryFn: async () =>
      (await apiRequest<DivisionItem[]>('/divisions?per_page=100&is_active=true')).data,
  });
  const positionsQuery = useQuery({
    queryKey: ['positions', 'form-lookup'],
    queryFn: async () =>
      (await apiRequest<PositionItem[]>('/positions?per_page=100&is_active=true')).data,
  });
  const jobLevelsQuery = useQuery({
    queryKey: ['job-levels', 'form-lookup'],
    queryFn: async () =>
      (await apiRequest<JobLevelItem[]>('/job-levels?per_page=100&is_active=true')).data,
  });
  const managersQuery = useQuery({
    queryKey: ['employees', 'manager-lookup'],
    queryFn: async () =>
      (await apiRequest<EmployeeListItem[]>('/employees?per_page=100&is_active=true')).data,
  });

  const filteredDivisions = (divisionsQuery.data ?? []).filter(
    (d) => !selectedDeptId || d.department_id === selectedDeptId
  );

  useEffect(() => {
    if (!selectedPositionId || initialData) return;
    const pos = positionsQuery.data?.find((p) => p.id === selectedPositionId);
    if (pos) {
      setValue('job_level_id', pos.job_level_id, { shouldValidate: true });
    }
  }, [selectedPositionId, positionsQuery.data, setValue, initialData]);

  const handleNextStep = async () => {
    const stepFields = steps[activeStep]?.fields ?? [];
    if (stepFields.length > 0) {
      const valid = await trigger(stepFields);
      if (!valid) return;
    }
    if (activeStepId === 'personal') {
      setIsCheckingUnique(true);
      try {
        const vals = getValues();
        const res = await apiRequest<{
          valid: boolean;
          conflicts: Array<{
            field: 'employee_number' | 'nik' | 'npwp' | 'phone_number';
            message: string;
          }>;
        }>('/employees/check-uniqueness', {
          method: 'POST',
          body: {
            employee_number: vals.employee_number,
            nik: vals.nik,
            npwp: vals.npwp,
            phone_number: vals.phone_number,
            exclude_id: initialData?.id ?? null,
          },
        });
        if (!res.data.valid && res.data.conflicts.length > 0) {
          for (const conflict of res.data.conflicts) {
            setError(conflict.field, { type: 'manual', message: conflict.message });
          }
          return;
        }
      } catch {
        // Fallback to server-side submit validation if uniqueness endpoint is unavailable
      } finally {
        setIsCheckingUnique(false);
      }
    }
    setActiveStep((prev) => Math.min(steps.length - 1, prev + 1));
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Step Tabs */}
      {steps.length > 1 ? (
        <div
          className={cn(
            'grid gap-2 rounded-2xl border border-slate-200/80 bg-white p-2 sm:grid-cols-2',
            steps.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          )}
        >
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isActive = activeStep === index;
            const hasStepError = step.fields.some((f) => Boolean(errors[f]));
            return (
              <button
                key={step.title}
                type="button"
                onClick={() => setActiveStep(index)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-all',
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                )}
              >
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold',
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {index + 1}
                </span>
                <StepIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">{step.title}</span>
                {hasStepError ? (
                  <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-rose-400" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {activeStepId === 'personal' ? (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <User className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Personal Information</CardTitle>
              {initialData?.employee_number ? (
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Employee Number:{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {initialData.employee_number}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="NIK (KTP)" htmlFor="nik" error={errors.nik?.message} required>
            <Input
              id="nik"
              inputMode="numeric"
              maxLength={16}
              placeholder="16-digit NIK"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '').slice(0, 16);
              }}
              {...register('nik')}
            />
          </FormField>

          <FormField
            label="Full Name"
            htmlFor="full_name"
            error={errors.full_name?.message}
            required
          >
            <Input id="full_name" {...register('full_name')} />
          </FormField>

          <FormField
            label="Preferred Name"
            htmlFor="preferred_name"
            error={errors.preferred_name?.message}
          >
            <Input id="preferred_name" placeholder="Optional nickname" {...register('preferred_name')} />
          </FormField>

          <FormField label="NPWP" htmlFor="npwp" error={errors.npwp?.message} required>
            <Input
              id="npwp"
              inputMode="numeric"
              placeholder="e.g. 12.345.678.9-012.000"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('npwp')}
            />
          </FormField>

          <FormField label="Gender" htmlFor="gender" error={errors.gender?.message} required>
            <SearchableSelect
              id="gender"
              value={watch('gender') ?? ''}
              onChange={(val) =>
                setValue('gender', val, {
                  shouldValidate: true,
                })
              }
              placeholder="Select..."
              searchPlaceholder="Search gender..."
              allowClear
              options={[
                { value: 'MALE', label: 'Male' },
                { value: 'FEMALE', label: 'Female' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </FormField>

          <FormField label="Place of Birth" htmlFor="place_of_birth" error={errors.place_of_birth?.message} required>
            <Input id="place_of_birth" {...register('place_of_birth')} />
          </FormField>

          <FormField label="Date of Birth" htmlFor="date_of_birth" error={errors.date_of_birth?.message} required>
            <DatePicker
              id="date_of_birth"
              value={watch('date_of_birth') ?? ''}
              onChange={(val) => setValue('date_of_birth', val, { shouldValidate: true, shouldDirty: true })}
            />
          </FormField>

          <FormField label="Marital Status" htmlFor="marital_status" error={errors.marital_status?.message} required>
            <SearchableSelect
              id="marital_status"
              value={watch('marital_status') ?? ''}
              onChange={(val) =>
                setValue('marital_status', val, {
                  shouldValidate: true,
                })
              }
              placeholder="Select..."
              searchPlaceholder="Search marital status..."
              allowClear
              options={[
                { value: 'SINGLE', label: 'Single' },
                { value: 'MARRIED', label: 'Married' },
                { value: 'DIVORCED', label: 'Divorced' },
                { value: 'WIDOWED', label: 'Widowed' },
              ]}
            />
          </FormField>

          <FormField label="Nationality" htmlFor="nationality" error={errors.nationality?.message} required>
            <Input id="nationality" {...register('nationality')} />
          </FormField>

          <FormField label="Phone Number" htmlFor="phone_number" error={errors.phone_number?.message} required>
            <Input
              id="phone_number"
              inputMode="numeric"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('phone_number')}
            />
          </FormField>

          <FormField
            label="Company Email"
            htmlFor="company_email"
            error={errors.company_email?.message}
            required
          >
            <Input id="company_email" type="email" {...register('company_email')} />
          </FormField>

          <FormField
            label="Personal Email"
            htmlFor="personal_email"
            error={errors.personal_email?.message}
            required
          >
            <Input id="personal_email" type="email" {...register('personal_email')} />
          </FormField>
        </CardContent>
      </Card>
      ) : null}

      {activeStepId === 'placement' ? (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Briefcase className="h-4 w-4" />
            </div>
            <CardTitle>Employment & Organizational Placement</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField
            label="Join Date"
            htmlFor="join_date"
            error={errors.join_date?.message}
            required
          >
            <DatePicker
              id="join_date"
              value={watch('join_date') ?? ''}
              onChange={(val) => setValue('join_date', val, { shouldValidate: true, shouldDirty: true })}
            />
          </FormField>

          <FormField
            label="Employment Type"
            htmlFor="employment_type"
            required
            error={errors.employment_type?.message}
          >
            <SearchableSelect
              id="employment_type"
              value={watch('employment_type')}
              onChange={(val) =>
                setValue('employment_type', val, {
                  shouldValidate: true,
                })
              }
              placeholder="Select employment type"
              searchPlaceholder="Search employment type..."
              options={[
                { value: 'PERMANENT', label: 'Permanent' },
                { value: 'CONTRACT', label: 'Contract' },
                { value: 'PROBATION', label: 'Probation' },
                { value: 'INTERNSHIP', label: 'Internship' },
                { value: 'PART_TIME', label: 'Part Time' },
              ]}
            />
          </FormField>

          <FormField
            label="Employment Status"
            htmlFor="employment_status"
            required
            error={errors.employment_status?.message}
          >
            <SearchableSelect
              id="employment_status"
              value={watch('employment_status')}
              onChange={(val) =>
                setValue('employment_status', val, {
                  shouldValidate: true,
                })
              }
              placeholder="Select employment status"
              searchPlaceholder="Search status..."
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'PROBATION', label: 'Probation' },
                { value: 'ON_LEAVE', label: 'On Leave' },
                { value: 'RESIGNED', label: 'Resigned' },
                { value: 'TERMINATED', label: 'Terminated' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
            />
          </FormField>

          <FormField label="Branch" htmlFor="branch_id" error={errors.branch_id?.message} required>
            <SearchableSelect
              id="branch_id"
              value={watch('branch_id')}
              onChange={(val) => setValue('branch_id', val, { shouldValidate: true })}
              placeholder="Select branch..."
              searchPlaceholder="Search branch..."
              options={(branchesQuery.data ?? []).map((b) => ({
                value: b.id,
                label: b.branch_name,
                description: b.branch_code,
              }))}
            />
          </FormField>

          <FormField
            label="Department"
            htmlFor="department_id"
            error={errors.department_id?.message}
            required
          >
            <SearchableSelect
              id="department_id"
              value={watch('department_id')}
              onChange={(val) => {
                setValue('department_id', val, { shouldValidate: true });
                setValue('division_id', '');
              }}
              placeholder="Select department..."
              searchPlaceholder="Search department..."
              options={(departmentsQuery.data ?? []).map((d) => ({
                value: d.id,
                label: d.department_name,
                description: d.department_code,
              }))}
            />
          </FormField>

          <FormField label="Division" htmlFor="division_id">
            <SearchableSelect
              id="division_id"
              value={watch('division_id') ?? ''}
              onChange={(val) => setValue('division_id', val, { shouldValidate: true })}
              placeholder="None"
              searchPlaceholder="Search division..."
              allowClear
              options={filteredDivisions.map((dv) => ({
                value: dv.id,
                label: dv.division_name,
                description: dv.division_code,
              }))}
            />
          </FormField>

          <FormField
            label="Position"
            htmlFor="position_id"
            error={errors.position_id?.message}
            required
          >
            <SearchableSelect
              id="position_id"
              value={watch('position_id')}
              onChange={(val) => setValue('position_id', val, { shouldValidate: true })}
              placeholder="Select position..."
              searchPlaceholder="Search position..."
              options={(positionsQuery.data ?? []).map((p) => ({
                value: p.id,
                label: p.position_name,
                description: p.position_code,
              }))}
            />
          </FormField>

          <FormField
            label="Job Level"
            htmlFor="job_level_id"
            error={errors.job_level_id?.message}
            required
          >
            <SearchableSelect
              id="job_level_id"
              value={watch('job_level_id')}
              onChange={(val) => setValue('job_level_id', val, { shouldValidate: true })}
              placeholder="Select job level..."
              searchPlaceholder="Search job level..."
              options={(jobLevelsQuery.data ?? []).map((jl) => ({
                value: jl.id,
                label: jl.level_name,
                description: jl.level_code,
              }))}
            />
          </FormField>

          <FormField label="Direct Manager" htmlFor="direct_manager_id">
            <SearchableSelect
              id="direct_manager_id"
              value={watch('direct_manager_id') ?? ''}
              onChange={(val) => setValue('direct_manager_id', val, { shouldValidate: true })}
              placeholder="None (Top-level)"
              searchPlaceholder="Search manager..."
              allowClear
              options={(managersQuery.data ?? [])
                .filter((m) => m.id !== initialData?.id)
                .map((m) => ({
                  value: m.id,
                  label: m.full_name,
                  description: m.employee_number,
                }))}
            />
          </FormField>

          <FormField
            label="Contract Start & End Date"
            htmlFor="contract_date_range"
            error={errors.contract_end_date?.message}
          >
            <DateRangePicker
              id="contract_date_range"
              value={{
                startDate: watch('contract_start_date') ?? '',
                endDate: watch('contract_end_date') ?? '',
              }}
              onChange={({ startDate, endDate }) => {
                setValue('contract_start_date', startDate, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                setValue('contract_end_date', endDate, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
              placeholder="Select contract start & end date"
              allowClear
              showPresets={false}
              showDayCount={false}
            />
          </FormField>

          <FormField label="Probation End Date" htmlFor="probation_end_date">
            <DatePicker
              id="probation_end_date"
              value={watch('probation_end_date') ?? ''}
              onChange={(val) => setValue('probation_end_date', val, { shouldValidate: true, shouldDirty: true })}
              allowClear
            />
          </FormField>

          <FormField
            label="Effective Date (for History)"
            htmlFor="effective_date"
            hint="Used when employment or organizational attributes change."
          >
            <DatePicker
              id="effective_date"
              value={watch('effective_date') ?? ''}
              onChange={(val) => setValue('effective_date', val, { shouldValidate: true, shouldDirty: true })}
              allowClear
            />
          </FormField>

          {formMode !== 'create' ? (
            <FormField label="Change Reason" htmlFor="change_reason" className="sm:col-span-2">
              <Input
                id="change_reason"
                placeholder="e.g., Annual promotion, Department transfer, Contract renewal"
                {...register('change_reason')}
              />
            </FormField>
          ) : null}
        </CardContent>
      </Card>
      ) : null}

      {activeStepId === 'address' ? (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <MapPin className="h-4 w-4" />
              </div>
              <CardTitle>Residential Address</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <FormField label="Street Address" htmlFor="street_address" error={errors.street_address?.message} required className="sm:col-span-2">
              <Input id="street_address" {...register('street_address')} />
            </FormField>
            <FormField label="City" htmlFor="address_city" error={errors.address_city?.message} required>
              <Input id="address_city" {...register('address_city')} />
            </FormField>
            <FormField label="Province" htmlFor="address_province" error={errors.address_province?.message} required>
              <Input id="address_province" {...register('address_province')} />
            </FormField>
            <FormField label="Postal Code" htmlFor="address_postal_code" error={errors.address_postal_code?.message} required>
              <Input
                id="address_postal_code"
                inputMode="numeric"
                onInput={(e) => {
                  e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
                }}
                {...register('address_postal_code')}
              />
            </FormField>
            <FormField label="Country" htmlFor="address_country" error={errors.address_country?.message} required>
              <Input id="address_country" {...register('address_country')} />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <PhoneCall className="h-4 w-4" />
              </div>
              <CardTitle>Emergency Contact</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3">
            <FormField label="Contact Name" htmlFor="emergency_contact_name" error={errors.emergency_contact_name?.message} required>
              <Input id="emergency_contact_name" {...register('emergency_contact_name')} />
            </FormField>
            <FormField label="Relationship" htmlFor="emergency_contact_relationship" error={errors.emergency_contact_relationship?.message} required>
              <Input
                id="emergency_contact_relationship"
                placeholder="Spouse, Parent, Sibling"
                {...register('emergency_contact_relationship')}
              />
            </FormField>
            <FormField label="Emergency Phone" htmlFor="emergency_contact_phone" error={errors.emergency_contact_phone?.message} required>
              <Input
                id="emergency_contact_phone"
                inputMode="numeric"
                onInput={(e) => {
                  e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
                }}
                {...register('emergency_contact_phone')}
              />
            </FormField>
          </CardContent>
        </Card>
      </div>
      ) : null}

      {activeStepId === 'bank' ? (
      <Card>
        <CardHeader>
          <CardTitle>Bank Account & BPJS</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Bank Name" htmlFor="bank_name" error={errors.bank_name?.message} required>
            <Input id="bank_name" placeholder="e.g. BCA / Mandiri" {...register('bank_name')} />
          </FormField>
          <FormField label="Bank Account Number" htmlFor="bank_account_number" error={errors.bank_account_number?.message} required>
            <Input
              id="bank_account_number"
              inputMode="numeric"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('bank_account_number')}
            />
          </FormField>
          <FormField label="Account Holder Name" htmlFor="bank_account_holder" error={errors.bank_account_holder?.message} required>
            <Input id="bank_account_holder" {...register('bank_account_holder')} />
          </FormField>
          <FormField label="BPJS Kesehatan" htmlFor="bpjs_kesehatan" error={errors.bpjs_kesehatan?.message} required>
            <Input
              id="bpjs_kesehatan"
              inputMode="numeric"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('bpjs_kesehatan')}
            />
          </FormField>
          <FormField label="BPJS Ketenagakerjaan" htmlFor="bpjs_ketenagakerjaan" error={errors.bpjs_ketenagakerjaan?.message} required>
            <Input
              id="bpjs_ketenagakerjaan"
              inputMode="numeric"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('bpjs_ketenagakerjaan')}
            />
          </FormField>
        </CardContent>
      </Card>
      ) : null}

      <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3.5 shadow-card backdrop-blur-md">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <div className="flex items-center gap-2.5">
          {activeStep > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveStep((prev) => Math.max(0, prev - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
          ) : null}
          {activeStep < steps.length - 1 ? (
            <Button
              type="button"
              disabled={isCheckingUnique}
              onClick={() => void handleNextStep()}
            >
              {isCheckingUnique ? 'Checking...' : 'Next'}
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : submitLabel}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
