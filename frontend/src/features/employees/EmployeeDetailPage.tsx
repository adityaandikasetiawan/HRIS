import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Building2,
  Calendar,
  Camera,
  CreditCard,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FilePenLine,
  FileText,
  History,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError } from '@/lib/api-client';
import { env } from '@/lib/env';
import { getMockEmployeePhotoUrl } from '@/lib/mock-api';
import { cn, formatDateDMY, formatFileSize } from '@/lib/utils';
import type {
  EmployeeDetail,
  EmployeeDocumentItem,
  EmployeeHistoryItem,
  SensitiveEmployeeField,
} from '@/types/api';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  StatusBadge,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type ProfileTab = 'personal' | 'employment' | 'family' | 'bank' | 'documents' | 'history';

function maskSensitive(value?: string | null, visibleDigits = 4): string {
  if (!value || !value.trim()) return '-';
  const trimmed = value.trim();
  if (trimmed.length <= visibleDigits) return '••••';
  return `${'•'.repeat(Math.max(4, trimmed.length - visibleDigits))}${trimmed.slice(-visibleDigits)}`;
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl bg-slate-50/70 px-3.5 py-2.5">
      <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</dt>
      <dd
        className={cn(
          'mt-1 text-sm font-medium text-slate-900',
          mono ? 'font-mono text-xs' : ''
        )}
      >
        {value && value.trim() ? value : '-'}
      </dd>
    </div>
  );
}

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canUpdate = hasPermission('employee.update');
  const canReadDocs = hasPermission('employee_document.read');
  const canUploadDocs = hasPermission('employee_document.create');
  const canDeleteDocs = hasPermission('employee_document.delete');

  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType, setDocType] = useState('CONTRACT');
  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [deleteDocTarget, setDeleteDocTarget] = useState<EmployeeDocumentItem | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);

  // Sensitive data change request modal (BL-01-02)
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [changeField, setChangeField] = useState<SensitiveEmployeeField>('bank_account');
  const [changeNewValue, setChangeNewValue] = useState('');
  const [changeEffectiveDate, setChangeEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [changeReason, setChangeReason] = useState('');

  const employeeQuery = useQuery({
    queryKey: ['employees', id],
    queryFn: async () => (await apiRequest<EmployeeDetail>(`/employees/${id}`)).data,
    enabled: Boolean(id),
  });

  const documentsQuery = useQuery({
    queryKey: ['employees', id, 'documents'],
    queryFn: async () =>
      (await apiRequest<EmployeeDocumentItem[]>(`/employees/${id}/documents`)).data,
    enabled: Boolean(id && canReadDocs),
  });

  const historyQuery = useQuery({
    queryKey: ['employees', id, 'history'],
    queryFn: async () =>
      (await apiRequest<EmployeeHistoryItem[]>(`/employees/${id}/history`)).data,
    enabled: Boolean(id),
  });

  const uploadDocMutation = useMutation({
    mutationFn: async () => {
      if (!id || !docFile) throw new Error('File is required');
      const form = new FormData();
      form.append('document_type', docType);
      form.append('title', docTitle.trim());
      form.append('file', docFile);
      return apiRequest<EmployeeDocumentItem>(`/employees/${id}/documents`, {
        method: 'POST',
        body: form,
        isFormData: true,
      });
    },
    onSuccess: () => {
      notifySuccess('Document uploaded');
      setUploadOpen(false);
      setDocTitle('');
      setDocFile(null);
      void queryClient.invalidateQueries({ queryKey: ['employees', id, 'documents'] });
    },
    onError: (err) => {
      notifyError('Upload failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (docId: string) =>
      apiRequest(`/employees/${id}/documents/${docId}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Document removed');
      setDeleteDocTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['employees', id, 'documents'] });
    },
    onError: (err) => {
      notifyError('Delete failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const requestChangeMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Employee ID is required');
      return apiRequest('/employees/change-requests', {
        method: 'POST',
        body: {
          employee_id: id,
          field_name: changeField,
          new_value: changeNewValue.trim(),
          effective_date: changeEffectiveDate,
          reason: changeReason.trim(),
        },
      });
    },
    onSuccess: () => {
      notifySuccess(
        'Pengajuan perubahan data dikirim',
        'Permintaan perubahan atribut sensitif masuk ke Antrean Persetujuan HRM (BL-01-02).'
      );
      setChangeModalOpen(false);
      setChangeNewValue('');
      setChangeReason('');
      void queryClient.invalidateQueries({ queryKey: ['employee-change-requests'] });
    },
    onError: (err) => {
      notifyError('Gagal mengajukan perubahan', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    const form = new FormData();
    form.append('file', file);
    try {
      await apiRequest(`/employees/${id}/photo`, {
        method: 'POST',
        body: form,
        isFormData: true,
      });
      notifySuccess('Profile photo updated');
      setPhotoVersion((v) => v + 1);
      void queryClient.invalidateQueries({ queryKey: ['employees', id] });
    } catch (err) {
      notifyError('Photo upload failed', err instanceof ApiError ? err.message : undefined);
    }
  };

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

  const emp = employeeQuery.data;
  const photoUrl = emp.has_profile_photo
    ? env.useMockApi
      ? (getMockEmployeePhotoUrl(emp.id) ?? null)
      : `${env.apiBaseUrl}/employees/${emp.id}/photo?v=${photoVersion}`
    : null;

  const familyMembers = emp.family_members ?? [];
  const historyItems = historyQuery.data ?? [];

  const tabs: { key: ProfileTab; label: string; count?: number }[] = [
    { key: 'personal', label: 'Pribadi' },
    { key: 'employment', label: 'Pekerjaan', count: emp.contracts.length },
    { key: 'family', label: 'Keluarga', count: familyMembers.length + emp.contacts.length },
    { key: 'bank', label: 'Rekening' },
    ...(canReadDocs
      ? [{ key: 'documents' as const, label: 'Dokumen', count: documentsQuery.data?.length ?? 0 }]
      : []),
    { key: 'history', label: 'Riwayat', count: historyItems.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Profile"
        description={`${emp.employee_number} · ${emp.position_name} · ${emp.department_name}`}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setChangeModalOpen(true)}
            >
              <FilePenLine className="h-4 w-4" />
              Ajukan Perubahan Data
            </Button>
            <Button variant="outline" asChild>
              <Link to={`/employees/${emp.id}/history`}>
                <History className="h-4 w-4" />
                Full History
              </Link>
            </Button>
            {canUpdate ? (
              <Button asChild>
                <Link to={`/employees/${emp.id}/edit`}>
                  <Edit2 className="h-4 w-4" />
                  Edit Employee
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {/* Profile Summary Card */}
      <Card>
        <CardContent className="p-6 pt-6 sm:p-6 sm:pt-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative w-fit">
                <UserAvatar
                  name={emp.full_name}
                  src={photoUrl}
                  size="lg"
                  className="h-16 w-16 text-lg ring-2 ring-slate-100"
                />
                {canUpdate ? (
                  <label
                    title="Upload profile photo"
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handlePhotoUpload}
                    />
                  </label>
                ) : null}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-slate-900">{emp.full_name}</h2>
                  <StatusBadge status={emp.employment_status} />
                  {emp.employment_type !== emp.employment_status ? (
                    <StatusBadge status={emp.employment_type} />
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {emp.position_name}
                  <span className="mx-1.5 text-slate-300">•</span>
                  <span className="font-mono text-xs text-slate-500">{emp.employee_number}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRevealSensitive((prev) => !prev)}
              >
                {revealSensitive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {revealSensitive ? 'Sembunyikan Data Sensitif' : 'Tampilkan Data Sensitif'}
              </Button>
              {canUpdate ? (
                <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  <Camera className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Update Photo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={handlePhotoUpload}
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-500" />
              <span className="truncate">
                {emp.department_name} ({emp.branch_name})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-500" />
              <span className="truncate">{emp.company_email ?? emp.personal_email ?? '-'}</span>
            </div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-indigo-500" />
              <span className="truncate">
                Reports to: {emp.direct_manager_name ?? 'Top-level'}
              </span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <Calendar className="h-4 w-4 text-indigo-500" />
              <span>Joined {formatDateDMY(emp.join_date)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 6 FSD Profile Tabs: Pribadi, Pekerjaan, Keluarga, Rekening, Dokumen, Riwayat */}
      <div
        role="tablist"
        aria-label="Employee profile sections"
        className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200/90 bg-white p-1.5"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Pribadi */}
      {activeTab === 'personal' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>Demographics and direct contact channels.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-2">
                <InfoRow label="Employee Number" value={emp.employee_number} mono />
                <InfoRow label="Gender" value={emp.gender} />
                <InfoRow label="Marital Status" value={emp.marital_status} />
                <InfoRow label="Place of Birth" value={emp.place_of_birth} />
                <InfoRow label="Date of Birth" value={formatDateDMY(emp.date_of_birth)} />
                <InfoRow label="Nationality" value={emp.nationality} />
                <InfoRow label="Phone Number" value={emp.phone_number} />
                <InfoRow label="Company Email" value={emp.company_email} />
                <InfoRow label="Personal Email" value={emp.personal_email} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle>Identitas Terenkripsi & BPJS</CardTitle>
                  <CardDescription>
                    Perubahan atribut sensitif oleh karyawan memerlukan persetujuan HRM (BL-01-02).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-2">
                <InfoRow
                  label="NIK (KTP)"
                  value={revealSensitive ? emp.nik : maskSensitive(emp.nik, 4)}
                  mono
                />
                <InfoRow
                  label="NPWP"
                  value={revealSensitive ? emp.npwp : maskSensitive(emp.npwp, 4)}
                  mono
                />
                <InfoRow
                  label="BPJS Kesehatan"
                  value={
                    revealSensitive
                      ? (emp.bpjs_kesehatan ?? emp.bpjs_kesehatan_number)
                      : maskSensitive(emp.bpjs_kesehatan ?? emp.bpjs_kesehatan_number, 4)
                  }
                  mono
                />
                <InfoRow
                  label="BPJS Ketenagakerjaan"
                  value={
                    revealSensitive
                      ? (emp.bpjs_ketenagakerjaan ?? emp.bpjs_ketenagakerjaan_number)
                      : maskSensitive(emp.bpjs_ketenagakerjaan ?? emp.bpjs_ketenagakerjaan_number, 4)
                  }
                  mono
                />
                <InfoRow
                  label="Jumlah Tanggungan"
                  value={String(emp.dependents_count ?? 0)}
                />
              </dl>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <MapPin className="h-4 w-4" />
                </div>
                <CardTitle>Residential Addresses</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {emp.addresses.length === 0 ? (
                <p className="text-xs text-slate-400">No address on file.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {emp.addresses.map((addr, idx) => (
                    <div
                      key={addr.id ?? idx}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{addr.address_type}</Badge>
                        {addr.is_primary ? <Badge variant="info">Primary</Badge> : null}
                      </div>
                      <p className="mt-2 font-semibold text-slate-900">{addr.street_address}</p>
                      <p className="mt-0.5 text-slate-500">
                        {[addr.city, addr.province, addr.postal_code, addr.country]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 2: Pekerjaan */}
      {activeTab === 'employment' ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Employment & Organization</CardTitle>
              <CardDescription>Current reporting line, branch, and contract dates.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoRow label="Branch" value={emp.branch_name} />
                <InfoRow label="Department" value={emp.department_name} />
                <InfoRow label="Division" value={emp.division_name} />
                <InfoRow label="Position" value={emp.position_name} />
                <InfoRow label="Job Level" value={emp.job_level_name} />
                <InfoRow label="Direct Manager" value={emp.direct_manager_name} />
                <InfoRow label="Join Date" value={formatDateDMY(emp.join_date)} />
                <InfoRow label="Contract Start" value={formatDateDMY(emp.contract_start_date)} />
                <InfoRow label="Contract End" value={formatDateDMY(emp.contract_end_date)} />
                <InfoRow label="Probation End" value={formatDateDMY(emp.probation_end_date)} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>Employment Contracts</CardTitle>
                  <CardDescription>Recorded employment agreements and probation windows.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {emp.contracts.length === 0 ? (
                <EmptyState
                  title="No contracts recorded"
                  description="Edit this employee to assign contract start/end dates."
                />
              ) : (
                <div className="space-y-3">
                  {emp.contracts.map((contract) => (
                    <div
                      key={contract.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={contract.employment_type} />
                          <StatusBadge status={contract.status} />
                          {contract.contract_number ? (
                            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-slate-600 ring-1 ring-slate-200">
                              {contract.contract_number}
                            </span>
                          ) : null}
                        </div>
                        {contract.notes ? <p className="text-slate-600">{contract.notes}</p> : null}
                      </div>
                      <div className="text-slate-600 tabular-nums sm:text-right">
                        <p className="font-semibold text-slate-900">
                          {formatDateDMY(contract.start_date)} →{' '}
                          {contract.end_date ? formatDateDMY(contract.end_date) : 'Open-ended'}
                        </p>
                        {contract.probation_end_date ? (
                          <p className="text-slate-500">
                            Probation ends {formatDateDMY(contract.probation_end_date)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 3: Keluarga */}
      {activeTab === 'family' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle>Anggota Keluarga & Tanggungan</CardTitle>
                  <CardDescription>
                    Total tanggungan tercatat: {emp.dependents_count ?? 0} orang.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {familyMembers.length === 0 ? (
                <EmptyState
                  title="Belum ada data anggota keluarga"
                  description="Gunakan Edit Employee atau Ajukan Perubahan Data untuk memperbarui data keluarga & tanggungan."
                />
              ) : (
                <div className="space-y-3">
                  {familyMembers.map((fm, idx) => (
                    <div
                      key={fm.id ?? idx}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{fm.full_name}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline">{fm.relationship}</Badge>
                          {fm.is_dependent ? <Badge variant="info">Tanggungan</Badge> : null}
                        </div>
                      </div>
                      {fm.date_of_birth ? (
                        <p className="mt-1 text-slate-500">
                          Lahir: {formatDateDMY(fm.date_of_birth)}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <Phone className="h-4 w-4" />
                </div>
                <CardTitle>Emergency & Secondary Contacts</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {emp.contacts.length === 0 ? (
                <EmptyState
                  title="No emergency contacts"
                  description="Add an emergency contact on the employee edit form."
                />
              ) : (
                <div className="space-y-3">
                  {emp.contacts.map((c, idx) => (
                    <div
                      key={c.id ?? idx}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{c.contact_name}</span>
                        <Badge variant="outline">{c.relationship ?? c.contact_type}</Badge>
                      </div>
                      <p className="mt-1 font-medium text-slate-600">{c.phone_number}</p>
                      {c.email ? <p className="text-slate-500">{c.email}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 4: Rekening */}
      {activeTab === 'bank' ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Rekening Bank Payroll</CardTitle>
                <CardDescription>
                  Atribut sensitif; perubahan oleh karyawan diproses melalui persetujuan HRM (BL-01-02).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {(() => {
              const bankInfo =
                emp.bank_account ??
                (emp.bank_name || emp.bank_account_number || emp.bank_account_holder
                  ? {
                      bank_name: emp.bank_name ?? '-',
                      account_number: emp.bank_account_number ?? '-',
                      account_holder_name: emp.bank_account_holder ?? '-',
                      branch_name: null,
                    }
                  : null);
              if (!bankInfo) {
                return (
                  <EmptyState
                    title="Belum ada rekening bank tercatat"
                    description="Tambahkan rekening payroll melalui Edit Employee atau Ajukan Perubahan Data."
                  />
                );
              }
              return (
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <InfoRow label="Nama Bank" value={bankInfo.bank_name} />
                  <InfoRow
                    label="Nomor Rekening"
                    value={
                      revealSensitive
                        ? bankInfo.account_number
                        : maskSensitive(bankInfo.account_number, 4)
                    }
                    mono
                  />
                  <InfoRow label="Pemilik Rekening" value={bankInfo.account_holder_name} />
                  <InfoRow label="Cabang Bank" value={bankInfo.branch_name} />
                </dl>
              );
            })()}
          </CardContent>
        </Card>
      ) : null}

      {/* Tab 5: Dokumen */}
      {activeTab === 'documents' && canReadDocs ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Private Employee Documents</CardTitle>
                <CardDescription>
                  Stored securely outside public web directories; access is RBAC-audited.
                </CardDescription>
              </div>
            </div>
            {canUploadDocs ? (
              <Button type="button" size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Upload Document
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {documentsQuery.isLoading ? (
              <LoadingState label="Loading documents..." />
            ) : documentsQuery.isError ? (
              <ErrorState onRetry={() => void documentsQuery.refetch()} />
            ) : !documentsQuery.data?.length ? (
              <EmptyState
                title="No documents uploaded"
                description="Upload employment contracts, ID copies, or certificates."
              />
            ) : (
              <div className="space-y-2.5">
                {documentsQuery.data.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 transition-colors hover:bg-white sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{doc.title}</span>
                          <Badge variant="outline">{doc.document_type}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {doc.file_name} · {formatFileSize(doc.file_size_bytes)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-indigo-700 hover:bg-indigo-50"
                        onClick={() =>
                          void apiDownload(
                            `/employees/${emp.id}/documents/${doc.id}/download`,
                            doc.file_name
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                      {canDeleteDocs ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          onClick={() => setDeleteDocTarget(doc)}
                          aria-label={`Delete ${doc.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Tab 6: Riwayat */}
      {activeTab === 'history' ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100">
                <History className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Riwayat Perubahan Data & Kepegawaian</CardTitle>
                <CardDescription>
                  Ringkasan perubahan aktif dan terjadwal berdasarkan tanggal efektif.
                </CardDescription>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to={`/employees/${emp.id}/history`}>Buka Riwayat Lengkap</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {historyQuery.isLoading ? (
              <LoadingState label="Loading history..." />
            ) : historyQuery.isError ? (
              <ErrorState onRetry={() => void historyQuery.refetch()} />
            ) : historyItems.length === 0 ? (
              <EmptyState title="Belum ada riwayat perubahan" />
            ) : (
              <div className="space-y-3">
                {historyItems.slice(0, 5).map((item) => {
                  const isScheduled =
                    item.apply_status === 'SCHEDULED' ||
                    item.effective_date > new Date().toISOString().slice(0, 10);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{item.change_type.replace(/_/g, ' ')}</Badge>
                          <Badge variant={isScheduled ? 'warning' : 'success'}>
                            {isScheduled ? 'Scheduled' : 'Applied'}
                          </Badge>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            Efektif {formatDateDMY(item.effective_date)}
                          </span>
                        </div>
                        {item.reason ? <p className="text-slate-600">{item.reason}</p> : null}
                      </div>
                      <span className="text-slate-500">
                        {item.changed_by_name ?? 'System'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Upload Document Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Employee Document</DialogTitle>
            <DialogDescription>Allowed formats: PDF, JPEG, PNG, WEBP, DOCX.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Document Type" htmlFor="doc_type" required>
              <SearchableSelect
                id="doc_type"
                value={docType}
                onChange={setDocType}
                searchPlaceholder="Search document type..."
                options={[
                  { value: 'CONTRACT', label: 'Employment Contract' },
                  { value: 'NATIONAL_ID', label: 'National ID' },
                  { value: 'TAX_ID', label: 'Tax ID' },
                  { value: 'CERTIFICATE', label: 'Certificate' },
                  { value: 'OTHER', label: 'Other' },
                ]}
              />
            </FormField>
            <FormField label="Title" htmlFor="doc_title" required>
              <Input
                id="doc_title"
                placeholder="Signed Offer Letter 2026"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
              />
            </FormField>
            <FormField label="File" htmlFor="doc_file" required>
              <Input
                id="doc_file"
                type="file"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!docTitle.trim() || !docFile || uploadDocMutation.isPending}
              onClick={() => uploadDocMutation.mutate()}
            >
              {uploadDocMutation.isPending ? 'Uploading...' : 'Upload'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sensitive Data Change Request Dialog (BL-01-02) */}
      <Dialog open={changeModalOpen} onOpenChange={setChangeModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Perubahan Data Sensitif</DialogTitle>
            <DialogDescription>
              Perubahan atribut sensitif (NIK, NPWP, rekening, status perkawinan, tanggungan, alamat)
              masuk ke Antrean Persetujuan HRM (BL-01-02).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Atribut Sensitif" htmlFor="sensitive_field" required>
              <SearchableSelect
                id="sensitive_field"
                value={changeField}
                onChange={(v) => setChangeField(v as SensitiveEmployeeField)}
                searchPlaceholder="Pilih atribut..."
                options={[
                  { value: 'nik', label: 'NIK (KTP)' },
                  { value: 'npwp', label: 'NPWP' },
                  { value: 'bank_account', label: 'Rekening Bank' },
                  { value: 'marital_status', label: 'Status Perkawinan' },
                  { value: 'dependents_count', label: 'Jumlah Tanggungan' },
                  { value: 'residential_address', label: 'Alamat Domisili' },
                ]}
              />
            </FormField>
            <FormField label="Nilai Baru" htmlFor="sensitive_new_value" required>
              <Input
                id="sensitive_new_value"
                placeholder="Contoh: Mandiri · 1300099887766 · Nama Lengkap"
                value={changeNewValue}
                onChange={(e) => setChangeNewValue(e.target.value)}
              />
            </FormField>
            <FormField
              label="Tanggal Efektif"
              htmlFor="sensitive_effective_date"
              hint="Tanggal di masa depan akan dijadwalkan setelah disetujui HRM (BL-01-03)."
            >
              <Input
                id="sensitive_effective_date"
                type="date"
                value={changeEffectiveDate}
                onChange={(e) => setChangeEffectiveDate(e.target.value)}
              />
            </FormField>
            <FormField label="Alasan Perubahan" htmlFor="sensitive_reason" required>
              <Input
                id="sensitive_reason"
                placeholder="Jelaskan alasan pembaruan data"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setChangeModalOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={
                !changeNewValue.trim() || !changeReason.trim() || requestChangeMutation.isPending
              }
              onClick={() => requestChangeMutation.mutate()}
            >
              {requestChangeMutation.isPending ? 'Mengirim...' : 'Kirim Pengajuan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteDocTarget)}
        onOpenChange={(open) => !open && setDeleteDocTarget(null)}
        title="Delete Document"
        description={`Remove "${deleteDocTarget?.title}" from ${emp.full_name}'s record?`}
        confirmLabel="Delete"
        variant="destructive"
        isPending={deleteDocMutation.isPending}
        onConfirm={() => deleteDocTarget && deleteDocMutation.mutate(deleteDocTarget.id)}
      />
    </div>
  );
}

export default EmployeeDetailPage;
