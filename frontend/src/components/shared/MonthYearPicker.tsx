import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MonthYearPickerProps {
  id?: string;
  ariaLabel?: string;
  value: string; // YYYY-MM or ''
  onChange: (next: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  className?: string;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getCurrentMonthValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function parseMonthYear(value: string): { year: number; monthIndex: number } | null {
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return null;
  return { year, monthIndex };
}

function formatMonthYearLabel(value: string, placeholder: string): string {
  if (!value) return placeholder;
  const parsed = parseMonthYear(value);
  if (!parsed) return value;
  return `${FULL_MONTHS[parsed.monthIndex]} ${parsed.year}`;
}

export function MonthYearPicker({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder = 'All Months',
  allowClear = true,
  disabled = false,
  className,
}: MonthYearPickerProps) {
  const [open, setOpen] = useState(false);
  const initialParsed = parseMonthYear(value);
  const [displayYear, setDisplayYear] = useState<number>(
    () => initialParsed?.year ?? new Date().getFullYear()
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parsed = parseMonthYear(value);
    if (parsed) {
      setDisplayYear(parsed.year);
    }
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const selected = useMemo(() => parseMonthYear(value), [value]);
  const currentMonth = useMemo(() => getCurrentMonthValue(), []);
  const displayLabel = formatMonthYearLabel(value, placeholder);

  const handleSelectMonth = (monthIndex: number) => {
    const next = `${displayYear}-${String(monthIndex + 1).padStart(2, '0')}`;
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-left text-sm transition-colors hover:border-slate-300 hover:bg-white focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50',
            open && 'border-indigo-500 bg-white ring-2 ring-indigo-500/20',
            allowClear && value ? 'pr-8' : 'pr-3'
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
          <span
            className={cn(
              'truncate tabular-nums',
              value ? 'font-medium text-slate-900' : 'text-slate-400'
            )}
          >
            {displayLabel}
          </span>
        </button>

        {allowClear && value && !disabled ? (
          <button
            type="button"
            aria-label="Clear month filter"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-2 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="absolute left-0 z-40 mt-1.5 w-[264px] rounded-2xl border border-slate-200 bg-white p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setDisplayYear((y) => y - 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-semibold text-slate-900 tabular-nums">
              {displayYear}
            </span>
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setDisplayYear((y) => y + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHORT_MONTHS.map((label, idx) => {
              const isSelected =
                selected?.year === displayYear && selected?.monthIndex === idx;
              const monthVal = `${displayYear}-${String(idx + 1).padStart(2, '0')}`;
              const isCurrent = monthVal === currentMonth;

              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleSelectMonth(idx)}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-lg text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-blue-600 font-semibold text-white'
                      : isCurrent
                        ? 'border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/70'
                        : 'text-slate-700 hover:bg-slate-100'
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                onChange(currentMonth);
                setOpen(false);
              }}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Current Month
            </button>
            {allowClear && value ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="font-medium text-slate-500 hover:text-slate-800"
              >
                All Months
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
