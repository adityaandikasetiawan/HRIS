import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  ActionMenu,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  type ColumnDef,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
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
import { apiRequest, ApiError } from '@/lib/api-client';
import type { DocumentCategoryItem, DocumentClassification } from '@/types/api';

const CLASSIFICATION_LABELS: Record<DocumentClassification, string> = {
  UMUM: 'Umum',
  TERBATAS: 'Terbatas',
  RAHASIA: 'Rahasia',
};

interface CategoryFormState {
  code: string;
  name: string;
  description: string;
  default_classification: DocumentClassification | '';
  retention_years: number;
  requires_expiry: boolean;
}

const INITIAL_FORM: CategoryFormState = {
  code: '',
  name: '',
  description: '',
  default_classification: '',
  retention_years: 5,
  requires_expiry: false,
};

export default function DocumentCategoriesPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('employee_document.create');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentCategoryItem | null>(null);
  const [form, setForm] = useState<CategoryFormState>(INITIAL_FORM);

  const categoriesQuery = useQuery({
    queryKey: ['documents', 'categories'],
    queryFn: async () => (await apiRequest<DocumentCategoryItem[]>('/documents/categories')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return (
          await apiRequest<DocumentCategoryItem>(`/documents/categories/${editing.id}`, {
            method: 'PUT',
            body: {
              name: form.name,
              description: form.description,
              default_classification: form.default_classification || undefined,
              retention_years: Number(form.retention_years),
              requires_expiry: form.requires_expiry,
            },
          })
        ).data;
      }
      return (
        await apiRequest<DocumentCategoryItem>('/documents/categories', {
          method: 'POST',
          body: {
            code: form.code,
            name: form.name,
            description: form.description,
            default_classification: form.default_classification || undefined,
            retention_years: Number(form.retention_years),
            requires_expiry: form.requires_expiry,
          },
        })
      ).data;
    },
    onSuccess: () => {
      notifySuccess(editing ? 'Kategori dokumen diperbarui' : 'Kategori dokumen ditambahkan');
      setDialogOpen(false);
      setEditing(null);
      setForm(INITIAL_FORM);
      void queryClient.invalidateQueries({ queryKey: ['documents', 'categories'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menyimpan kategori',
        err instanceof ApiError ? err.message : 'Periksa kembali data kategori.'
      );
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setDialogOpen(true);
  };

  const openEdit = (cat: DocumentCategoryItem) => {
    setEditing(cat);
    setForm({
      code: cat.code,
      name: cat.name,
      description: cat.description,
      default_classification: cat.default_classification,
      retention_years: cat.retention_years,
      requires_expiry: cat.requires_expiry,
    });
    setDialogOpen(true);
  };

  const columns: ColumnDef<DocumentCategoryItem>[] = [
    {
      key: 'code',
      header: 'Kode & Kategori',
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Klasifikasi Default',
      render: (row) => (
        <Badge
          variant={
            row.default_classification === 'RAHASIA'
              ? 'danger'
              : row.default_classification === 'TERBATAS'
                ? 'warning'
                : 'neutral'
          }
        >
          {CLASSIFICATION_LABELS[row.default_classification]}
        </Badge>
      ),
    },
    {
      key: 'retention',
      header: 'Masa Retensi',
      render: (row) => <span className="text-sm font-medium">{row.retention_years} tahun</span>,
    },
    {
      key: 'expiry',
      header: 'Wajib Kedaluwarsa',
      render: (row) => (
        <Badge variant={row.requires_expiry ? 'info' : 'neutral'}>
          {row.requires_expiry ? 'Wajib' : 'Opsional'}
        </Badge>
      ),
    },
    {
      key: 'count',
      header: 'Dokumen Aktif',
      render: (row) => <span className="text-sm">{row.document_count}</span>,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Aksi',
            render: (row: DocumentCategoryItem) => (
              <ActionMenu
                ariaLabel={`Aksi ${row.name}`}
                items={[
                  {
                    label: 'Ubah',
                    icon: <Pencil className="h-3.5 w-3.5" />,
                    onClick: () => openEdit(row),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  const rows = categoriesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kategori Dokumen"
        description="Atur klasifikasi akses default, masa retensi penghapusan lunak (BL-04-05), dan kewajiban tanggal kedaluwarsa per kategori."
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Tambah Kategori
            </Button>
          ) : undefined
        }
      />

      {categoriesQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat kategori dokumen..." />
      ) : categoriesQuery.isError ? (
        <ErrorState
          title="Gagal memuat kategori dokumen"
          message={
            categoriesQuery.error instanceof ApiError
              ? categoriesQuery.error.message
              : 'Terjadi kesalahan saat mengambil daftar kategori.'
          }
          onRetry={() => void categoriesQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada kategori dokumen"
          description="Tambahkan kategori dokumen pertama untuk mulai mengelompokkan arsip karyawan."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Ubah Kategori Dokumen' : 'Tambah Kategori Dokumen'}</DialogTitle>
            <DialogDescription>
              Tentukan klasifikasi default dan durasi retensi dokumen pada kategori ini.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            <FormField label="Kode Kategori" required htmlFor="cat-code">
              <Input
                id="cat-code"
                value={form.code}
                disabled={Boolean(editing)}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="Contoh: CERT_K3"
                required
              />
            </FormField>
            <FormField label="Nama Kategori" required htmlFor="cat-name">
              <Input
                id="cat-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Contoh: Sertifikasi Keselamatan Kerja"
                required
              />
            </FormField>
            <FormField label="Deskripsi" htmlFor="cat-desc">
              <Input
                id="cat-desc"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Ringkasan jenis dokumen dalam kategori ini"
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Klasifikasi Default" required htmlFor="cat-class">
                <SearchableSelect
                  id="cat-class"
                  value={form.default_classification}
                  onChange={(val) =>
                    setForm((f) => ({
                      ...f,
                      default_classification: val as DocumentClassification,
                    }))
                  }
                  placeholder="Pilih klasifikasi..."
                  searchPlaceholder="Cari klasifikasi..."
                  options={[
                    { value: 'UMUM', label: 'Umum' },
                    { value: 'TERBATAS', label: 'Terbatas' },
                    { value: 'RAHASIA', label: 'Rahasia' },
                  ]}
                />
              </FormField>
              <FormField label="Masa Retensi (Tahun)" required htmlFor="cat-ret">
                <Input
                  id="cat-ret"
                  type="number"
                  min={1}
                  max={50}
                  value={form.retention_years}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, retention_years: Number(e.target.value) }))
                  }
                  required
                />
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.requires_expiry}
                onChange={(e) => setForm((f) => ({ ...f, requires_expiry: e.target.checked }))}
                className="h-4 w-4 rounded border-input"
              />
              Wajib mencantumkan tanggal kedaluwarsa saat unggah
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
