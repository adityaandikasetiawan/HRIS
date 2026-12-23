import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Briefcase, CalendarClock, CreditCard, MapPin, PhoneCall, ShieldCheck, User } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import type {
  BranchItem,
  DepartmentItem,
  DivisionItem,
  EmployeeDetail,
  EmployeeListItem,
  JobLevelItem,
  PositionItem,
  UserListItem,
} from '@/types/api';
import { FormField, SearchableSelect } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const employeeFormSchema = z
  .object({
    user_id: z.string().optional(),
    employee_number: z.string().min(1, 'Employee number is required').max(50),
    full_name: z.string().min(2, 'Full name is required').max(150),
    preferred_name: z.string().optional(),
    gender: z.enum(['', 'MALE', 'FEMALE', 'OTHER']).optional(),
    place_of_birth: z.string().optional(),
    date_of_birth: z.string().optional(),
    marital_status: z.enum(['', 'SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED']).optional(),
    nationality: z.string().optional(),
    personal_email: z.string().email('Invalid personal email').or(z.literal('')).optional(),
    company_email: z.string().email('Invalid company email').or(z.literal('')).optional(),
    phone_number: z.string().optional(),
    nik: z
      .string()
      .refine((v) => !v || /^\d{16}$/.test(v.trim()), 'NIK must be exactly 16 numeric digits')
      .optional(),
    npwp: z.string().max(30).optional(),
    bpjs_kesehatan_number: z.string().max(30).optional(),
    bpjs_ketenagakerjaan_number: z.string().max(30).optional(),
    dependents_count: z.coerce.number().int().min(0).max(20).optional(),
    bank_name: z.string().max(80).optional(),
    bank_account_number: z.string().max(40).optional(),
    bank_account_holder: z.string().max(150).optional(),
    bank_branch_name: z.string().max(100).optional(),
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
    street_address: z.string().optional(),
    address_city: z.string().optional(),
    address_province: z.string().optional(),
    address_postal_code: z.string().optional(),
    address_country: z.string().optional(),
    emergency_contact_name: z.string().optional(),
    emergency_contact_relationship: z.string().optional(),
    emergency_contact_phone: z.string().optional(),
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
  const hasBank =
    Boolean(values.bank_name?.trim()) && Boolean(values.bank_account_number?.trim());

  return {
    user_id: values.user_id || null,
    employee_number: values.employee_number.trim(),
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
    nik: values.nik?.trim() || null,
    npwp: values.npwp?.trim() || null,
    bpjs_kesehatan_number: values.bpjs_kesehatan_number?.trim() || null,
    bpjs_ketenagakerjaan_number: values.bpjs_ketenagakerjaan_number?.trim() || null,
    dependents_count: values.dependents_count ?? 0,
    bank_account: hasBank
      ? {
          bank_name: values.bank_name!.trim(),
          account_number: values.bank_account_number!.trim(),
          account_holder_name: values.bank_account_holder?.trim() || values.full_name.trim(),
          branch_name: values.bank_branch_name?.trim() || null,
        }
      : null,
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
  isSubmitting: boolean;
  submitLabel: string;
  onSubmit: (values: EmployeeFormValues) => Promise<void>;
  onCancel: () => void;
}

export function EmployeeForm({
  initialData,
  isSubmitting,
  submitLabel,
  onSubmit,
  onCancel,
}: EmployeeFormProps) {
  const primaryAddress =
    initialData?.addresses.find((a) => a.is_primary) ?? initialData?.addresses[0];
  const primaryContact =
    initialData?.contacts.find((c) => c.is_primary) ?? initialData?.contacts[0];

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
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
      nik: initialData?.nik ?? '',
      npwp: initialData?.npwp ?? '',
      bpjs_kesehatan_number: initialData?.bpjs_kesehatan_number ?? '',
      bpjs_ketenagakerjaan_number: initialData?.bpjs_ketenagakerjaan_number ?? '',
      dependents_count: initialData?.dependents_count ?? 0,
      bank_name: initialData?.bank_account?.bank_name ?? '',
      bank_account_number: initialData?.bank_account?.account_number ?? '',
      bank_account_holder: initialData?.bank_account?.account_holder_name ?? '',
      bank_branch_name: initialData?.bank_account?.branch_name ?? '',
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
  const selectedEffectiveDate = watch('effective_date');
  const isFutureEffectiveDate = Boolean(
    selectedEffectiveDate && selectedEffectiveDate > new Date().toISOString().slice(0, 10)
  );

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
  const usersQuery = useQuery({
    queryKey: ['users', 'employee-link-lookup'],
    queryFn: async () =>
      (await apiRequest<UserListItem[]>('/users?per_page=100&is_active=true')).data,
    retry: false,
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

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <User className="h-4 w-4" />
            </div>
            <CardTitle>Personal Information</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField
            label="Employee Number"
            htmlFor="employee_number"
            error={errors.employee_number?.message}
            required
          >
            <Input id="employee_number" placeholder="EMP-0001" {...register('employee_number')} />
          </FormField>

          <FormField
            label="Full Name"
            htmlFor="full_name"
            error={errors.full_name?.message}
            required
          >
            <Input id="full_name" {...register('full_name')} />
          </FormField>

          <FormField label="Preferred Name" htmlFor="preferred_name">
            <Input id="preferred_name" {...register('preferred_name')} />
          </FormField>

          <FormField label="Gender" htmlFor="gender">
            <SearchableSelect
              id="gender"
              value={watch('gender') ?? ''}
              onChange={(val) =>
                setValue('gender', val as EmployeeFormValues['gender'], {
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

          <FormField label="Place of Birth" htmlFor="place_of_birth">
            <Input id="place_of_birth" {...register('place_of_birth')} />
          </FormField>

          <FormField label="Date of Birth" htmlFor="date_of_birth">
            <Input id="date_of_birth" type="date" {...register('date_of_birth')} />
          </FormField>

          <FormField label="Marital Status" htmlFor="marital_status">
            <SearchableSelect
              id="marital_status"
              value={watch('marital_status') ?? ''}
              onChange={(val) =>
                setValue('marital_status', val as EmployeeFormValues['marital_status'], {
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

          <FormField label="Nationality" htmlFor="nationality">
            <Input id="nationality" {...register('nationality')} />
          </FormField>

          <FormField label="Phone Number" htmlFor="phone_number">
            <Input id="phone_number" {...register('phone_number')} />
          </FormField>

          <FormField
            label="Company Email"
            htmlFor="company_email"
            error={errors.company_email?.message}
          >
            <Input id="company_email" type="email" {...register('company_email')} />
          </FormField>

          <FormField
            label="Personal Email"
            htmlFor="personal_email"
            error={errors.personal_email?.message}
          >
            <Input id="personal_email" type="email" {...register('personal_email')} />
          </FormField>

          <FormField label="Linked User Account" htmlFor="user_id">
            <SearchableSelect
              id="user_id"
              value={watch('user_id') ?? ''}
              onChange={(val) => setValue('user_id', val, { shouldValidate: true })}
              placeholder="None"
              searchPlaceholder="Search user account..."
              allowClear
              options={(usersQuery.data ?? []).map((u) => ({
                value: u.id,
                label: u.full_name,
                description: u.email,
              }))}
            />
          </FormField>
        </CardContent>
      </Card>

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
            <Input id="join_date" type="date" {...register('join_date')} />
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

          <FormField label="Contract Start Date" htmlFor="contract_start_date">
            <Input id="contract_start_date" type="date" {...register('contract_start_date')} />
          </FormField>

          <FormField
            label="Contract End Date"
            htmlFor="contract_end_date"
            error={errors.contract_end_date?.message}
          >
            <Input id="contract_end_date" type="date" {...register('contract_end_date')} />
          </FormField>

          <FormField label="Probation End Date" htmlFor="probation_end_date">
            <Input id="probation_end_date" type="date" {...register('probation_end_date')} />
          </FormField>

          <FormField
            label="Effective Date (for History)"
            htmlFor="effective_date"
            hint="Used when employment or organizational attributes change."
          >
            <Input id="effective_date" type="date" {...register('effective_date')} />
          </FormField>

          <FormField label="Change Reason" htmlFor="change_reason" className="sm:col-span-2">
            <Input
              id="change_reason"
              placeholder="e.g., Initial onboarding, Annual promotion, Department transfer"
              {...register('change_reason')}
            />
          </FormField>

          {isFutureEffectiveDate ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 sm:col-span-2 lg:col-span-3">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Perubahan Terjadwal (BL-01-03):</strong> Tanggal efektif{' '}
                <span className="font-mono font-semibold">{selectedEffectiveDate}</span> berada di
                masa depan. Perubahan akan dijadwalkan dan diterapkan otomatis oleh job harian.
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <CardTitle>Statutory Identity & BPJS (Encrypted)</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <FormField
              label="NIK (16-digit KTP)"
              htmlFor="nik"
              error={errors.nik?.message}
              hint="Unique per tenant (BL-01-01)."
            >
              <Input id="nik" placeholder="3171010101900001" maxLength={16} {...register('nik')} />
            </FormField>
            <FormField label="NPWP" htmlFor="npwp" error={errors.npwp?.message}>
              <Input id="npwp" placeholder="09.254.294.3-001.000" {...register('npwp')} />
            </FormField>
            <FormField label="BPJS Kesehatan" htmlFor="bpjs_kesehatan_number">
              <Input id="bpjs_kesehatan_number" placeholder="0001234567890" {...register('bpjs_kesehatan_number')} />
            </FormField>
            <FormField label="BPJS Ketenagakerjaan" htmlFor="bpjs_ketenagakerjaan_number">
              <Input id="bpjs_ketenagakerjaan_number" placeholder="210098765432" {...register('bpjs_ketenagakerjaan_number')} />
            </FormField>
            <FormField label="Number of Dependents (Tanggungan)" htmlFor="dependents_count" error={errors.dependents_count?.message}>
              <Input id="dependents_count" type="number" min={0} max={20} {...register('dependents_count')} />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <CreditCard className="h-4 w-4" />
              </div>
              <CardTitle>Payroll Bank Account</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <FormField label="Bank Name" htmlFor="bank_name">
              <Input id="bank_name" placeholder="BCA, Mandiri, BNI..." {...register('bank_name')} />
            </FormField>
            <FormField label="Account Number" htmlFor="bank_account_number">
              <Input id="bank_account_number" placeholder="1230004567" {...register('bank_account_number')} />
            </FormField>
            <FormField label="Account Holder Name" htmlFor="bank_account_holder">
              <Input id="bank_account_holder" placeholder="Matches legal name" {...register('bank_account_holder')} />
            </FormField>
            <FormField label="Bank Branch" htmlFor="bank_branch_name">
              <Input id="bank_branch_name" placeholder="KCU Jakarta Sudirman" {...register('bank_branch_name')} />
            </FormField>
          </CardContent>
        </Card>
      </div>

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
            <FormField label="Street Address" htmlFor="street_address" className="sm:col-span-2">
              <Input id="street_address" {...register('street_address')} />
            </FormField>
            <FormField label="City" htmlFor="address_city">
              <Input id="address_city" {...register('address_city')} />
            </FormField>
            <FormField label="Province" htmlFor="address_province">
              <Input id="address_province" {...register('address_province')} />
            </FormField>
            <FormField label="Postal Code" htmlFor="address_postal_code">
              <Input id="address_postal_code" {...register('address_postal_code')} />
            </FormField>
            <FormField label="Country" htmlFor="address_country">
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
            <FormField label="Contact Name" htmlFor="emergency_contact_name">
              <Input id="emergency_contact_name" {...register('emergency_contact_name')} />
            </FormField>
            <FormField label="Relationship" htmlFor="emergency_contact_relationship">
              <Input
                id="emergency_contact_relationship"
                placeholder="Spouse, Parent, Sibling"
                {...register('emergency_contact_relationship')}
              />
            </FormField>
            <FormField label="Emergency Phone" htmlFor="emergency_contact_phone">
              <Input id="emergency_contact_phone" {...register('emergency_contact_phone')} />
            </FormField>
          </CardContent>
        </Card>
      </div>

      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3.5 shadow-card backdrop-blur-md">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
