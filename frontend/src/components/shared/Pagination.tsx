import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from './SearchableSelect';
import type { PaginationMeta } from '@/types/api';

const DEFAULT_PER_PAGE_OPTIONS = [10, 20, 50, 100];

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  perPage?: number;
  onPerPageChange?: (perPage: number) => void;
  perPageOptions?: number[];
}

export function Pagination({
  meta,
  onPageChange,
  perPage,
  onPerPageChange,
  perPageOptions = DEFAULT_PER_PAGE_OPTIONS,
}: PaginationProps) {
  if (meta.total === 0) return null;

  const start = (meta.page - 1) * meta.per_page + 1;
  const end = Math.min(meta.page * meta.per_page, meta.total);
  const currentPerPage = perPage ?? meta.per_page;

  return (
    <div className="flex flex-col items-center justify-between gap-3 px-1 py-1 text-xs text-slate-500 tabular-nums sm:flex-row">
      <div className="flex flex-wrap items-center gap-3">
        <p>
          Showing <span className="font-semibold text-slate-800">{start}</span>–
          <span className="font-semibold text-slate-800">{end}</span> of{' '}
          <span className="font-semibold text-slate-800">{meta.total}</span> records
        </p>
        {onPerPageChange ? (
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Rows per page</span>
            <SearchableSelect
              ariaLabel="Rows per page"
              value={String(currentPerPage)}
              onChange={(val) => {
                const next = Number(val);
                if (!Number.isNaN(next) && next > 0) {
                  onPerPageChange(next);
                }
              }}
              searchPlaceholder="Search..."
              menuPlacement="top"
              menuClassName="min-w-[110px]"
              className="w-[82px]"
              options={perPageOptions.map((n) => ({
                value: String(n),
                label: String(n),
              }))}
            />
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80">
          Page {meta.page} / {Math.max(meta.total_pages, 1)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.total_pages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
