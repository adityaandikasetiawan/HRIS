import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  Plus,
  RefreshCw,
  Scale,
  Settings2,
  User,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  ContractCategory,
  ContractPolicyRule,
  ContractPolicyVersion,
  EmploymentContractRecord,
  PolicyEnforcementMode,
  RegulatoryParameter,
} from '@/types/api';
import {
  ActionMenu,
  DataTable,
  DatePicker,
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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

const CONTRACT_TYPE_OPTIONS = [
  { label: 'PKWT', value: 'PKWT' },
  { label: 'PKWTT', value: 'PKWTT' },
  { label: 'Probation', value: 'PROBATION' },
  { label: 'Internship', value: 'INTERNSHIP' },
  { label: 'Outsource', value: 'OUTSOURCE' },
];

const CONTRACT_STATUS_OPTIONS = [
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Expiring', value: 'EXPIRING' },
  { label: 'Expired', value: 'EXPIRED' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'Draft', value: 'DRAFT' },
];

const CONTRACT_TYPE_TONES: Record<ContractCategory, string> = {
  PKWT: 'bg-blue-50 text-blue-700 border-blue-200',
  PKWTT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PROBATION: 'bg-amber-50 text-amber-800 border-amber-200',
  INTERNSHIP: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  OUTSOURCE: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function EmploymentContractsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManageContracts = hasPermission('employee.create') || hasPermission('employee.update');
  const canConfigurePolicy =
    hasPermission('organization.update') || hasPermission('role.update');

  const [search, setSearch] = useState('');
  const [contractType, setContractType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [policyDialogOpen, setPolicyDialogOpen] = useState(false);
  const [policyVersionInput, setPolicyVersionInput] = useState('');
  const [policyEffectiveDate, setPolicyEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [draftRules, setDraftRules] = useState<ContractPolicyRule[]>([]);
  const [draftRegParams, setDraftRegParams] = useState<RegulatoryParameter[]>([]);

  const contractsQuery = useQuery({
    queryKey: ['employment', 'contracts', { search, contractType, status, page, pageSize }],
    queryFn: async () => {
      const qs = buildQueryString({
        search,
        contract_type: contractType,
        status,
        page,
        per_page: pageSize,
      });
      return apiRequest<EmploymentContractRecord[]>(`/employment/contracts${qs}`);
    },
  });

  const policiesQuery = useQuery({
    queryKey: ['employment', 'policies'],
    queryFn: async () => (await apiRequest<ContractPolicyVersion[]>('/employment/policies')).data,
  });

  const activePolicy = (policiesQuery.data ?? []).find((p) => p.is_active) ?? policiesQuery.data?.[0];

  const openPolicyDialog = () => {
    if (activePolicy) {
      setPolicyVersionInput(`v2026.${(policiesQuery.data?.length ?? 1) + 1}`);
      setPolicyEffectiveDate(new Date().toISOString().slice(0, 10));
      setDraftRules(activePolicy.rules.map((r) => ({ ...r })));
      setDraftRegParams(activePolicy.regulatory_parameters.map((p) => ({ ...p })));
    }
    setPolicyDialogOpen(true);
  };

  const savePolicyMutation = useMutation({
    mutationFn: async () =>
      apiRequest<ContractPolicyVersion>('/employment/policies', {
        method: 'POST',
        body: {
          version: policyVersionInput,
          effective_date: policyEffectiveDate,
          rules: draftRules,
          regulatory_parameters: draftRegParams,
        },
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Kebijakan kontrak diperbarui',
        `Versi ${res.data.version} aktif tanpa memerlukan rilis aplikasi.`
      );
      setPolicyDialogOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['employment', 'policies'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menyimpan kebijakan',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const rows = contractsQuery.data?.data ?? [];
  const meta = contractsQuery.data?.meta;

  const activeCount = rows.filter((r) => r.status === 'ACTIVE').length;
  const expiringCount = rows.filter((r) => r.status === 'EXPIRING').length;
  const pkwtCount = rows.filter((r) => r.contract_type === 'PKWT').length;

  const updateRuleField = <K extends keyof ContractPolicyRule>(
    idx: number,
    key: K,
    value: ContractPolicyRule[K]
  ) => {
    setDraftRules((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: value } : r)));
  };

  const updateRegParamValue = (idx: number, value: string) => {
    setDraftRegParams((prev) =>
      prev.map((p, i) =>
        i === idx ? { ...p, value, status: 'ACTIVE_OVERRIDE' } : p
      )
    );
  };

  const columns: ColumnDef<EmploymentContractRecord>[] = [
    {
      key: 'contract_number',
      header: 'No. Kontrak & Karyawan',
      render: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.contract_number}
            </span>
            {row.extension_sequence > 0 ? (
              <Badge variant="info">Perpanjangan #{row.extension_sequence}</Badge>
            ) : null}
          </div>
          <Link
            to={`/employees/${row.employee_id}`}
            className="mt-0.5 block truncate text-sm font-medium text-slate-800 hover:text-indigo-600"
          >
            {row.employee_name}
          </Link>
          <div className="text-xs text-slate-500">
            {row.employee_number} · {row.department_name} · {row.position_name}
          </div>
        </div>
      ),
    },
    {
      key: 'contract_type',
      header: 'Jenis Hubungan Kerja',
      render: (row) => (
        <div className="space-y-1">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${CONTRACT_TYPE_TONES[row.contract_type]}`}
          >
            {row.contract_type}
          </span>
          <div className="text-[11px] text-slate-400">Policy {row.policy_version}</div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Periode Kontrak',
      render: (row) => (
        <div className="text-xs tabular-nums">
          <div className="font-medium text-slate-800">
            {formatDateDMY(row.start_date)} — {row.end_date ? formatDateDMY(row.end_date) : 'Tetap'}
          </div>
          {row.probation_end_date ? (
            <div className="text-slate-500">
              Probation s/d {formatDateDMY(row.probation_end_date)}
            </div>
          ) : null}
          {row.days_until_expiry !== null && row.status !== 'CLOSED' ? (
            <div
              className={`mt-0.5 font-medium ${
                row.days_until_expiry <= 14
                  ? 'text-rose-600'
                  : row.days_until_expiry <= 30
                    ? 'text-amber-600'
                    : 'text-slate-500'
              }`}
            >
              {row.days_until_expiry >= 0
                ? `Sisa ${row.days_until_expiry} hari`
                : `Lewat ${Math.abs(row.days_until_expiry)} hari`}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.status} />
          {row.policy_warnings.length > 0 ? (
            <div className="flex items-center gap-1 text-[11px] text-amber-700">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>{row.policy_warnings.length} peringatan aturan</span>
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Aksi ${row.contract_number}`}
          items={[
            {
              label: 'Perpanjang',
              icon: <RefreshCw className="h-3.5 w-3.5" />,
              to: `/employment/contracts/${row.id}/renew`,
              hidden: !(canManageContracts && (row.status === 'ACTIVE' || row.status === 'EXPIRING')),
            },
            {
              label: 'Profil',
              icon: <User className="h-3.5 w-3.5" />,
              to: `/employees/${row.employee_id}`,
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Kontrak Kerja"
        description="Kelola kontrak PKWT, PKWTT, masa percobaan, perpanjangan, dan kepatuhan aturan kontrak berversi (HR-03)."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/employment/expiring">
                <CalendarClock className="h-4 w-4" />
                Akan Berakhir
              </Link>
            </Button>
            {canConfigurePolicy ? (
              <Button variant="outline" onClick={openPolicyDialog}>
                <Settings2 className="h-4 w-4" />
                Aturan &amp; UU 27/2026
              </Button>
            ) : null}
            {canManageContracts ? (
              <Button asChild>
                <Link to="/employment/contracts/new">
                  <Plus className="h-4 w-4" />
                  Buat Kontrak
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {/* Policy & Summary strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 pt-5 sm:p-5 sm:pt-5">
            <div className="text-xs font-medium text-slate-500">Kontrak Aktif (Halaman Ini)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{activeCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-5 sm:p-5 sm:pt-5">
            <div className="text-xs font-medium text-slate-500">Akan Berakhir (≤ 90 Hari)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{expiringCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-5 sm:p-5 sm:pt-5">
            <div className="text-xs font-medium text-slate-500">Total PKWT</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-blue-700">{pkwtCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 pt-5 sm:p-5 sm:pt-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Versi Aturan Aktif</span>
              <Scale className="h-3.5 w-3.5 text-indigo-600" />
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900">
                {activePolicy?.version ?? '—'}
              </span>
              {activePolicy ? (
                <span className="text-xs text-slate-500">
                  {activePolicy.regulatory_parameters.length} param UU 27/2026
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <FilterPanel
        onReset={() => {
          setSearch('');
          setContractType('');
          setStatus('');
          setPage(1);
        }}
        hasActiveFilters={Boolean(search || contractType || status)}
      >
        <div className="min-w-[220px] flex-1">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Cari no. kontrak, nama karyawan, atau departemen..."
          />
        </div>
        <div className="w-full sm:w-44">
          <SearchableSelect
            value={contractType}
            onChange={(val) => {
              setContractType(val);
              setPage(1);
            }}
            options={CONTRACT_TYPE_OPTIONS}
            placeholder="Semua Jenis"
            allowClear
          />
        </div>
        <div className="w-full sm:w-44">
          <SearchableSelect
            value={status}
            onChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            options={CONTRACT_STATUS_OPTIONS}
            placeholder="Semua Status"
            allowClear
          />
        </div>
      </FilterPanel>

      {contractsQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat daftar kontrak kerja..." />
      ) : contractsQuery.isError ? (
        <ErrorState
          title="Gagal memuat daftar kontrak"
          onRetry={() => void contractsQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada kontrak kerja"
          description="Sesuaikan filter pencarian atau tambahkan kontrak baru untuk karyawan."
          action={
            canManageContracts ? (
              <Button asChild>
                <Link to="/employment/contracts/new">
                  <Plus className="h-4 w-4" />
                  Buat Kontrak Baru
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
          {meta ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              perPage={pageSize}
              onPerPageChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : null}
        </>
      )}

      {/* BL-03-01 & BL-03-06: Versioned Contract Rules & UU 27/2026 Regulatory Parameters */}
      <Dialog open={policyDialogOpen} onOpenChange={setPolicyDialogOpen}>
        <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Parameter Aturan Kontrak Berversi &amp; Regulasi UU 27/2026</DialogTitle>
            <DialogDescription>
              Konfigurasi batas durasi, jumlah perpanjangan, masa percobaan, mode penegakan
              (Peringatan / Blokir), serta parameter turunan UU 27/2026 tanpa rilis aplikasi.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Versi Kebijakan Baru" required>
                <Input
                  value={policyVersionInput}
                  onChange={(e) => setPolicyVersionInput(e.target.value)}
                  placeholder="v2026.3"
                />
              </FormField>
              <FormField label="Tanggal Efektif" required htmlFor="policy-effective-date">
                <DatePicker
                  id="policy-effective-date"
                  value={policyEffectiveDate}
                  onChange={setPolicyEffectiveDate}
                  placeholder="Pilih tanggal efektif"
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Tabel Aturan per Jenis Kontrak (BL-03-01)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Jenis</th>
                      <th className="px-3 py-2 font-semibold">Maks Durasi (Bln)</th>
                      <th className="px-3 py-2 font-semibold">Maks Perpanjangan</th>
                      <th className="px-3 py-2 font-semibold">Maks Probation (Bln)</th>
                      <th className="px-3 py-2 font-semibold">Mode Penegakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {draftRules.map((rule, idx) => (
                      <tr key={rule.contract_type}>
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {rule.contract_type}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-24"
                            value={rule.max_duration_months ?? ''}
                            placeholder="∞"
                            onChange={(e) =>
                              updateRuleField(
                                idx,
                                'max_duration_months',
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-24"
                            value={rule.max_extensions ?? ''}
                            placeholder="∞"
                            onChange={(e) =>
                              updateRuleField(
                                idx,
                                'max_extensions',
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-24"
                            value={rule.probation_max_months ?? ''}
                            placeholder="0"
                            onChange={(e) =>
                              updateRuleField(
                                idx,
                                'probation_max_months',
                                e.target.value === '' ? null : Number(e.target.value)
                              )
                            }
                          />
                        </td>
                        <td className="px-3 py-2">
                          <SearchableSelect
                            ariaLabel={`Mode penegakan ${rule.contract_type}`}
                            value={rule.enforcement_mode}
                            onChange={(val) =>
                              updateRuleField(
                                idx,
                                'enforcement_mode',
                                val as PolicyEnforcementMode
                              )
                            }
                            placeholder="Pilih mode..."
                            searchPlaceholder="Cari mode..."
                            className="min-w-[165px]"
                            options={[
                              { value: 'WARN', label: 'Peringatan (WARN)' },
                              { value: 'BLOCK', label: 'Blokir (BLOCK)' },
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Parameter Regulasi UU 27/2026 Tanpa Rilis (BL-03-06)
              </h3>
              <div className="space-y-2">
                {draftRegParams.map((param, idx) => (
                  <div
                    key={param.key}
                    className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-6">
                      <div className="text-xs font-semibold text-slate-900">{param.label}</div>
                      <div className="text-[11px] text-slate-500">{param.regulation_ref}</div>
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        aria-label={param.label}
                        className="h-8 bg-white text-xs"
                        value={param.value}
                        onChange={(e) => updateRegParamValue(idx, e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-2 sm:text-right">
                      <Badge
                        variant={param.status === 'ACTIVE_OVERRIDE' ? 'info' : 'warning'}
                      >
                        {param.status === 'ACTIVE_OVERRIDE' ? 'Disesuaikan' : 'Menunggu PP'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPolicyDialogOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => savePolicyMutation.mutate()}
              disabled={savePolicyMutation.isPending}
            >
              {savePolicyMutation.isPending ? 'Menyimpan...' : 'Simpan Versi Kebijakan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
