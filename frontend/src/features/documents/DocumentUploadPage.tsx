import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileCheck2, ShieldAlert, Upload } from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import {
  DatePicker,
  ErrorState,
  FileDropzone,
  FormField,
  LoadingState,
  PageHeader,
  SearchableSelect,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiRequest, ApiError } from '@/lib/api-client';
import type {
  DocumentCategoryItem,
  DocumentClassification,
  EmployeeListItem,
  ManagedDocumentItem,
} from '@/types/api';

const DESIGNATED_ROLE_OPTIONS = ['Super Admin', 'HR Director', 'HR Manager', 'Legal Counsel'];

async function readFileMagicHex(file: File): Promise<string> {
  if (typeof file.slice !== 'function') return '';
  const headerSlice = file.slice(0, 8);
  if (typeof headerSlice.arrayBuffer !== 'function') return '';
  const buffer = await headerSlice.arrayBuffer();
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
}

export default function DocumentUploadPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const canUpload = hasPermission('employee_document.create');

  const [employeeId, setEmployeeId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [classification, setClassification] = useState<DocumentClassification | ''>('');
  const [allowedRoles, setAllowedRoles] = useState<string[]>(['Super Admin', 'HR Director']);
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [magicHex, setMagicHex] = useState('');
  const [rejectionBanner, setRejectionBanner] = useState<string | null>(null);

  const employeesQuery = useQuery({
    queryKey: ['employees', 'for-document-upload'],
    queryFn: async () => (await apiRequest<EmployeeListItem[]>('/employees?limit=100')).data,
  });

  const categoriesQuery = useQuery({
    queryKey: ['documents', 'categories'],
    queryFn: async () => (await apiRequest<DocumentCategoryItem[]>('/documents/categories')).data,
  });

  const selectedCategory = (categoriesQuery.data ?? []).find((c) => c.id === categoryId);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Silakan pilih berkas untuk diunggah.');
      }
      return (
        await apiRequest<ManagedDocumentItem>('/documents', {
          method: 'POST',
          body: {
            employee_id: employeeId,
            category_id: categoryId,
            title: title.trim(),
            file_name: selectedFile.name,
            mime_type: selectedFile.type || 'application/octet-stream',
            file_size_bytes: selectedFile.size || 1024,
            content_signature_hex: magicHex || undefined,
            classification: classification || undefined,
            allowed_roles: classification === 'RAHASIA' ? allowedRoles : [],
            issue_date: issueDate || null,
            expiry_date: expiryDate || null,
          },
        })
      ).data;
    },
    onSuccess: (created) => {
      setRejectionBanner(null);
      notifySuccess(
        'Dokumen terverifikasi dan berhasil diunggah',
        `${created.title} (${created.verified_mime_type}) lolos pemindaian keamanan.`
      );
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      navigate('/documents');
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'Berkas ditolak saat verifikasi keamanan.';
      setRejectionBanner(msg);
      notifyError('Unggah dokumen ditolak', msg);
    },
  });

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    const found = (categoriesQuery.data ?? []).find((c) => c.id === nextCategoryId);
    if (found) {
      setClassification(found.default_classification);
    }
  };

  const handleFileSelect = async (file: File | null) => {
    setSelectedFile(file);
    setRejectionBanner(null);
    if (file) {
      const hex = await readFileMagicHex(file);
      setMagicHex(hex);
    } else {
      setMagicHex('');
    }
  };

  const toggleRole = (roleName: string) => {
    setAllowedRoles((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : [...prev, roleName]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRejectionBanner(null);
    if (!employeeId || !categoryId || !title.trim() || !selectedFile) {
      setRejectionBanner('Karyawan, kategori, judul dokumen, dan berkas wajib diisi.');
      return;
    }
    uploadMutation.mutate();
  };

  if (!canUpload) {
    return (
      <ErrorState
        title="Akses Unggah Ditolak"
        message="Peran Anda tidak memiliki izin employee_document.create untuk mengunggah dokumen karyawan."
      />
    );
  }

  if (employeesQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Memuat data karyawan dan kategori dokumen..." />;
  }

  if (employeesQuery.isError || categoriesQuery.isError) {
    return (
      <ErrorState
        title="Gagal memuat referensi unggah dokumen"
        message="Pastikan daftar karyawan dan kategori dokumen dapat diakses."
        onRetry={() => {
          void employeesQuery.refetch();
          void categoriesQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unggah Dokumen Karyawan"
        description="Setiap berkas dipindai dan diverifikasi isi kontennya (magic bytes / MIME) sebelum disimpan ke repositori (BL-04-01)."
        actions={
          <Button variant="outline" asChild>
            <Link to="/documents">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali ke Repositori
            </Link>
          </Button>
        }
      />

      {rejectionBanner ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Berkas Ditolak Sistem Keamanan</p>
            <p className="mt-0.5">{rejectionBanner}</p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Metadata & Berkas Dokumen</CardTitle>
          <CardDescription>
            Pilih karyawan, kategori, klasifikasi akses (BL-04-02), dan berkas PDF/JPG/PNG/DOCX yang valid.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Karyawan" required htmlFor="doc-employee">
                <SearchableSelect
                  id="doc-employee"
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

              <FormField label="Kategori Dokumen" required htmlFor="doc-category">
                <SearchableSelect
                  id="doc-category"
                  ariaLabel="Kategori Dokumen"
                  value={categoryId}
                  onChange={handleCategoryChange}
                  placeholder="Pilih kategori..."
                  searchPlaceholder="Cari kategori..."
                  options={(categoriesQuery.data ?? []).map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                    description: `Retensi ${cat.retention_years} thn`,
                  }))}
                />
              </FormField>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Judul Dokumen" required htmlFor="doc-title">
                <Input
                  id="doc-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Sertifikat K3 Umum 2026"
                  required
                />
              </FormField>

              <FormField label="Klasifikasi Akses (BL-04-02)" required htmlFor="doc-classification">
                <SearchableSelect
                  id="doc-classification"
                  ariaLabel="Klasifikasi Akses (BL-04-02)"
                  value={classification}
                  onChange={(val) => setClassification(val as DocumentClassification)}
                  placeholder="Pilih klasifikasi..."
                  searchPlaceholder="Cari klasifikasi..."
                  options={[
                    { value: 'UMUM', label: 'Umum — HR & Pemilik Dokumen' },
                    { value: 'TERBATAS', label: 'Terbatas — HRM & HRD (Tercatat Audit Log)' },
                    { value: 'RAHASIA', label: 'Rahasia — HRD & Peran Ditunjuk (Tercatat Audit Log)' },
                  ]}
                />
              </FormField>
            </div>

            {classification === 'RAHASIA' ? (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4">
                <p className="text-sm font-medium text-foreground">
                  Peran yang Diizinkan Membaca Dokumen Rahasia (BL-04-02)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Selain HRD/Super Admin, hanya peran yang dicentang berikut yang dapat membuka atau mengunduh dokumen.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {DESIGNATED_ROLE_OPTIONS.map((role) => (
                    <label key={role} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={allowedRoles.includes(role)}
                        onChange={() => toggleRole(role)}
                        className="h-4 w-4 rounded border-input"
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Tanggal Terbit" htmlFor="doc-issue-date">
                <DatePicker
                  id="doc-issue-date"
                  value={issueDate}
                  onChange={setIssueDate}
                  placeholder="Pilih tanggal terbit"
                />
              </FormField>

              <FormField
                label="Tanggal Kedaluwarsa"
                required={Boolean(selectedCategory?.requires_expiry)}
                htmlFor="doc-expiry-date"
              >
                <DatePicker
                  id="doc-expiry-date"
                  value={expiryDate}
                  onChange={setExpiryDate}
                  placeholder="Pilih tanggal kedaluwarsa"
                  allowClear
                />
              </FormField>
            </div>

            <FormField label="Berkas Dokumen (PDF, JPG, PNG, DOCX)" required htmlFor="doc-file">
              <FileDropzone
                id="doc-file"
                accept=".pdf,.jpg,.jpeg,.png,.docx"
                fileName={selectedFile?.name ?? null}
                onFileSelect={(file) => void handleFileSelect(file)}
                onClear={() => void handleFileSelect(null)}
                title="Seret & lepas berkas di sini, atau klik untuk memilih"
                description="Mendukung berkas PDF, JPG, PNG, dan DOCX"
              />
              {selectedFile ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <FileCheck2 className="h-4 w-4 text-emerald-600" />
                  <span>{selectedFile.name}</span>
                  <Badge variant="neutral">{selectedFile.type || 'unknown MIME'}</Badge>
                  {magicHex ? <span className="font-mono">Signature: {magicHex.slice(0, 8)}</span> : null}
                </div>
              ) : null}
            </FormField>

            <div className="flex items-center justify-end gap-3 border-t pt-4">
              <Button type="button" variant="outline" asChild>
                <Link to="/documents">Batal</Link>
              </Button>
              <Button type="submit" disabled={uploadMutation.isPending}>
                <Upload className="mr-2 h-4 w-4" />
                {uploadMutation.isPending ? 'Memindai & Mengunggah...' : 'Pindai & Unggah Dokumen'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
