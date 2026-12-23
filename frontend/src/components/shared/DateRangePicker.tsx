import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, formatDateDMY } from '@/lib/utils';
import { usePopoverPlacement } from './usePopoverPlacement';

export interface DateRangeValue {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

interface DateRangePickerProps {
  id?: string;
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  minDate?: string;
  disabled?: boolean;
  className?: string;
  presetsMode?: 'forward' | 'history';
  placeholder?: string;
  allowClear?: boolean;
  showPresets?: boolean;
  showDayCount?: boolean;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
}

function formatDisplayDate(iso: string): string {
  if (!iso) return 'Select date';
  return formatDateDMY(iso);
}

function countInclusiveDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function DateRangePicker({
  id,
  value,
  onChange,
  minDate,
  disabled = false,
  className,
  presetsMode = 'forward',
  placeholder = 'Select date range',
  allowClear = false,
  showPresets = true,
  showDayCount = true,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base = value.startDate ? parseIsoDate(value.startDate) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const placement = usePopoverPlacement(open, containerRef, popoverRef, 340);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPickingEnd(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPickingEnd(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ iso: `pad-${i}`, day: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(new Date(year, month, d));
      cells.push({ iso, day: d, inMonth: true });
    }
    return cells;
  }, [viewMonth]);

  const handleDayClick = (iso: string) => {
    if (minDate && iso < minDate) return;

    if (!pickingEnd) {
      onChange({ startDate: iso, endDate: iso });
      setPickingEnd(true);
    } else {
      if (iso < value.startDate) {
        onChange({ startDate: iso, endDate: value.startDate });
      } else {
        onChange({ startDate: value.startDate, endDate: iso });
      }
      setPickingEnd(false);
      setOpen(false);
    }
  };

  const applyPreset = (days: number) => {
    const start = new Date();
    const end = new Date();
    end.setDate(start.getDate() + Math.max(0, days - 1));
    const startIso = toIsoDate(start);
    const endIso = toIsoDate(end);
    onChange({ startDate: startIso, endDate: endIso });
    setViewMonth(new Date(start.getFullYear(), start.getMonth(), 1));
    setPickingEnd(false);
    setOpen(false);
  };

  const applyHistoryPreset = (kind: 'this_week' | 'this_month' | 'this_year') => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    let start: Date;
    let end: Date;

    if (kind === 'this_week') {
      const diffToMon = (now.getDay() + 6) % 7;
      start = new Date(y, m, now.getDate() - diffToMon);
      end = new Date(y, m, start.getDate() + 6);
    } else if (kind === 'this_month') {
      start = new Date(y, m, 1);
      end = new Date(y, m + 1, 0);
    } else {
      start = new Date(y, 0, 1);
      end = new Date(y, 11, 31);
    }

    onChange({ startDate: toIsoDate(start), endDate: toIsoDate(end) });
    setViewMonth(new Date(start.getFullYear(), start.getMonth(), 1));
    setPickingEnd(false);
    setOpen(false);
  };

  const totalDays = countInclusiveDays(value.startDate, value.endDate);
  const hasRange = Boolean(value.startDate || value.endDate);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm text-slate-900 transition-colors hover:border-slate-300 hover:bg-white focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50',
          open && 'border-indigo-500 bg-white ring-2 ring-indigo-500/20'
        )}
      >
        <span className="flex items-center gap-2.5 truncate">
          <CalendarIcon className="h-4 w-4 shrink-0 text-slate-400" />
          <span className={cn('tabular-nums', hasRange ? 'font-medium text-slate-900' : 'text-slate-400')}>
            {hasRange
              ? `${formatDisplayDate(value.startDate)} → ${formatDisplayDate(value.endDate)}`
              : placeholder}
          </span>
        </span>
        {showDayCount && totalDays > 0 ? (
          <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
            {totalDays}d
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Choose date range"
          className={cn(
            'absolute left-0 z-50 w-[310px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-lg',
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          )}
        >
          {/* Quick Presets */}
          {showPresets ? (
            <div className="mb-3 flex flex-wrap gap-1.5 border-b border-slate-100 pb-2.5">
              {presetsMode === 'history'
                ? (
                    [
                      { label: 'This Week', kind: 'this_week' },
                      { label: 'This Month', kind: 'this_month' },
                      { label: 'This Year', kind: 'this_year' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyHistoryPreset(preset.kind)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      {preset.label}
                    </button>
                  ))
                : [
                    { label: 'Today', days: 1 },
                    { label: '3 Days', days: 3 },
                    { label: '5 Days', days: 5 },
                    { label: '1 Week', days: 7 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset.days)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      {preset.label}
                    </button>
                  ))}
            </div>
          ) : null}

          {/* Month Header */}
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() =>
                setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xs font-semibold text-slate-900">
              {viewMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() =>
                setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
              }
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="py-1">
                {wd}
              </span>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs tabular-nums">
            {calendarDays.map((cell) => {
              if (!cell.inMonth) {
                return <span key={cell.iso} className="h-8" />;
              }
              const isDisabled = Boolean(minDate && cell.iso < minDate);
              const isStart = cell.iso === value.startDate;
              const isEnd = cell.iso === value.endDate;
              const isInRange =
                Boolean(value.startDate && value.endDate) &&
                cell.iso > value.startDate &&
                cell.iso < value.endDate;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleDayClick(cell.iso)}
                  className={cn(
                    'flex h-8 w-full items-center justify-center font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35',
                    isStart || isEnd
                      ? 'rounded-lg bg-indigo-600 font-semibold text-white'
                      : isInRange
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'rounded-lg text-slate-700 hover:bg-slate-100'
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
            <span>
              {pickingEnd ? 'Click an end date to complete range' : 'Click a start date or preset'}
            </span>
            {allowClear && hasRange ? (
              <button
                type="button"
                onClick={() => {
                  onChange({ startDate: '', endDate: '' });
                  setPickingEnd(false);
                }}
                className="font-medium text-rose-600 hover:text-rose-700"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
