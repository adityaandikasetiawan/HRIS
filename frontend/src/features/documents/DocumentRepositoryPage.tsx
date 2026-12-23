import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArchiveRestore,
  Download,
  Eye,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  ConfirmationDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  LoadingState,
  PageHeader,
  SearchInput,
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
import { useToast } from '@/components/ui/toast';
import { apiDownload, apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY, formatFileSize } from '@/lib/utils';
import type {
  DocumentCategoryItem,
  DocumentClassification,
  DocumentOpenResponse,
  ManagedDocumentItem,
} from '@/types/api';

const CLASSIFICATION_LABELS: Record<DocumentClassification, string> = {
  UMUM: 'Umum',
  TERBATAS: 'Terbatas',
  RAHASIA: 'Rahasia',
};

function classificationVariant(classification: DocumentClassification): 'neutral' | 'warning' | 'danger' {
  if (classification === 'RAHASIA') return 'danger';
  if (classification === 'TERBATAS') return 'warning';
  return 'neutral';
}

export default function DocumentRepositoryPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canUpload = hasPermission('employee_document.create');
  const canDelete = hasPermission('employee_document.delete');

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [classification, setClassification] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [previewData, setPreviewData] = useState<DocumentOpenResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedDocumentItem | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['documents', 'categories'],
    queryFn: async () => (await apiRequest<DocumentCategoryItem[]>('/documents/categories')).data,
  });

  const documentsQuery = useQuery({
    queryKey: ['documents', { search, categoryId, classification, includeDeleted }],
    queryFn: async () => {
      const qs = buildQueryString({
        search: search || undefined,
        category_id: categoryId || undefined,
        classification: classification || undefined,
        include_deleted: includeDeleted ? 'true' : undefined,
      });
      return (await apiRequest<ManagedDocumentItem[]>(`/documents${qs}`)).data;
    },
  });

  const openMutation = useMutation({
    mutationFn: async (docId: string) =>
      (await apiRequest<DocumentOpenResponse>(`/documents/${docId}/open`)).data,
    onSuccess: (res) => {
      setPreviewData(res);
      if (res.audit_logged) {
        notifySuccess(
          'Dokumen sensitif dibuka',
          'Akses dokumen Terbatas/Rahasia telah dicatat pada Audit Log (BL-04-03).'
        );
      }
    },
    onError: (err) => {
      notifyError(
        'Akses dokumen ditolak',
        err instanceof ApiError ? err.message : 'Tidak dapat membuka dokumen.'
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (docId: string) =>
      (await apiRequest<ManagedDocumentItem>(`/documents/${docId}`, { method: 'DELETE' })).data,
    onSuccess: (res) => {
      notifySuccess(
        'Dokumen dihapus lunak (Soft Delete)',
        res.retention_until
          ? `Disimpan sesuai kebijakan retensi hingga ${formatDateDMY(res.retention_until)} (BL-04-05).`
          : 'Dokumen dipindahkan ke arsip terhapus lunak.'
      );
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menghapus dokumen',
        err instanceof ApiError ? err.message : 'Terjadi kesalahan saat menghapus dokumen.'
      );
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (docId: string) =>
      (await apiRequest<ManagedDocumentItem>(`/documents/${docId}/restore`, { method: 'POST' })).data,
    onSuccess: () => {
      notifySuccess('Dokumen dipulihkan', 'Dokumen kembali aktif di repositori.');
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal memulihkan dokumen',
        err instanceof ApiError ? err.message : undefined
      );
    },
  });

  const handleDownload = async (doc: ManagedDocumentItem) => {
    try {
      await apiDownload(`/documents/${doc.id}/download`, doc.file_name);
      if (doc.classification === 'TERBATAS' || doc.classification === 'RAHASIA') {
        notifySuccess(
          'Unduhan tercatat di Audit Log',
          `Unduhan dokumen ${CLASSIFICATION_LABELS[doc.classification]} (${doc.title}) telah direkam (BL-04-03).`
        );
      } else {
        notifySuccess('Dokumen diunduh', doc.file_name);
      }
    } catch (err) {
      notifyError(
        'Unduhan ditolak',
        err instanceof ApiError ? err.message : 'Anda tidak memiliki izin mengunduh dokumen ini.'
      );
    }
  };

  const rows = documentsQuery.data ?? [];
  const stats = useMemo(() => {
    const active = rows.filter((r) => !r.deleted_at);
    return {
      total: active.length,
      terbatas: active.filter((r) => r.classification === 'TERBATAS').length,
      rahasia: active.filter((r) => r.classification === 'RAHASIA').length,
      softDeleted: rows.filter((r) => Boolean(r.deleted_at)).length,
    };
  }, [rows]);

  const columns: ColumnDef<ManagedDocumentItem>[] = [
    {
      key: 'title',
      header: 'Dokumen',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span>{row.title}</span>
            {row.deleted_at ? <Badge variant="danger">Terhapus Lunak</Badge> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {row.file_name} · {formatFileSize(row.file_size_bytes)} ·{' '}
            <span className="font-mono">{row.verified_mime_type}</span>
          </p>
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
      key: 'category',
      header: 'Kategori',
      render: (row) => (
        <div>
          <p className="text-sm text-foreground">{row.category_name}</p>
          <p className="font-mono text-xs text-muted-foreground">{row.category_code}</p>
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Klasifikasi & Akses',
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Badge variant={classificationVariant(row.classification)}>
              {CLASSIFICATION_LABELS[row.classification]}
            </Badge>
            {row.scan_status === 'CLEAN' ? (
              <Badge variant="success">
                <ShieldCheck className="mr-1 h-3 w-3" />
                Terpindai
              </Badge>
            ) : (
              <Badge variant="danger">Ditolak</Badge>
            )}
          </div>
          {!row.can_access ? (
            <p className="flex items-center gap-1 text-xs text-destructive">
              <Lock className="h-3 w-3 shrink-0" />
              <span>Akses terbatas peran</span>
            </p>
          ) : row.classification !== 'UMUM' ? (
            <p className="text-xs text-muted-foreground">Akses dicatat ke Audit Log</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'expiry',
      header: 'Masa Berlaku / Retensi',
      render: (row) => (
        <div className="text-xs">
          {row.deleted_at ? (
            <p className="text-destructive">
              Retensi s/d {row.retention_until ? formatDateDMY(row.retention_until) : '-'}
            </p>
          ) : row.expiry_date ? (
            <p className={row.days_until_expiry !== null && row.days_until_expiry <= 30 ? 'font-medium text-amber-700' : 'text-foreground'}>
              Berlaku s/d {formatDateDMY(row.expiry_date)}
            </p>
          ) : (
            <p className="text-muted-foreground">Tanpa kedaluwarsa</p>
          )}
          <p className="text-muted-foreground">Unggah: {formatDateDMY(row.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {!row.deleted_at ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => openMutation.mutate(row.id)}
                disabled={openMutation.isPending}
                aria-label={`Buka ${row.title}`}
              >
                <Eye className="mr-1 h-3.5 w-3.5" />
                Buka
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleDownload(row)}
                aria-label={`Unduh ${row.title}`}
              >
                <Download className="mr-1 h-3.5 w-3.5" />
                Unduh
              </Button>
              {canDelete ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleteTarget(row)}
                  aria-label={`Hapus ${row.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </>
          ) : canDelete ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => restoreMutation.mutate(row.id)}
              disabled={restoreMutation.isPending}
            >
              <ArchiveRestore className="mr-1 h-3.5 w-3.5" />
              Pulihkan
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Arsip retensi</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositori Dokumen Karyawan"
        description="Kelola dokumen karyawan dengan klasifikasi akses (Umum, Terbatas, Rahasia), jejak audit akses, dan penghapusan lunak berbasis retensi."
        actions={
          canUpload ? (
            <Button asChild>
              <Link to="/documents/upload">
                <Upload className="mr-2 h-4 w-4" />
                Unggah Dokumen
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Dokumen Aktif
            </p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Klasifikasi Terbatas
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-700">{stats.terbatas}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Klasifikasi Rahasia
            </p>
            <p className="mt-1 text-2xl font-semibold text-destructive">{stats.rahasia}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Arsip Terhapus Lunak
            </p>
            <p className="mt-1 text-2xl font-semibold text-muted-foreground">{stats.softDeleted}</p>
          </CardContent>
        </Card>
      </div>

      <FilterPanel>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari judul, nama file, atau karyawan..."
        />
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
        <select
          aria-label="Filter klasifikasi akses"
          value={classification}
          onChange={(e) => setClassification(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Semua Klasifikasi</option>
          <option value="UMUM">Umum (HR, Pemilik)</option>
          <option value="TERBATAS">Terbatas (HRM, HRD)</option>
          <option value="RAHASIA">Rahasia (HRD & Peran Ditunjuk)</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          Tampilkan arsip terhapus lunak
        </label>
      </FilterPanel>

      {documentsQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat repositori dokumen..." />
      ) : documentsQuery.isError ? (
        <ErrorState
          title="Gagal memuat repositori dokumen"
          message={
            documentsQuery.error instanceof ApiError
              ? documentsQuery.error.message
              : 'Terjadi kesalahan saat mengambil daftar dokumen.'
          }
          onRetry={() => void documentsQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada dokumen ditemukan"
          description="Sesuaikan filter pencarian atau unggah dokumen karyawan baru ke repositori."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
      )}

      <Dialog open={Boolean(previewData)} onOpenChange={(open) => !open && setPreviewData(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{previewData?.document.title}</DialogTitle>
            <DialogDescription>
              Pratinjau metadata & verifikasi berkas ({previewData?.document.file_name})
            </DialogDescription>
          </DialogHeader>
          {previewData ? (
            <div className="space-y-3 text-sm">
              {previewData.audit_logged ? (
                <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-medium">Jejak Akses Tercatat (BL-04-03)</p>
                    <p>
                      Pembukaan dokumen klasifikasi{' '}
                      <strong>{CLASSIFICATION_LABELS[previewData.document.classification]}</strong>{' '}
                      telah direkam di Audit Log
                      {previewData.audit_log_id ? ` (ID: ${previewData.audit_log_id})` : ''}.
                    </p>
                  </div>
                </div>
              ) : null}
              <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs text-foreground">
                {previewData.preview_text}
              </pre>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewData(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Lunak Dokumen?"
        description={
          deleteTarget
            ? `Dokumen "${deleteTarget.title}" akan dihapus secara lunak (soft delete) dan tetap disimpan hingga masa kebijakan retensi berakhir (BL-04-05).`
            : ''
        }
        confirmLabel="Hapus Lunak"
        variant="destructive"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
