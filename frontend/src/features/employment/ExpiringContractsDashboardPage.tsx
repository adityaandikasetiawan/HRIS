import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, RefreshCw, Settings2 } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  ContractReminderConfig,
  ContractReminderTier,
  EmploymentContractRecord,
  ExpiringContractsSummary,
} from '@/types/api';
import {
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SegmentedFilter,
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

export default function ExpiringContractsDashboardPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canAction = hasPermission('employee.update') || hasPermission('employee.create');
  const canConfigureReminders =
    hasPermission('organization.update') || hasPermission('role.update');

  const [windowDays, setWindowDays] = useState<'30' | '60' | '90'>('90');
  const [configOpen, setConfigOpen] = useState(false);
  const [draftTiers, setDraftTiers] = useState<ContractReminderTier[]>([]);

  const expiringQuery = useQuery({
    queryKey: ['employment', 'expiring', windowDays],
    queryFn: async () =>
      (await apiRequest<ExpiringContractsSummary>(`/employment/contracts/expiring?max_days=${windowDays}`))
        .data,
  });

  const reminderConfigQuery = useQuery({
    queryKey: ['employment', 'reminder-config'],
    queryFn: async () =>
      (await apiRequest<ContractReminderConfig>('/employment/reminder-config')).data,
  });

  const remindMutation = useMutation({
    mutationFn: async (contract: EmploymentContractRecord) =>
      apiRequest<EmploymentContractRecord>(`/employment/contracts/${contract.id}/remind`, {
        method: 'POST',
        body: { days_tier: contract.days_until_expiry ?? 30 },
      }),
    onSuccess: (res) => {
      notifySuccess(
        'Pengingat terkirim',
        `Notifikasi kontrak ${res.data.contract_number} telah dikirim ke HR & atasan langsung.`
      );
      void queryClient.invalidateQueries({ queryKey: ['employment', 'expiring'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal mengirim pengingat',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const saveConfigMutation = useMutation({
    mutationFn: async () =>
      apiRequest<ContractReminderConfig>('/employment/reminder-config', {
        method: 'PUT',
        body: { tiers: draftTiers },
      }),
    onSuccess: () => {
      notifySuccess('Konfigurasi pengingat T-N disimpan');
      setConfigOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['employment', 'reminder-config'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menyimpan konfigurasi',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan tidak terduga'
      );
    },
  });

  const openConfigDialog = () => {
    setDraftTiers((reminderConfigQuery.data?.tiers ?? []).map((t) => ({ ...t })));
    setConfigOpen(true);
  };

  const summary = expiringQuery.data;
  const items = summary?.items ?? [];

  const columns: ColumnDef<EmploymentContractRecord>[] = [
    {
      key: 'employee',
      header: 'Karyawan & Kontrak',
      render: (row) => (
        <div>
          <Link
            to={`/employees/${row.employee_id}`}
            className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
          >
            {row.employee_name}
          </Link>
          <div className="font-mono text-xs text-slate-500">
            {row.contract_number} · {row.department_name}
          </div>
        </div>
      ),
    },
    {
      key: 'contract_type',
      header: 'Jenis',
      render: (row) => <Badge variant="info">{row.contract_type}</Badge>,
    },
    {
      key: 'end_date',
      header: 'Berakhir Pada',
      render: (row) => (
        <div className="text-xs tabular-nums">
          <div className="font-semibold text-slate-900">
            {row.end_date ? formatDateDMY(row.end_date) : '—'}
          </div>
          <div
            className={`font-semibold ${
              (row.days_until_expiry ?? 999) <= 14
                ? 'text-rose-600'
                : (row.days_until_expiry ?? 999) <= 30
                  ? 'text-amber-600'
                  : 'text-slate-600'
            }`}
          >
            T-{row.days_until_expiry ?? 0} hari
          </div>
        </div>
      ),
    },
    {
      key: 'reminder',
      header: 'Status Pengingat',
      render: (row) =>
        row.reminder_tier_sent !== null ? (
          <Badge variant="success">Terkirim T-{row.reminder_tier_sent}</Badge>
        ) : (
          <Badge variant="neutral">Belum dikirim</Badge>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Tindak Lanjut',
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {canAction ? (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={remindMutation.isPending}
                onClick={() => remindMutation.mutate(row)}
              >
                <Bell className="h-3.5 w-3.5" />
                Kirim Pengingat
              </Button>
              <Button size="sm" asChild>
                <Link to={`/employment/contracts/${row.id}/renew`}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Perpanjang
                </Link>
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dasbor Kontrak Akan Berakhir"
        description="Pantau kontrak mendekati tanggal akhir berdasarkan tingkat pengingat T-N hari (BL-03-04) dan lakukan perpanjangan tepat waktu."
        actions={
          <>
            {canConfigureReminders ? (
              <Button variant="outline" onClick={openConfigDialog}>
                <Settings2 className="h-4 w-4" />
                Konfigurasi T-N Hari
              </Button>
            ) : null}
            <Button variant="outline" asChild>
              <Link to="/employment/contracts">Semua Kontrak</Link>
            </Button>
          </>
        }
      />

      {/* Urgency KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Kritis (≤ 14 Hari)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-rose-600">
              {summary?.critical_14d ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Segera (15 – 30 Hari)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-600">
              {summary?.soon_30d ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Mendatang (31 – 60 Hari)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-indigo-600">
              {summary?.upcoming_60d ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Perencanaan (61 – 90 Hari)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-700">
              {summary?.upcoming_90d ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active T-N Reminder Tiers */}
      {reminderConfigQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">Tingkat Pengingat Aktif (BL-03-04):</span>
            {reminderConfigQuery.data.tiers
              .filter((t) => t.enabled)
              .map((tier) => (
                <Badge key={tier.days_before} variant="info">
                  T-{tier.days_before} hari
                </Badge>
              ))}
          </div>
          <SegmentedFilter
            value={windowDays}
            onChange={(val) => setWindowDays(val as '30' | '60' | '90')}
            options={[
              { label: '≤ 30 Hari', value: '30' },
              { label: '≤ 60 Hari', value: '60' },
              { label: '≤ 90 Hari', value: '90' },
            ]}
          />
        </div>
      ) : null}

      {expiringQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat kontrak akan berakhir..." />
      ) : expiringQuery.isError ? (
        <ErrorState
          title="Gagal memuat dasbor kontrak akan berakhir"
          onRetry={() => void expiringQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada kontrak akan berakhir"
          description={`Tidak ada kontrak aktif yang berakhir dalam ${windowDays} hari ke depan.`}
        />
      ) : (
        <DataTable columns={columns} data={items} rowKey={(row) => row.id} />
      )}

      {/* Reminder T-N Config Dialog */}
      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Konfigurasi Pengingat Kontrak (T-N Hari)</DialogTitle>
            <DialogDescription>
              Atur beberapa tingkat jadwal pengingat sebelum tanggal berakhirnya kontrak (BL-03-04).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {draftTiers.map((tier, idx) => (
              <div
                key={`${tier.label}-${idx}`}
                className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 sm:items-center"
              >
                <div className="sm:col-span-3">
                  <label className="text-[11px] font-medium text-slate-500">Hari (T-N)</label>
                  <Input
                    type="number"
                    min={1}
                    max={180}
                    className="h-8"
                    value={tier.days_before}
                    onChange={(e) =>
                      setDraftTiers((prev) =>
                        prev.map((t, i) =>
                          i === idx ? { ...t, days_before: Number(e.target.value) || 1 } : t
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-6">
                  <div className="text-xs font-semibold text-slate-900">{tier.label}</div>
                  <div className="text-[11px] text-slate-500">
                    Kanal: {tier.channels.join(', ')} · Penerima: {tier.recipients.join(', ')}
                  </div>
                </div>
                <div className="sm:col-span-3 sm:text-right">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={tier.enabled}
                      onChange={(e) =>
                        setDraftTiers((prev) =>
                          prev.map((t, i) => (i === idx ? { ...t, enabled: e.target.checked } : t))
                        )
                      }
                    />
                    Aktif
                  </label>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfigOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => saveConfigMutation.mutate()}
              disabled={saveConfigMutation.isPending}
            >
              {saveConfigMutation.isPending ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
