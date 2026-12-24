import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Pencil, Plus } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  ActionMenu,
  DataTable,
  EmptyState,
  ErrorState,
  FilterPanel,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
  SearchInput,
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
import { apiRequest, ApiError, buildQueryString } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type { LetterTemplateCategory, LetterTemplateItem } from '@/types/api';

const CATEGORY_LABELS: Record<LetterTemplateCategory, string> = {
  SK: 'Surat Keputusan (SK)',
  CONTRACT: 'Kontrak Kerja',
  CERTIFICATE: 'Surat Keterangan',
  WARNING: 'Surat Peringatan',
  OTHER: 'Lainnya',
};

interface TemplateFormState {
  code: string;
  name: string;
  category: LetterTemplateCategory | '';
  description: string;
  body_template: string;
  change_note: string;
}

const INITIAL_FORM: TemplateFormState = {
  code: '',
  name: '',
  category: '',
  description: '',
  body_template:
    'Kepada Yth. {{employee_name}} ({{employee_number}})\nJabatan: {{position_name}} — {{department_name}}\nTanggal Efektif: {{effective_date}}',
  change_note: '',
};

export default function LetterTemplatesPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canManage = hasPermission('employee_document.create');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LetterTemplateItem | null>(null);
  const [historyTarget, setHistoryTarget] = useState<LetterTemplateItem | null>(null);
  const [form, setForm] = useState<TemplateFormState>(INITIAL_FORM);

  const templatesQuery = useQuery({
    queryKey: ['documents', 'templates', { search, categoryFilter }],
    queryFn: async () => {
      const qs = buildQueryString({
        search: search || undefined,
        category: categoryFilter || undefined,
      });
      return (await apiRequest<LetterTemplateItem[]>(`/documents/templates${qs}`)).data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return (
          await apiRequest<LetterTemplateItem>(`/documents/templates/${editing.id}`, {
            method: 'PUT',
            body: {
              name: form.name,
              category: form.category || undefined,
              description: form.description,
              body_template: form.body_template,
              change_note: form.change_note || undefined,
            },
          })
        ).data;
      }
      return (
        await apiRequest<LetterTemplateItem>('/documents/templates', {
          method: 'POST',
          body: {
            code: form.code,
            name: form.name,
            category: form.category || undefined,
            description: form.description,
            body_template: form.body_template,
            change_note: form.change_note || undefined,
          },
        })
      ).data;
    },
    onSuccess: (saved) => {
      notifySuccess(
        editing ? `Template diperbarui ke v${saved.current_version}` : 'Template surat dibuat',
        editing
          ? 'Versi baru diterbitkan; surat lama yang sudah terbit tetap memakai versi sebelumnya (BL-04-04).'
          : undefined
      );
      setDialogOpen(false);
      setEditing(null);
      setForm(INITIAL_FORM);
      void queryClient.invalidateQueries({ queryKey: ['documents', 'templates'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menyimpan template',
        err instanceof ApiError ? err.message : 'Periksa kembali isi template.'
      );
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setDialogOpen(true);
  };

  const openEdit = (tpl: LetterTemplateItem) => {
    setEditing(tpl);
    setForm({
      code: tpl.code,
      name: tpl.name,
      category: tpl.category,
      description: tpl.description,
      body_template: tpl.body_template,
      change_note: '',
    });
    setDialogOpen(true);
  };

  const columns: ColumnDef<LetterTemplateItem>[] = [
    {
      key: 'name',
      header: 'Template Surat',
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{row.code}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Jenis',
      render: (row) => <Badge variant="neutral">{CATEGORY_LABELS[row.category]}</Badge>,
    },
    {
      key: 'version',
      header: 'Versi Aktif',
      render: (row) => (
        <div className="space-y-0.5">
          <Badge variant="info">v{row.current_version}</Badge>
          <p className="text-xs text-muted-foreground">{row.versions.length} riwayat versi</p>
        </div>
      ),
    },
    {
      key: 'placeholders',
      header: 'Variabel Placeholder',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.placeholders.slice(0, 4).map((p) => (
            <span
              key={p}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
            >
              {`{{${p}}}`}
            </span>
          ))}
          {row.placeholders.length > 4 ? (
            <span className="text-xs text-muted-foreground">+{row.placeholders.length - 4}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'updated',
      header: 'Diperbarui',
      render: (row) => (
        <div className="text-xs">
          <p className="text-foreground">{formatDateDMY(row.updated_at)}</p>
          <p className="text-muted-foreground">{row.updated_by}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Aksi ${row.name}`}
          items={[
            {
              label: 'Versi',
              icon: <History className="h-3.5 w-3.5" />,
              onClick: () => setHistoryTarget(row),
            },
            {
              label: 'Ubah',
              icon: <Pencil className="h-3.5 w-3.5" />,
              hidden: !canManage,
              onClick: () => openEdit(row),
            },
          ]}
        />
      ),
    },
  ];

  const rows = templatesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Template Surat"
        description="Kelola template SK, kontrak, dan surat keterangan berversi. Setiap revisi membuat versi baru tanpa mengubah surat yang sudah diterbitkan (BL-04-04)."
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Buat Template Baru
            </Button>
          ) : undefined
        }
      />

      <FilterPanel>
        <SearchInput value={search} onChange={setSearch} placeholder="Cari kode atau nama template..." />
        <SearchableSelect
          ariaLabel="Filter jenis template"
          value={categoryFilter}
          onChange={setCategoryFilter}
          placeholder="Semua Jenis"
          searchPlaceholder="Cari jenis surat..."
          allowClear
          className="min-w-[190px]"
          options={[
            { value: 'SK', label: 'Surat Keputusan (SK)' },
            { value: 'CONTRACT', label: 'Kontrak Kerja' },
            { value: 'CERTIFICATE', label: 'Surat Keterangan' },
            { value: 'WARNING', label: 'Surat Peringatan' },
            { value: 'OTHER', label: 'Lainnya' },
          ]}
        />
      </FilterPanel>

      {templatesQuery.isLoading ? (
        <LoadingState variant="table" label="Memuat template surat..." />
      ) : templatesQuery.isError ? (
        <ErrorState
          title="Gagal memuat template surat"
          message={
            templatesQuery.error instanceof ApiError
              ? templatesQuery.error.message
              : 'Terjadi kesalahan saat mengambil daftar template.'
          }
          onRetry={() => void templatesQuery.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum ada template surat"
          description="Buat template surat pertama dengan placeholder seperti {{employee_name}} dan {{position_name}}."
        />
      ) : (
        <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Ubah Template (${editing.code} · v${editing.current_version})` : 'Buat Template Surat'}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? 'Mengubah isi template akan menerbitkan versi baru; surat lama tetap mengunci versi saat dibuat (BL-04-04).'
                : 'Gunakan format {{nama_variabel}} untuk menyisipkan data karyawan secara otomatis.'}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Kode Template" required htmlFor="tpl-code">
                <Input
                  id="tpl-code"
                  value={form.code}
                  disabled={Boolean(editing)}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="Contoh: SK-MUTASI"
                  required
                />
              </FormField>
              <FormField label="Jenis Surat" required htmlFor="tpl-cat">
                <SearchableSelect
                  id="tpl-cat"
                  ariaLabel="Jenis Surat"
                  value={form.category}
                  onChange={(val) =>
                    setForm((f) => ({ ...f, category: val as LetterTemplateCategory }))
                  }
                  placeholder="Pilih jenis surat..."
                  searchPlaceholder="Cari jenis surat..."
                  options={[
                    { value: 'SK', label: 'Surat Keputusan (SK)' },
                    { value: 'CONTRACT', label: 'Kontrak Kerja' },
                    { value: 'CERTIFICATE', label: 'Surat Keterangan' },
                    { value: 'WARNING', label: 'Surat Peringatan' },
                    { value: 'OTHER', label: 'Lainnya' },
                  ]}
                />
              </FormField>
            </div>
            <FormField label="Nama Template" required htmlFor="tpl-name">
              <Input
                id="tpl-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Contoh: Surat Keputusan Mutasi Cabang"
                required
              />
            </FormField>
            <FormField label="Isi Template" required htmlFor="tpl-body">
              <textarea
                id="tpl-body"
                rows={7}
                value={form.body_template}
                onChange={(e) => setForm((f) => ({ ...f, body_template: e.target.value }))}
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
              />
            </FormField>
            <FormField label="Catatan Revisi Versi" htmlFor="tpl-note">
              <Input
                id="tpl-note"
                value={form.change_note}
                onChange={(e) => setForm((f) => ({ ...f, change_note: e.target.value }))}
                placeholder="Contoh: Pembaruan redaksi klausul legal 2026"
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? 'Menyimpan...' : editing ? 'Terbitkan Versi Baru' : 'Simpan Template'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(historyTarget)} onOpenChange={(open) => !open && setHistoryTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Riwayat Versi — {historyTarget?.name}</DialogTitle>
            <DialogDescription>
              Setiap versi disimpan permanen untuk menjamin integritas surat yang diterbitkan (BL-04-04).
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {(historyTarget?.versions ?? []).map((v) => (
              <div key={v.version} className="rounded-md border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant={v.version === historyTarget?.current_version ? 'info' : 'neutral'}>
                    v{v.version}
                  </Badge>
                  <span className="text-muted-foreground">
                    {formatDateDMY(v.created_at)} · {v.created_by}
                  </span>
                </div>
                <p className="mt-1.5 font-medium text-foreground">{v.change_note}</p>
                <pre className="mt-2 whitespace-pre-wrap rounded bg-muted/40 p-2 font-mono text-[11px]">
                  {v.body_template}
                </pre>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryTarget(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
