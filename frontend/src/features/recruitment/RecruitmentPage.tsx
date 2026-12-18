import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  Download,
  Eye,
  PauseCircle,
  PlayCircle,
  Plus,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { cn, formatDateDMY } from '@/lib/utils';

const formatCurrencyIDR = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
import type {
  BranchItem,
  DepartmentItem,
  JobPostingItem,
  PositionItem,
  RecruitmentApplicantItem,
  RecruitmentCandidateStage,
  RecruitmentJobStatus,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  Pagination,
  SearchableSelect,
  SearchInput,
  StatusBadge,
  type ColumnDef,
} from '@/components/shared';
import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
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

const JOB_STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Open', value: 'OPEN' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'Draft', value: 'DRAFT' },
];

const STAGE_OPTIONS = [
  { label: 'All Stages', value: '' },
  { label: 'Applied', value: 'APPLIED' },
  { label: 'Screening', value: 'SCREENING' },
  { label: 'Interview', value: 'INTERVIEW' },
  { label: 'Offer', value: 'OFFER' },
  { label: 'Hired', value: 'HIRED' },
  { label: 'Rejected', value: 'REJECTED' },
];

const STAGE_TONES: Record<RecruitmentCandidateStage, string> = {
  APPLIED: 'bg-slate-100 text-slate-700 border-slate-200',
  SCREENING: 'bg-blue-50 text-blue-700 border-blue-200',
  INTERVIEW: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  OFFER: 'bg-amber-50 text-amber-800 border-amber-200',
  HIRED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const NEXT_STAGE: Record<
  RecruitmentCandidateStage,
  { stage: RecruitmentCandidateStage; label: string } | null
> = {
  APPLIED: { stage: 'SCREENING', label: 'Screen' },
  SCREENING: { stage: 'INTERVIEW', label: 'Interview' },
  INTERVIEW: { stage: 'OFFER', label: 'Offer' },
  OFFER: { stage: 'HIRED', label: 'Hire' },
  HIRED: null,
  REJECTED: null,
};

const createJobSchema = z.object({
  title: z.string().min(3, 'Job title is required').max(150),
  department_id: z.string().min(1, 'Department is required'),
  position_id: z.string().min(1, 'Position is required'),
  branch_id: z.string().optional(),
  employment_type: z.string().min(1, 'Employment type is required'),
  work_mode: z.string().min(1, 'Work mode is required'),
  headcount: z.coerce.number().int().min(1, 'At least 1 headcount'),
  closing_date: z.string().optional(),
  description: z.string().optional(),
});

const createApplicantSchema = z.object({
  job_posting_id: z.string().min(1, 'Job opening is required'),
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional(),
  source: z.string().min(1, 'Source is required'),
  expected_salary: z.coerce.number().optional(),
  notes: z.string().optional(),
});

type CreateJobValues = z.infer<typeof createJobSchema>;
type CreateApplicantValues = z.infer<typeof createApplicantSchema>;

export default function RecruitmentPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('recruitment.create');
  const canUpdate = hasPermission('recruitment.update');

  const [activeTab, setActiveTab] = useState<'jobs' | 'applicants'>('jobs');

  // Job postings filters & pagination
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatus, setJobStatus] = useState('');
  const [jobDeptId, setJobDeptId] = useState('');
  const [jobPage, setJobPage] = useState(1);
  const [jobPerPage, setJobPerPage] = useState(10);
  const [jobSortBy, setJobSortBy] = useState('created_at');
  const [jobSortDir, setJobSortDir] = useState<'asc' | 'desc'>('desc');

  // Applicants filters & pagination
  const [appSearch, setAppSearch] = useState('');
  const [appJobId, setAppJobId] = useState('');
  const [appStage, setAppStage] = useState('');
  const [appPage, setAppPage] = useState(1);
  const [appPerPage, setAppPerPage] = useState(10);
  const [appSortBy, setAppSortBy] = useState('applied_date');
  const [appSortDir, setAppSortDir] = useState<'asc' | 'desc'>('desc');

  const [createJobOpen, setCreateJobOpen] = useState(false);
  const [createAppOpen, setCreateAppOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobPostingItem | null>(null);

  const jobsQuery = useQuery({
    queryKey: [
      'recruitment',
      'jobs',
      { jobSearch, jobStatus, jobDeptId, jobPage, jobPerPage, jobSortBy, jobSortDir },
    ],
    queryFn: async () => {
      const qs = buildQueryString({
        search: jobSearch,
        status: jobStatus,
        department_id: jobDeptId,
        page: jobPage,
        per_page: jobPerPage,
        sort_by: jobSortBy,
        sort_dir: jobSortDir,
      });
      return apiRequest<JobPostingItem[]>(`/recruitment/jobs${qs}`);
    },
  });

  const applicantsQuery = useQuery({
    queryKey: [
      'recruitment',
      'applicants',
      { appSearch, appJobId, appStage, appPage, appPerPage, appSortBy, appSortDir },
    ],
    queryFn: async () => {
      const qs = buildQueryString({
        search: appSearch,
        job_posting_id: appJobId,
        stage: appStage,
        page: appPage,
        per_page: appPerPage,
        sort_by: appSortBy,
        sort_dir: appSortDir,
      });
      return apiRequest<RecruitmentApplicantItem[]>(`/recruitment/applicants${qs}`);
    },
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'recruitment-options'],
    queryFn: async () => (await apiRequest<DepartmentItem[]>('/departments?per_page=100')).data,
  });

  const positionsQuery = useQuery({
    queryKey: ['positions', 'recruitment-options'],
    queryFn: async () => (await apiRequest<PositionItem[]>('/positions?per_page=100')).data,
    enabled: canCreate && createJobOpen,
  });

  const branchesQuery = useQuery({
    queryKey: ['branches', 'recruitment-options'],
    queryFn: async () => (await apiRequest<BranchItem[]>('/branches?per_page=100')).data,
    enabled: canCreate && createJobOpen,
  });

  const allJobsOptionsQuery = useQuery({
    queryKey: ['recruitment', 'jobs-all-options'],
    queryFn: async () => (await apiRequest<JobPostingItem[]>('/recruitment/jobs?per_page=100')).data,
    enabled: activeTab === 'applicants' || createAppOpen,
  });

  const jobForm = useForm<CreateJobValues>({
    resolver: zodResolver(createJobSchema),
    defaultValues: {
      title: '',
      department_id: '',
      position_id: '',
      branch_id: '',
      employment_type: '',
      work_mode: '',
      headcount: 1,
      closing_date: '',
      description: '',
    },
  });

  const appForm = useForm<CreateApplicantValues>({
    resolver: zodResolver(createApplicantSchema),
    defaultValues: {
      job_posting_id: '',
      full_name: '',
      email: '',
      phone: '',
      source: '',
      expected_salary: undefined,
      notes: '',
    },
  });

  const invalidateRecruitment = async () => {
    await queryClient.invalidateQueries({ queryKey: ['recruitment'] });
  };

  const createJobMutation = useMutation({
    mutationFn: async (values: CreateJobValues) =>
      apiRequest<JobPostingItem>('/recruitment/jobs', { method: 'POST', body: values }),
    onSuccess: async () => {
      notifySuccess('Job opening published');
      setCreateJobOpen(false);
      jobForm.reset();
      await invalidateRecruitment();
    },
    onError: (err) => {
      notifyError('Failed to create job opening', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateJobStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: RecruitmentJobStatus }) =>
      apiRequest<JobPostingItem>(`/recruitment/jobs/${id}`, {
        method: 'PATCH',
        body: { status },
      }),
    onSuccess: async () => {
      notifySuccess('Job posting updated');
      await invalidateRecruitment();
    },
    onError: (err) => {
      notifyError('Failed to update job posting', err instanceof ApiError ? err.message : undefined);
    },
  });

  const createApplicantMutation = useMutation({
    mutationFn: async (values: CreateApplicantValues) =>
      apiRequest<RecruitmentApplicantItem>('/recruitment/applicants', {
        method: 'POST',
        body: values,
      }),
    onSuccess: async () => {
      notifySuccess('Candidate added to pipeline');
      setCreateAppOpen(false);
      appForm.reset();
      await invalidateRecruitment();
    },
    onError: (err) => {
      notifyError('Failed to add candidate', err instanceof ApiError ? err.message : undefined);
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: RecruitmentCandidateStage }) =>
      apiRequest<RecruitmentApplicantItem>(`/recruitment/applicants/${id}`, {
        method: 'PATCH',
        body: { stage },
      }),
    onSuccess: async () => {
      notifySuccess('Candidate stage updated');
      await invalidateRecruitment();
    },
    onError: (err) => {
      notifyError('Failed to update stage', err instanceof ApiError ? err.message : undefined);
    },
  });

  const jobColumns: ColumnDef<JobPostingItem>[] = [
    {
      key: 'title',
      header: 'Job Opening',
      sortKey: 'title',
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
              {row.job_code}
            </span>
            <span className="font-semibold text-slate-900">{row.title}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {row.department_name} · {row.work_mode} · {row.employment_type}
          </div>
        </div>
      ),
    },
    {
      key: 'headcount',
      header: 'Headcount',
      render: (row) => (
        <span className="text-sm font-medium text-slate-800 tabular-nums">
          {row.hired_count} / {row.headcount} filled
        </span>
      ),
    },
    {
      key: 'applicants',
      header: 'Applicants',
      render: (row) => (
        <button
          type="button"
          className="text-xs font-semibold text-indigo-600 hover:underline tabular-nums"
          onClick={() => {
            setAppJobId(row.id);
            setActiveTab('applicants');
            setAppPage(1);
          }}
        >
          {row.applicant_count} candidates
        </button>
      ),
    },
    {
      key: 'closing_date',
      header: 'Closing Date',
      sortKey: 'closing_date',
      render: (row) => (
        <span className="text-sm text-slate-600 tabular-nums">
          {row.closing_date ? formatDateDMY(row.closing_date) : '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setSelectedJob(row)}>
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          {canUpdate && row.status === 'OPEN' ? (
            <Button
              variant="outline"
              size="sm"
              disabled={updateJobStatusMutation.isPending}
              onClick={() => updateJobStatusMutation.mutate({ id: row.id, status: 'PAUSED' })}
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Pause
            </Button>
          ) : null}
          {canUpdate && (row.status === 'PAUSED' || row.status === 'DRAFT') ? (
            <Button
              variant="outline"
              size="sm"
              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              disabled={updateJobStatusMutation.isPending}
              onClick={() => updateJobStatusMutation.mutate({ id: row.id, status: 'OPEN' })}
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Open
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const applicantColumns: ColumnDef<RecruitmentApplicantItem>[] = [
    {
      key: 'full_name',
      header: 'Candidate',
      sortKey: 'full_name',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar name={row.full_name} size="sm" />
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-900">{row.full_name}</div>
            <div className="truncate text-xs text-slate-500">
              {row.email} · {row.applicant_code}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'job_title',
      header: 'Applied Role',
      render: (row) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{row.job_title}</div>
          <div className="text-slate-500">
            {row.department_name} · {row.source}
          </div>
        </div>
      ),
    },
    {
      key: 'expected_salary',
      header: 'Expected Salary',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 tabular-nums">
          {row.expected_salary ? formatCurrencyIDR(row.expected_salary) : '-'}
        </span>
      ),
    },
    {
      key: 'applied_date',
      header: 'Applied Date',
      sortKey: 'applied_date',
      render: (row) => (
        <span className="text-sm text-slate-600 tabular-nums">
          {formatDateDMY(row.applied_date)}
        </span>
      ),
    },
    {
      key: 'stage',
      header: 'Stage',
      sortKey: 'stage',
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${STAGE_TONES[row.stage]}`}
        >
          {row.stage}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => {
        const next = NEXT_STAGE[row.stage];
        return (
          <div className="flex items-center justify-end gap-1.5">
            {canUpdate && next ? (
              <Button
                variant="outline"
                size="sm"
                className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                disabled={updateStageMutation.isPending}
                onClick={() => updateStageMutation.mutate({ id: row.id, stage: next.stage })}
              >
                {next.label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            {canUpdate && row.stage !== 'HIRED' && row.stage !== 'REJECTED' ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                disabled={updateStageMutation.isPending}
                onClick={() => updateStageMutation.mutate({ id: row.id, stage: 'REJECTED' })}
              >
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment"
        description="Manage open job requisitions, headcount targets, and candidate hiring pipelines."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void apiDownload('/recruitment/export', 'recruitment-applicants.csv')}
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {canCreate ? (
              <>
                <Button variant="outline" onClick={() => setCreateAppOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  Add Candidate
                </Button>
                <Button onClick={() => setCreateJobOpen(true)}>
                  <Plus className="h-4 w-4" />
                  New Job Opening
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setActiveTab('jobs')}
          className={cn(
            'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
            activeTab === 'jobs'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          )}
        >
          Job Openings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('applicants')}
          className={cn(
            'rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
            activeTab === 'applicants'
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          )}
        >
          Candidates Pipeline
        </button>
      </div>

      {activeTab === 'jobs' ? (
        <>
          <FilterPanel
            hasActiveFilters={Boolean(jobSearch || jobStatus || jobDeptId)}
            onReset={() => {
              setJobSearch('');
              setJobStatus('');
              setJobDeptId('');
              setJobPage(1);
            }}
          >
            <div className="min-w-[220px] flex-1">
              <SearchInput
                value={jobSearch}
                onChange={(val) => {
                  setJobSearch(val);
                  setJobPage(1);
                }}
                placeholder="Search job code, title, or department..."
              />
            </div>
            <div className="w-full sm:w-44">
              <SearchableSelect
                value={jobStatus}
                onChange={(val) => {
                  setJobStatus(val);
                  setJobPage(1);
                }}
                options={JOB_STATUS_OPTIONS.filter((o) => o.value !== '')}
                placeholder="All Statuses"
                allowClear
              />
            </div>
            <div className="w-full sm:w-48">
              <SearchableSelect
                value={jobDeptId}
                onChange={(val) => {
                  setJobDeptId(val);
                  setJobPage(1);
                }}
                options={(departmentsQuery.data ?? []).map((d) => ({
                  label: d.department_name,
                  value: d.id,
                }))}
                placeholder="All Departments"
                allowClear
              />
            </div>
          </FilterPanel>

          {jobsQuery.isLoading ? (
            <LoadingState label="Loading job openings..." />
          ) : jobsQuery.isError ? (
            <ErrorState onRetry={() => void jobsQuery.refetch()} />
          ) : (jobsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              title="No job openings found"
              description="Publish a new job opening or adjust your filters."
            />
          ) : (
            <>
              <DataTable
                columns={jobColumns}
                data={jobsQuery.data?.data ?? []}
                rowKey={(r) => r.id}
                sortBy={jobSortBy}
                sortDir={jobSortDir}
                onSortChange={(key) => {
                  if (jobSortBy === key) setJobSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
                  else {
                    setJobSortBy(key);
                    setJobSortDir('asc');
                  }
                }}
              />
              {jobsQuery.data?.meta ? (
                <Pagination
                  meta={jobsQuery.data.meta}
                  onPageChange={setJobPage}
                  perPage={jobPerPage}
                  onPerPageChange={(next) => {
                    setJobPerPage(next);
                    setJobPage(1);
                  }}
                />
              ) : null}
            </>
          )}
        </>
      ) : (
        <>
          <FilterPanel
            hasActiveFilters={Boolean(appSearch || appJobId || appStage)}
            onReset={() => {
              setAppSearch('');
              setAppJobId('');
              setAppStage('');
              setAppPage(1);
            }}
          >
            <div className="min-w-[220px] flex-1">
              <SearchInput
                value={appSearch}
                onChange={(val) => {
                  setAppSearch(val);
                  setAppPage(1);
                }}
                placeholder="Search candidate, email, or role..."
              />
            </div>
            <div className="w-full sm:w-56">
              <SearchableSelect
                value={appJobId}
                onChange={(val) => {
                  setAppJobId(val);
                  setAppPage(1);
                }}
                options={(allJobsOptionsQuery.data ?? []).map((j) => ({
                  label: `${j.job_code} · ${j.title}`,
                  value: j.id,
                }))}
                placeholder="All Job Openings"
                allowClear
              />
            </div>
            <div className="w-full sm:w-44">
              <SearchableSelect
                value={appStage}
                onChange={(val) => {
                  setAppStage(val);
                  setAppPage(1);
                }}
                options={STAGE_OPTIONS.filter((o) => o.value !== '')}
                placeholder="All Stages"
                allowClear
              />
            </div>
          </FilterPanel>

          {applicantsQuery.isLoading ? (
            <LoadingState label="Loading candidates..." />
          ) : applicantsQuery.isError ? (
            <ErrorState onRetry={() => void applicantsQuery.refetch()} />
          ) : (applicantsQuery.data?.data ?? []).length === 0 ? (
            <EmptyState
              title="No candidates found"
              description="Add a new candidate or adjust your active filters."
            />
          ) : (
            <>
              <DataTable
                columns={applicantColumns}
                data={applicantsQuery.data?.data ?? []}
                rowKey={(r) => r.id}
                sortBy={appSortBy}
                sortDir={appSortDir}
                onSortChange={(key) => {
                  if (appSortBy === key) setAppSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
                  else {
                    setAppSortBy(key);
                    setAppSortDir('asc');
                  }
                }}
              />
              {applicantsQuery.data?.meta ? (
                <Pagination
                  meta={applicantsQuery.data.meta}
                  onPageChange={setAppPage}
                  perPage={appPerPage}
                  onPerPageChange={(next) => {
                    setAppPerPage(next);
                    setAppPage(1);
                  }}
                />
              ) : null}
            </>
          )}
        </>
      )}

      {/* New Job Opening Modal */}
      <Dialog open={createJobOpen} onOpenChange={setCreateJobOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New Job Opening</DialogTitle>
            <DialogDescription>
              Create a headcount requisition and publish it to the recruitment pipeline.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={jobForm.handleSubmit((v) => createJobMutation.mutate(v))}
            className="space-y-4"
          >
            <FormField label="Job Title" required error={jobForm.formState.errors.title?.message}>
              <Input placeholder="e.g. Senior Frontend Engineer" {...jobForm.register('title')} />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Department"
                required
                error={jobForm.formState.errors.department_id?.message}
              >
                <SearchableSelect
                  value={jobForm.watch('department_id')}
                  onChange={(val) =>
                    jobForm.setValue('department_id', val, { shouldValidate: true })
                  }
                  options={(departmentsQuery.data ?? []).map((d) => ({
                    label: d.department_name,
                    value: d.id,
                  }))}
                  placeholder="Select department"
                />
              </FormField>

              <FormField
                label="Position"
                required
                error={jobForm.formState.errors.position_id?.message}
              >
                <SearchableSelect
                  value={jobForm.watch('position_id')}
                  onChange={(val) => jobForm.setValue('position_id', val, { shouldValidate: true })}
                  options={(positionsQuery.data ?? []).map((p) => ({
                    label: p.position_name,
                    value: p.id,
                  }))}
                  placeholder="Select position"
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                label="Employment Type"
                required
                error={jobForm.formState.errors.employment_type?.message}
              >
                <SearchableSelect
                  value={jobForm.watch('employment_type')}
                  onChange={(val) =>
                    jobForm.setValue('employment_type', val, { shouldValidate: true })
                  }
                  placeholder="Select employment type"
                  options={[
                    { label: 'Permanent', value: 'PERMANENT' },
                    { label: 'Contract', value: 'CONTRACT' },
                    { label: 'Probation', value: 'PROBATION' },
                    { label: 'Internship', value: 'INTERNSHIP' },
                    { label: 'Part Time', value: 'PART_TIME' },
                  ]}
                />
              </FormField>

              <FormField
                label="Work Mode"
                required
                error={jobForm.formState.errors.work_mode?.message}
              >
                <SearchableSelect
                  value={jobForm.watch('work_mode')}
                  onChange={(val) => jobForm.setValue('work_mode', val, { shouldValidate: true })}
                  placeholder="Select work mode"
                  options={[
                    { label: 'WFO', value: 'WFO' },
                    { label: 'WFH', value: 'WFH' },
                    { label: 'Field', value: 'FIELD' },
                  ]}
                />
              </FormField>

              <FormField label="Headcount" required error={jobForm.formState.errors.headcount?.message}>
                <Input type="number" min={1} {...jobForm.register('headcount')} />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Branch">
                <SearchableSelect
                  value={jobForm.watch('branch_id') ?? ''}
                  onChange={(val) => jobForm.setValue('branch_id', val)}
                  options={(branchesQuery.data ?? []).map((b) => ({
                    label: b.branch_name,
                    value: b.id,
                  }))}
                  placeholder="Select branch"
                />
              </FormField>
              <FormField label="Closing Date">
                <Input type="date" {...jobForm.register('closing_date')} />
              </FormField>
            </div>

            <FormField label="Description">
              <Input
                placeholder="Key responsibilities and requirements"
                {...jobForm.register('description')}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateJobOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createJobMutation.isPending}>
                {createJobMutation.isPending ? 'Publishing...' : 'Publish Opening'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Candidate Modal */}
      <Dialog open={createAppOpen} onOpenChange={setCreateAppOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Candidate</DialogTitle>
            <DialogDescription>Register an applicant into a job opening pipeline.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={appForm.handleSubmit((v) => createApplicantMutation.mutate(v))}
            className="space-y-4"
          >
            <FormField
              label="Job Opening"
              required
              error={appForm.formState.errors.job_posting_id?.message}
            >
              <SearchableSelect
                value={appForm.watch('job_posting_id')}
                onChange={(val) => appForm.setValue('job_posting_id', val, { shouldValidate: true })}
                options={(allJobsOptionsQuery.data ?? []).map((j) => ({
                  label: `${j.job_code} · ${j.title}`,
                  value: j.id,
                }))}
                placeholder="Select job opening"
              />
            </FormField>

            <FormField
              label="Full Name"
              required
              error={appForm.formState.errors.full_name?.message}
            >
              <Input placeholder="Candidate full name" {...appForm.register('full_name')} />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Email" required error={appForm.formState.errors.email?.message}>
                <Input type="email" placeholder="name@email.com" {...appForm.register('email')} />
              </FormField>
              <FormField label="Phone">
                <Input placeholder="+62 812..." {...appForm.register('phone')} />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Source" required error={appForm.formState.errors.source?.message}>
                <SearchableSelect
                  value={appForm.watch('source')}
                  onChange={(val) => appForm.setValue('source', val, { shouldValidate: true })}
                  placeholder="Select source"
                  options={[
                    { label: 'LinkedIn', value: 'LinkedIn' },
                    { label: 'Referral', value: 'Referral' },
                    { label: 'Job Portal', value: 'Job Portal' },
                    { label: 'Career Site', value: 'Career Site' },
                  ]}
                />
              </FormField>
              <FormField label="Expected Salary (IDR)">
                <Input type="number" placeholder="15000000" {...appForm.register('expected_salary')} />
              </FormField>
            </div>

            <FormField label="Notes">
              <Input placeholder="Initial screening notes" {...appForm.register('notes')} />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateAppOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createApplicantMutation.isPending}>
                {createApplicantMutation.isPending ? 'Saving...' : 'Add Candidate'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Job Details Modal */}
      <Dialog open={Boolean(selectedJob)} onOpenChange={() => setSelectedJob(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedJob?.title}</DialogTitle>
            <DialogDescription>
              {selectedJob?.job_code} · {selectedJob?.department_name}
            </DialogDescription>
          </DialogHeader>
          {selectedJob ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <div className="text-slate-400">Position</div>
                  <div className="font-semibold text-slate-900">{selectedJob.position_name}</div>
                </div>
                <div>
                  <div className="text-slate-400">Branch</div>
                  <div className="font-semibold text-slate-900">{selectedJob.branch_name ?? '-'}</div>
                </div>
                <div>
                  <div className="text-slate-400">Type & Mode</div>
                  <div className="font-semibold text-slate-900">
                    {selectedJob.employment_type} · {selectedJob.work_mode}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Closing Date</div>
                  <div className="font-semibold text-slate-900">
                    {selectedJob.closing_date ? formatDateDMY(selectedJob.closing_date) : '-'}
                  </div>
                </div>
              </div>
              {selectedJob.description ? (
                <div className="rounded-xl border border-slate-200 p-4 text-slate-600">
                  {selectedJob.description}
                </div>
              ) : null}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedJob(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
