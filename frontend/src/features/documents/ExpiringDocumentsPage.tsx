import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Upload } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  ActionMenu,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  SearchableSelect,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  DocumentCategoryItem,
  ExpiringDocumentsSummary,
  ManagedDocumentItem,
} from '@/types/api';

function expiryBadge(days: number | null) {
  if (days === null) return <Badge variant="neutral">-</Badge>;
  if (days < 0) return <Badge variant="danger">Kedaluwarsa ({Math.abs(days)} hari lalu)</Badge>;
  if (days <= 30) return <Badge variant="danger">T-{days} hari</Badge>;
  if (days <= 60) return <Badge variant="warning">T-{days} hari</Badge>;
  return <Badge variant="info">T-{days} hari</Badge>;
}

export default function ExpiringDocumentsPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canRemind = hasPermission('employee_document.create');

  const [daysWindow, setDaysWindow] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['documents', 'categories'],
    queryFn: async () => (await apiRequest<DocumentCategoryItem[]>('/documents/categories')).data,
  });

  const expiringQuery = useQuery({
    queryKey: ['documents', 'expiring', { daysWindow, categoryId }],
    queryFn: async () => {
      const qs = buildQueryString({
        days: daysWindow || '90',
        category_id: categoryId || undefined,
      });
      return (await apiRequest<ExpiringDocumentsSummary>(`/documents/expiring${qs}`)).data;
    },
  });

  const remindMutation = useMutation({
    mutationFn: async (docId: string) =>
      (await apiRequest<ManagedDocumentItem>(`/documents/${docId}/remind`, { method: 'POST' })).data,
    onSuccess: (updated) => {
      notifySuccess(
        'Pengingat kedaluwarsa terkirim',
        `Notifikasi pembaruan "${updated.title}" dikirim untuk ${updated.employee_name}.`
      );
      void queryClient.invalidateQueries({ queryKey: ['documents', 'expiring'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal mengirim pengingat',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan saat mengirim pengingat.'
      );
    },
  });

  const summary = expiringQuery.data;
  const rows = summary?.items ?? [];

  const columns: ColumnDef<ManagedDocumentItem>[] = [
    {
      key: 'title',
      header: 'Dokumen',
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.title}</p>
          <p className="text-xs text-muted-foreground">{row.category_name}</p>
        </div>
      ),
    },
    {
      key: 'employee',
      header: 'Karyawan',
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.employee_name}</p>
          <p className="text-xs text-muted-foreground">
            {row.employee_number} · {row.department_name}
          </p>
        </div>
      ),
    },
    {
      key: 'expiry',
      header: 'Tanggal Kedaluwarsa',
      render: (row) => (
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {row.expiry_date ? formatDateDMY(row.expiry_date) : '-'}
          </p>
          {expiryBadge(row.days_until_expiry)}
        </div>
      ),
    },
    {
      key: 'reminded',
      header: 'Pengingat Terakhir',
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.last_reminded_at ? formatDateDMY(row.last_reminded_at) : 'Belum pernah'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row) =>
        canRemind ? (
          <ActionMenu
            ariaLabel={`Aksi ${row.title}`}
            items={[
              {
                label: 'Kirim Pengingat',
                icon: <BellRing className="h-3.5 w-3.5" />,
                onClick: () => remindMutation.mutate(row.id),
              },
              {
                label: 'Perbarui',
                icon: <Upload className="h-3.5 w-3.5" />,
                to: '/documents/upload',
              },
            ]}
          />
        ) : (
          <span className="text-xs text-muted-foreground">Hanya baca</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dokumen Akan Kedaluwarsa"
        description="Pantau sertifikat, lisensi, paspor, dan dokumen berkala karyawan yang mendekati atau melewati masa berlaku."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Sudah Kedaluwarsa
            </p>
            <p className="mt-1 text-2xl font-semibold text-destructive">
              {summary?.expired_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Dalam 30 Hari
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">
              {summary?.within_30_days ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              31 – 60 Hari
            </p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {summary?.within_60_days ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 sm:pt-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              61 – 90 Hari
            </p>
            <p className="mt-1 text-2xl font-semibold text-muted-foreground">
              {summary?.within_90_days ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <FilterPanel>
        <SearchableSelect
          ariaLabel="Rentang hari kedaluwarsa"
          value={daysWindow}
          onChange={setDaysWindow}
          placeholder="Rentang hari kedaluwarsa"
          searchPlaceholder="Cari rentang..."
          allowClear
          className="min-w-[230px]"
          options={[
            { value: '30', label: 'Kedaluwarsa s/d 30 hari ke depan' },
            { value: '60', label: 'Kedaluwarsa s/d 60 hari ke depan' },
            { value: '90', label: 'Kedaluwarsa s/d 90 hari ke depan' },
            { value: '365', label: 'Semua dalam 1 tahun' },
          ]}
        />
        <SearchableSelect
          ariaLabel="Filter kategori dokumen"
          value={categoryId}
          onChange={setCategoryId}
          placeholder="Semua Kategori"
          searchPlaceholder="Cari kategori..."
          allowClear
          className="min-w-[190px]"
          options={(categoriesQuery.data ?? []).map((cat) => ({
            value: cat.id,
            label: cat.name,
            description: cat.code,
          }))}
        />
      </FilterPanel>

      {expiringQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat dokumen akan kedaluwarsa..." />
      ) : expiringQuery.isError ? (
        <ErrorState
          title="Gagal memuat dokumen kedaluwarsa"
          message={
            expiringQuery.error instanceof ApiError
              ? expiringQuery.error.message
              : 'Terjadi kesalahan saat memeriksa masa berlaku dokumen.'
          }
          onRetry={() => void expiringQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Tidak ada dokumen akan kedaluwarsa"
          description="Seluruh dokumen karyawan pada rentang waktu yang dipilih masih berlaku aman."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
      )}
    </div>
  );
}
