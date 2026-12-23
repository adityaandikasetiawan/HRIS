import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api-client';
import type {
  EmployeeImportApplyResult,
  EmployeeImportRowValidation,
  EmployeeImportValidationResult,
} from '@/types/api';
import { DataTable, EmptyState, PageHeader, type ColumnDef } from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

const CSV_TEMPLATE = [
  'employee_number,full_name,nik,company_email,branch_code,department_code,position_code,join_date,employment_type',
  'EMP-0201,Rina Kartika,3171010101950201,rina.kartika@hris.local,HQ-JKT,ENG,SWE,2026-12-23,PERMANENT',
  'EMP-0202,Bagus Santoso,3171010101960202,bagus.santoso@hris.local,BDG-01,ENG,SWE,2026-12-23,CONTRACT',
].join('\n');

export function parseImportCsv(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? '';
    });
    return row;
  });
}

export function EmployeeImportPage() {
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();

  const [csvText, setCsvText] = useState('');
  const [validation, setValidation] = useState<EmployeeImportValidationResult | null>(null);
  const [applyValidOnly, setApplyValidOnly] = useState(false);
  const [applyResult, setApplyResult] = useState<EmployeeImportApplyResult | null>(null);

  const validateMutation = useMutation({
    mutationFn: async (text: string) => {
      const rows = parseImportCsv(text);
      if (rows.length === 0) {
        throw new ApiError(422, 'EMPTY_CSV', 'CSV harus memiliki header dan minimal 1 baris data.');
      }
      return apiRequest<EmployeeImportValidationResult>('/employees/import/validate', {
        method: 'POST',
        body: { rows },
      });
    },
    onSuccess: (res) => {
      setValidation(res.data);
      setApplyValidOnly(false);
      setApplyResult(null);
      if (res.data.error_rows === 0) {
        notifySuccess('Validasi lulus', `Seluruh ${res.data.valid_rows} baris valid dan siap diterapkan.`);
      } else {
        notifyError(
          'Ditemukan kesalahan validasi',
          `${res.data.error_rows} dari ${res.data.total_rows} baris memiliki kesalahan (BL-01-04).`
        );
      }
    },
    onError: (err) => {
      notifyError('Validasi gagal', err instanceof ApiError ? err.message : undefined);
    },
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!validation) throw new Error('No validated rows');
      return apiRequest<EmployeeImportApplyResult>('/employees/import/apply', {
        method: 'POST',
        body: {
          rows: validation.rows,
          apply_valid_only: applyValidOnly,
        },
      });
    },
    onSuccess: (res) => {
      setApplyResult(res.data);
      notifySuccess(
        'Impor karyawan selesai',
        `${res.data.imported_count} karyawan berhasil dibuat (${res.data.skipped_count} dilewati).`
      );
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      notifyError('Impor gagal', err instanceof ApiError ? err.message : undefined);
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setValidation(null);
    setApplyResult(null);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employee-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const canApply = Boolean(
    validation &&
      validation.valid_rows > 0 &&
      (validation.error_rows === 0 || applyValidOnly)
  );

  const columns: ColumnDef<EmployeeImportRowValidation>[] = [
    {
      key: 'row_number',
      header: 'Baris',
      render: (r) => <span className="font-mono text-xs text-slate-500">#{r.row_number}</span>,
    },
    {
      key: 'employee_number',
      header: 'Employee #',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.employee_number || '-'}</span>,
    },
    {
      key: 'full_name',
      header: 'Nama Lengkap',
      render: (r) => <span className="text-xs font-medium text-slate-900">{r.full_name || '-'}</span>,
    },
    {
      key: 'nik',
      header: 'NIK',
      render: (r) => <span className="font-mono text-xs text-slate-600">{r.nik || '-'}</span>,
    },
    {
      key: 'unit',
      header: 'Cabang / Dept / Jabatan',
      render: (r) => (
        <span className="font-mono text-xs text-slate-600">
          {[r.branch_code, r.department_code, r.position_code].filter(Boolean).join(' / ') || '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Hasil Validasi',
      render: (r) =>
        r.is_valid ? (
          <Badge variant="success">Valid</Badge>
        ) : (
          <div className="space-y-1">
            <Badge variant="danger">Error ({r.errors.length})</Badge>
            <ul className="list-disc pl-4 text-[11px] text-rose-700">
              {r.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import Employees"
        description="Impor massal karyawan via CSV dengan validasi seluruh baris dan perlindungan NIK ganda (BL-01-01 & BL-01-04)."
        actions={
          <>
            <Button type="button" variant="outline" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4" />
              Download Template CSV
            </Button>
            <Button variant="outline" asChild>
              <Link to="/employees">
                <ArrowLeft className="h-4 w-4" />
                Back to Employees
              </Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>1. Unggah atau Tempel Data CSV</CardTitle>
              <CardDescription>
                Kolom wajib: employee_number, full_name, branch_code, department_code, position_code, join_date.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-4 w-4 text-indigo-600" />
              <span>Pilih File CSV</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setCsvText(CSV_TEMPLATE);
                setValidation(null);
                setApplyResult(null);
              }}
            >
              Isi Contoh CSV
            </Button>
          </div>

          <textarea
            aria-label="CSV Data"
            rows={6}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setValidation(null);
              setApplyResult(null);
            }}
            placeholder="Tempel isi CSV di sini atau pilih file CSV di atas..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />

          <div className="flex justify-end">
            <Button
              type="button"
              disabled={!csvText.trim() || validateMutation.isPending}
              onClick={() => validateMutation.mutate(csvText)}
            >
              {validateMutation.isPending ? 'Memvalidasi...' : 'Validasi Seluruh Baris'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {validation ? (
        <Card>
          <CardHeader>
            <CardTitle>2. Hasil Validasi Baris</CardTitle>
            <CardDescription>
              Penerapan hanya diizinkan bila 0 kesalahan, kecuali opsi "Terapkan baris valid" dipilih eksplisit (BL-01-04).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs text-slate-500">Total Baris</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {validation.total_rows}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                <p className="text-xs text-emerald-700">Baris Valid</p>
                <p className="mt-1 font-display text-2xl font-bold text-emerald-800 tabular-nums">
                  {validation.valid_rows}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
                <p className="text-xs text-rose-700">Baris Error</p>
                <p className="mt-1 font-display text-2xl font-bold text-rose-800 tabular-nums">
                  {validation.error_rows}
                </p>
              </div>
            </div>

            {validation.rows.length === 0 ? (
              <EmptyState title="Tidak ada baris yang divalidasi" />
            ) : (
              <DataTable
                columns={columns}
                data={validation.rows}
                rowKey={(r) => String(r.row_number)}
              />
            )}

            {validation.error_rows > 0 ? (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <p>
                    Ditemukan <strong>{validation.error_rows} baris error</strong>. Secara default
                    impor diblokir hingga seluruh kesalahan diperbaiki (BL-01-04).
                  </p>
                </div>
                {validation.valid_rows > 0 ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-amber-950">
                    <input
                      type="checkbox"
                      checked={applyValidOnly}
                      onChange={(e) => setApplyValidOnly(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 text-indigo-600"
                    />
                    <span>
                      Terapkan hanya {validation.valid_rows} baris yang valid dan lewati{' '}
                      {validation.error_rows} baris error
                    </span>
                  </label>
                ) : null}
              </div>
            ) : null}

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                disabled={!canApply || applyMutation.isPending}
                onClick={() => applyMutation.mutate()}
              >
                {applyMutation.isPending ? 'Menerapkan Impor...' : 'Terapkan Impor'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {applyResult ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">
                Impor selesai: {applyResult.imported_count} karyawan berhasil ditambahkan
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Dilewati: {applyResult.skipped_count} baris · Nomor dibuat:{' '}
                {applyResult.created_employee_numbers.join(', ') || '-'}
              </p>
            </div>
          </div>
          <Button size="sm" asChild>
            <Link to="/employees">Lihat Daftar Karyawan</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default EmployeeImportPage;
