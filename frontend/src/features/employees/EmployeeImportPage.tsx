import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, FileSpreadsheet } from 'lucide-react';
import { apiDownload, apiRequest, ApiError } from '@/lib/api-client';
import type { BulkImportEmployeesResult } from '@/types/api';
import { FileDropzone, PageHeader, Pagination, SearchInput } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function parseSpreadsheetFilePreview(buffer: ArrayBuffer): { headers: string[]; rows: string[][] } {
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { headers: [], rows: [] };
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return { headers: [], rows: [] };

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  const cleaned = rawRows
    .map((row) => row.map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (cleaned.length === 0) return { headers: [], rows: [] };
  return {
    headers: cleaned[0] ?? [],
    rows: cleaned.slice(1),
  };
}

const EXPECTED_IMPORT_HEADERS = [
  'employee_number',
  'nik',
  'full_name',
  'npwp',
  'gender',
  'place_of_birth',
  'date_of_birth',
  'marital_status',
  'nationality',
  'phone_number',
  'company_email',
  'personal_email',
  'join_date',
  'employment_type',
  'employment_status',
  'branch_code',
  'department_code',
  'division_code',
  'position_code',
  'job_level_code',
  'direct_manager_number',
  'contract_start_date',
  'contract_end_date',
  'probation_end_date',
  'street_address',
  'city',
  'province',
  'postal_code',
  'country',
  'emergency_contact_name',
  'emergency_relationship',
  'emergency_phone',
  'bpjs_kesehatan',
  'bpjs_ketenagakerjaan',
  'bank_name',
  'bank_account_number',
  'bank_account_holder',
];

function validateImportTemplateHeaders(headers: string[]): string | null {
  if (headers.length === 0) return null;
  const normalized = headers.map((h) => h.trim().toLowerCase());
  const isExact =
    normalized.length === EXPECTED_IMPORT_HEADERS.length &&
    EXPECTED_IMPORT_HEADERS.every((col, idx) => normalized[idx] === col);
  if (isExact) return null;

  const missing = EXPECTED_IMPORT_HEADERS.filter((h) => !normalized.includes(h));
  const extra = normalized.filter((h) => !EXPECTED_IMPORT_HEADERS.includes(h));
  if (missing.length > 0 || extra.length > 0) {
    const parts: string[] = ['File tidak sesuai template import.'];
    if (missing.length > 0) {
      parts.push(`Kolom kurang: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '...' : ''}.`);
    }
    if (extra.length > 0) {
      parts.push(`Kolom tidak dikenal: ${extra.slice(0, 5).join(', ')}.`);
    }
    return parts.join(' ');
  }
  return 'Urutan kolom file tidak sesuai dengan template import. Silakan download template terbaru.';
}

export function EmployeeImportPage() {
  const queryClient = useQueryClient();
  const { notifySuccess, notifyError } = useToast();

  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importFileBase64, setImportFileBase64] = useState('');
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] }>({
    headers: [],
    rows: [],
  });
  const [applyValidOnly, setApplyValidOnly] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportEmployeesResult | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const [previewPerPage, setPreviewPerPage] = useState(10);

  const resetImportState = () => {
    setImportFileName(null);
    setImportFileBase64('');
    setImportPreview({ headers: [], rows: [] });
    setImportResult(null);
    setApplyValidOnly(false);
    setPreviewSearch('');
    setPreviewPage(1);
  };

  const importMutation = useMutation({
    mutationFn: async () =>
      apiRequest<BulkImportEmployeesResult>('/employees/import', {
        method: 'POST',
        body: { file_base64: importFileBase64, apply_valid_only: applyValidOnly },
      }),
    onSuccess: async (res) => {
      setImportResult(res.data);
      if (res.data.applied_count > 0) {
        notifySuccess(
          'Import completed',
          `${res.data.applied_count} of ${res.data.total_rows} rows imported.`
        );
        await queryClient.invalidateQueries({ queryKey: ['employees'] });
        await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        if (res.data.error_count === 0) {
          resetImportState();
        }
      } else if (res.data.blocked_by_errors) {
        notifyError(
          'Import blocked by validation errors',
          `${res.data.error_count} error(s) found. Fix errors or enable "Apply valid rows only".`
        );
      }
    },
    onError: (err) => {
      notifyError('Import failed', err instanceof ApiError ? err.message : undefined);
    },
  });

  const templateError = validateImportTemplateHeaders(importPreview.headers);

  const indexedPreviewRows = useMemo(
    () => importPreview.rows.map((row, idx) => ({ rowNumber: idx + 1, cells: row })),
    [importPreview.rows]
  );

  const filteredPreviewRows = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    if (!q) return indexedPreviewRows;
    return indexedPreviewRows.filter((item) =>
      item.cells.some((cell) => cell.toLowerCase().includes(q))
    );
  }, [indexedPreviewRows, previewSearch]);

  const previewTotalPages = Math.max(1, Math.ceil(filteredPreviewRows.length / previewPerPage));
  const currentPreviewPage = Math.min(previewPage, previewTotalPages);
  const paginatedPreviewRows = filteredPreviewRows.slice(
    (currentPreviewPage - 1) * previewPerPage,
    currentPreviewPage * previewPerPage
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import Employees"
        description="Impor massal data karyawan menggunakan template Excel dengan validasi kolom dan pratinjau data."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void apiDownload('/employees/import/template', 'employees-import-template.xlsx')
              }
            >
              <Download className="h-4 w-4" />
              Download Template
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
              <CardTitle>Upload Excel File</CardTitle>
              <CardDescription>
                All rows are validated first. Import applies only when 0 errors occur unless &quot;Apply valid rows only&quot; is checked.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="min-w-0 space-y-4">
          <FileDropzone
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            fileName={importFileName}
            title="Drag & drop Excel file here, or click to browse"
            description="Accepted format: .xlsx or .xls"
            onFileSelect={async (file) => {
              if (!/\.(xlsx|xls)$/i.test(file.name)) {
                notifyError('Format file tidak didukung', 'Gunakan file Excel (.xlsx atau .xls).');
                return;
              }
              setImportFileName(file.name);
              setImportResult(null);
              try {
                const buf = await file.arrayBuffer();
                setImportFileBase64(arrayBufferToBase64(buf));
                setImportPreview(parseSpreadsheetFilePreview(buf));
                setPreviewSearch('');
                setPreviewPage(1);
              } catch (err) {
                setImportFileBase64('');
                setImportPreview({ headers: [], rows: [] });
                notifyError(
                  'Gagal membaca file Excel',
                  err instanceof Error ? err.message : undefined
                );
              }
            }}
            onClear={resetImportState}
          />

          {templateError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {templateError}
            </div>
          ) : null}

          {importPreview.headers.length > 0 ? (
            <div className="space-y-3">
              <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700">File Data Preview</span>
                    <span className="text-slate-500 tabular-nums">
                      ({filteredPreviewRows.length}
                      {previewSearch.trim() ? ` dari ${importPreview.rows.length}` : ''} baris)
                    </span>
                  </div>
                  <SearchInput
                    value={previewSearch}
                    onChange={(val) => {
                      setPreviewSearch(val);
                      setPreviewPage(1);
                    }}
                    placeholder="Cari data di pratinjau..."
                    className="w-full sm:w-64"
                  />
                </div>
                {importPreview.rows.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    Header detected, no data rows found in this file.
                  </p>
                ) : filteredPreviewRows.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-400">
                    Tidak ada baris yang cocok dengan pencarian &quot;{previewSearch}&quot;.
                  </p>
                ) : (
                  <div className="max-h-96 w-full overflow-auto">
                    <table className="w-max min-w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 shadow-[inset_0_-1px_0_0_#e2e8f0]">
                        <tr>
                          <th className="px-3 py-2 text-slate-400">#</th>
                          {importPreview.headers.map((header, idx) => (
                            <th key={`${header}-${idx}`} className="whitespace-nowrap px-3 py-2">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedPreviewRows.map((item) => (
                          <tr key={item.rowNumber} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-400 tabular-nums">
                              {item.rowNumber}
                            </td>
                            {importPreview.headers.map((_, cIdx) => (
                              <td key={cIdx} className="whitespace-nowrap px-3 py-2 text-slate-700">
                                {item.cells[cIdx] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <Pagination
                meta={{
                  page: currentPreviewPage,
                  per_page: previewPerPage,
                  total: filteredPreviewRows.length,
                  total_pages: previewTotalPages,
                }}
                onPageChange={setPreviewPage}
                perPage={previewPerPage}
                onPerPageChange={(next) => {
                  setPreviewPerPage(next);
                  setPreviewPage(1);
                }}
              />
            </div>
          ) : importFileBase64 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              Tidak ada baris data atau header yang terbaca dari file ini.
            </div>
          ) : null}

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={applyValidOnly}
              onChange={(e) => setApplyValidOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Terapkan baris valid saja (Apply valid rows only if errors exist)</span>
          </label>

          <div className="flex justify-end gap-2">
            {importFileName ? (
              <Button type="button" variant="outline" onClick={resetImportState}>
                Clear
              </Button>
            ) : null}
            <Button
              type="button"
              disabled={!importFileBase64 || importMutation.isPending || Boolean(templateError)}
              onClick={() => importMutation.mutate()}
            >
              {importMutation.isPending ? 'Validating & Importing...' : 'Run Import'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {importResult ? (
        <Card>
          <CardHeader>
            <CardTitle>Import Result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-4 font-semibold">
              <span>Total: {importResult.total_rows}</span>
              <span className="text-emerald-700">Valid: {importResult.valid_count}</span>
              <span className="text-rose-700">Errors: {importResult.error_count}</span>
              <span className="text-indigo-700">Applied: {importResult.applied_count}</span>
            </div>
            {importResult.errors.length > 0 ? (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50/40 p-3">
                {importResult.errors.map((err, idx) => (
                  <div key={idx} className="py-0.5 text-rose-700">
                    Row {err.row} ({err.employee_number}) · <strong>{err.field}</strong>: {err.message}
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default EmployeeImportPage;
