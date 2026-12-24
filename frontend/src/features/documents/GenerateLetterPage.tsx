import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FilePlus2, Lock } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  ActionMenu,
  DataTable,
  DatePicker,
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
import { apiRequest, ApiError } from '@/lib/api-client';
import { formatDateDMY } from '@/lib/utils';
import type {
  DocumentClassification,
  EmployeeListItem,
  GeneratedLetterItem,
  LetterTemplateItem,
} from '@/types/api';

const AUTO_PLACEHOLDERS = new Set([
  'employee_name',
  'employee_number',
  'department_name',
  'position_name',
  'effective_date',
  'issued_date',
]);

export default function GenerateLetterPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canGenerate = hasPermission('employee_document.create');

  const [templateId, setTemplateId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [title, setTitle] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [classification, setClassification] = useState<DocumentClassification | ''>('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [snapshotTarget, setSnapshotTarget] = useState<GeneratedLetterItem | null>(null);

  const templatesQuery = useQuery({
    queryKey: ['documents', 'templates'],
    queryFn: async () => (await apiRequest<LetterTemplateItem[]>('/documents/templates')).data,
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'for-letter-gen'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?limit=100')).data,
  });

  const lettersQuery = useQuery({
    queryKey: ['documents', 'letters'],
    queryFn: async () => (await apiRequest<GeneratedLetterItem[]>('/documents/letters')).data,
  });

  const selectedTemplate = (templatesQuery.data ?? []).find((t) => t.id === templateId);
  const selectedEmployee = (employeesQuery.data ?? []).find((e) => e.id === employeeId);

  const customPlaceholders = useMemo(
    () => (selectedTemplate?.placeholders ?? []).filter((p) => !AUTO_PLACEHOLDERS.has(p)),
    [selectedTemplate]
  );

  const livePreview = useMemo(() => {
    if (!selectedTemplate) return '';
    const today = new Date().toISOString().slice(0, 10);
    const vars: Record<string, string> = {
      employee_name: selectedEmployee?.full_name ?? '[Nama Karyawan]',
      employee_number: selectedEmployee?.employee_number ?? '[NIK]',
      department_name: selectedEmployee?.department_name ?? '[Departemen]',
      position_name: selectedEmployee?.position_name ?? '[Jabatan]',
      effective_date: formatDateDMY(effectiveDate || today),
      issued_date: formatDateDMY(today),
      ...customValues,
    };
    return selectedTemplate.body_template.replace(
      /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
      (_, key: string) => vars[key] || `[${key}]`
    );
  }, [selectedTemplate, selectedEmployee, effectiveDate, customValues]);

  const generateMutation = useMutation({
    mutationFn: async () =>
      (
        await apiRequest<GeneratedLetterItem>('/documents/letters', {
          method: 'POST',
          body: {
            template_id: templateId,
            employee_id: employeeId,
            title: title.trim() || undefined,
            effective_date: effectiveDate || null,
            classification: classification || undefined,
            custom_values: customValues,
          },
        })
      ).data,
    onSuccess: (created) => {
      notifySuccess(
        'Surat berhasil diterbitkan',
        `${created.letter_number} terkunci pada template v${created.template_version} (BL-04-04).`
      );
      setTitle('');
      setCustomValues({});
      void queryClient.invalidateQueries({ queryKey: ['documents', 'letters'] });
    },
    onError: (err) => {
      notifyError(
        'Gagal menerbitkan surat',
        err instanceof ApiError ? err.message : 'Periksa pilihan template dan karyawan.'
      );
    },
  });

  const columns: ColumnDef<GeneratedLetterItem>[] = [
    {
      key: 'number',
      header: 'Nomor & Judul Surat',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-foreground">{row.letter_number}</p>
          <p className="text-sm text-foreground">{row.title}</p>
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
            {row.employee_number} · {row.position_name}
          </p>
        </div>
      ),
    },
    {
      key: 'template',
      header: 'Template & Versi Terkunci',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="text-sm text-foreground">{row.template_name}</p>
          <Badge variant="info">
            <Lock className="mr-1 h-3 w-3" />
            v{row.template_version} (Immutable)
          </Badge>
        </div>
      ),
    },
    {
      key: 'issued',
      header: 'Tanggal Terbit',
      render: (row) => (
        <div className="text-xs">
          <p className="text-foreground">{formatDateDMY(row.issued_date)}</p>
          <p className="text-muted-foreground">Oleh {row.created_by}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Aksi ${row.letter_number}`}
          items={[
            {
              label: 'Lihat Snapshot',
              icon: <Eye className="h-3.5 w-3.5" />,
              onClick: () => setSnapshotTarget(row),
            },
          ]}
        />
      ),
    },
  ];

  const rows = lettersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat Surat dari Template"
        description="Terbitkan surat resmi karyawan dari template aktif. Setiap surat mengunci versi template dan snapshot data saat diterbitkan (BL-04-04)."
      />

      {canGenerate ? (
        <Card>
          <CardHeader>
            <CardTitle>Formulir Penerbitan Surat</CardTitle>
            <CardDescription>
              Perubahan template di masa mendatang tidak akan mengubah isi surat yang sudah diterbitkan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                generateMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="Template Surat" required htmlFor="gen-template">
                  <SearchableSelect
                    id="gen-template"
                    ariaLabel="Template Surat"
                    value={templateId}
                    onChange={(val) => {
                      setTemplateId(val);
                      setCustomValues({});
                    }}
                    placeholder="Pilih template..."
                    searchPlaceholder="Cari template..."
                    options={(templatesQuery.data ?? []).map((tpl) => ({
                      value: tpl.id,
                      label: tpl.name,
                      description: `${tpl.code} · v${tpl.current_version}`,
                    }))}
                  />
                </FormField>

                <FormField label="Karyawan" required htmlFor="gen-employee">
                  <SearchableSelect
                    id="gen-employee"
                    ariaLabel="Karyawan"
                    value={employeeId}
                    onChange={setEmployeeId}
                    placeholder="Pilih karyawan..."
                    searchPlaceholder="Cari nama atau NIK..."
                    options={(employeesQuery.data ?? []).map((emp) => ({
                      value: emp.id,
                      label: emp.full_name,
                      description: emp.employee_number,
                    }))}
                  />
                </FormField>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <FormField label="Judul Surat (Opsional)" htmlFor="gen-title">
                  <Input
                    id="gen-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Otomatis dari template & nama"
                  />
                </FormField>
                <FormField label="Tanggal Efektif" htmlFor="gen-effective">
                  <DatePicker
                    id="gen-effective"
                    value={effectiveDate}
                    onChange={setEffectiveDate}
                    placeholder="Pilih tanggal efektif"
                    allowClear
                  />
                </FormField>
                <FormField label="Klasifikasi Akses" htmlFor="gen-class">
                  <SearchableSelect
                    id="gen-class"
                    ariaLabel="Klasifikasi Akses"
                    value={classification}
                    onChange={(val) => setClassification(val as DocumentClassification)}
                    placeholder="Pilih klasifikasi..."
                    searchPlaceholder="Cari klasifikasi..."
                    options={[
                      { value: 'UMUM', label: 'Umum' },
                      { value: 'TERBATAS', label: 'Terbatas' },
                      { value: 'RAHASIA', label: 'Rahasia' },
                    ]}
                  />
                </FormField>
              </div>

              {customPlaceholders.length > 0 ? (
                <div className="grid gap-4 rounded-md border bg-muted/20 p-4 sm:grid-cols-2">
                  {customPlaceholders.map((key) => (
                    <FormField key={key} label={`Variabel: ${key}`} htmlFor={`var-${key}`}>
                      <Input
                        id={`var-${key}`}
                        value={customValues[key] ?? ''}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder={`Isi nilai {{${key}}}`}
                      />
                    </FormField>
                  ))}
                </div>
              ) : null}

              {selectedTemplate ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Pratinjau Isi Surat (Template v{selectedTemplate.current_version})
                  </p>
                  <pre className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 font-mono text-xs text-foreground">
                    {livePreview}
                  </pre>
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button type="submit" disabled={generateMutation.isPending}>
                  <FilePlus2 className="mr-2 h-4 w-4" />
                  {generateMutation.isPending ? 'Menerbitkan...' : 'Terbitkan Surat'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Riwayat Surat Terbit (Immutable Snapshot)</h2>
        {lettersQuery.isLoading ? (
          <LoadingState variant="table" label="Memuat riwayat surat terbit..." />
        ) : lettersQuery.isError ? (
          <ErrorState
            title="Gagal memuat riwayat surat"
            message={
              lettersQuery.error instanceof ApiError
                ? lettersQuery.error.message
                : 'Terjadi kesalahan saat memuat daftar surat.'
            }
            onRetry={() => void lettersQuery.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Belum ada surat diterbitkan"
            description="Pilih template dan karyawan di atas untuk menerbitkan surat resmi pertama."
          />
        ) : (
          <DataTable columns={columns} data={rows} rowKey={(row) => row.id} />
        )}
      </div>

      <Dialog open={Boolean(snapshotTarget)} onOpenChange={(open) => !open && setSnapshotTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{snapshotTarget?.letter_number}</DialogTitle>
            <DialogDescription>
              Terkunci pada template {snapshotTarget?.template_code} versi v{snapshotTarget?.template_version} (BL-04-04)
            </DialogDescription>
          </DialogHeader>
          {snapshotTarget ? (
            <div className="space-y-4 text-xs">
              <div>
                <p className="mb-1 font-medium text-muted-foreground">Isi Surat Terbit</p>
                <pre className="whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs text-foreground">
                  {snapshotTarget.rendered_content}
                </pre>
              </div>
              <div>
                <p className="mb-1 font-medium text-muted-foreground">Snapshot Data Saat Pembuatan</p>
                <div className="grid gap-1.5 rounded-md border p-3 sm:grid-cols-2">
                  {Object.entries(snapshotTarget.data_snapshot).map(([k, v]) => (
                    <div key={k}>
                      <span className="font-mono text-muted-foreground">{k}:</span>{' '}
                      <span className="font-medium text-foreground">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSnapshotTarget(null)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
