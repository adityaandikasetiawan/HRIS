import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePopoverPlacement } from './usePopoverPlacement';

export interface YearPickerProps {
  id?: string;
  ariaLabel?: string;
  value: string; // YYYY or ''
  onChange: (next: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
}

function getDecadeStart(year: number): number {
  return Math.floor(year / 12) * 12;
}

export function YearPicker({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder = 'Pilih tahun',
  allowClear = true,
  disabled = false,
  className,
}: YearPickerProps) {
  const currentYear = new Date().getFullYear();
  const selectedYear = /^\d{4}$/.test(value) ? Number(value) : null;

  const [open, setOpen] = useState(false);
  const [startYear, setStartYear] = useState(() =>
    getDecadeStart(selectedYear ?? currentYear)
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const placement = usePopoverPlacement(open, containerRef, popoverRef, 260);

  useEffect(() => {
    if (open) {
      setStartYear(getDecadeStart(selectedYear ?? currentYear));
    }
  }, [open, selectedYear, currentYear]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const years = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => startYear + idx),
    [startYear]
  );

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-left text-sm transition-colors',
            'hover:border-slate-300 hover:bg-white focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20',
            'disabled:cursor-not-allowed disabled:opacity-50',
            allowClear && value ? 'pr-8' : 'pr-3',
            open && 'border-indigo-500 bg-white ring-2 ring-indigo-500/20'
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
          <span className={cn('truncate', value ? 'font-medium text-slate-900' : 'text-slate-400')}>
            {value || placeholder}
          </span>
        </button>

        {allowClear && value && !disabled && (
          <button
            type="button"
            aria-label="Hapus tahun"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Pilih tahun"
          className={cn(
            'absolute left-0 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl',
            placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          )}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              aria-label="Periode tahun sebelumnya"
              onClick={() => setStartYear((y) => y - 12)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-slate-700">
              {startYear} – {startYear + 11}
            </span>
            <button
              type="button"
              aria-label="Periode tahun berikutnya"
              onClick={() => setStartYear((y) => y + 12)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {years.map((year) => {
              const isSelected = selectedYear === year;
              const isCurrent = currentYear === year;
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => {
                    onChange(String(year));
                    setOpen(false);
                  }}
                  className={cn(
                    'rounded-lg py-1.5 text-center text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-indigo-600 font-semibold text-white'
                      : isCurrent
                        ? 'bg-indigo-50 font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100'
                        : 'text-slate-700 hover:bg-slate-100'
                  )}
                >
                  {year}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => {
                onChange(String(currentYear));
                setOpen(false);
              }}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Tahun ini
            </button>
            {allowClear ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Semua Tahun
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
