import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, Upload } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

  const [daysWindow, setDaysWindow] = useState('90');
  const [categoryId, setCategoryId] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['documents', 'categories'],
    queryFn: async () => (await apiRequest<DocumentCategoryItem[]>('/documents/categories')).data,
  });

  const expiringQuery = useQuery({
    queryKey: ['documents', 'expiring', { daysWindow, categoryId }],
    queryFn: async () => {
      const qs = buildQueryString({
        days: daysWindow,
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
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {canRemind ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => remindMutation.mutate(row.id)}
                disabled={remindMutation.isPending}
              >
                <BellRing className="mr-1 h-3.5 w-3.5" />
                Kirim Pengingat
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/documents/upload">
                  <Upload className="mr-1 h-3.5 w-3.5" />
                  Perbarui
                </Link>
              </Button>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">Hanya baca</span>
          )}
        </div>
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
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Sudah Kedaluwarsa
            </p>
            <p className="mt-1 text-2xl font-semibold text-destructive">
              {summary?.expired_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Dalam 30 Hari
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">
              {summary?.within_30_days ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              31 – 60 Hari
            </p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {summary?.within_60_days ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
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
        <select
          aria-label="Rentang hari kedaluwarsa"
          value={daysWindow}
          onChange={(e) => setDaysWindow(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="30">Kedaluwarsa s/d 30 hari ke depan</option>
          <option value="60">Kedaluwarsa s/d 60 hari ke depan</option>
          <option value="90">Kedaluwarsa s/d 90 hari ke depan</option>
          <option value="365">Semua dalam 1 tahun</option>
        </select>
        <select
          aria-label="Filter kategori dokumen"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Semua Kategori</option>
          {(categoriesQuery.data ?? []).map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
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
