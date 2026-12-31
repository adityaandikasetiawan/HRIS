import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePopoverPlacement } from './usePopoverPlacement';

export interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
  minuteStep?: number;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

function parseTime(value: string): { hour: string; minute: string } | null {
  const match = /^(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { hour: String(h).padStart(2, '0'), minute: String(m).padStart(2, '0') };
}

export function TimePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih jam',
  disabled = false,
  className,
  allowClear = false,
  minuteStep = 1,
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const placement = usePopoverPlacement(open, containerRef, popoverRef, 280);

  const parsed = useMemo(() => parseTime(value), [value]);

  const minutes = useMemo(() => {
    const step = Math.max(1, Math.min(30, minuteStep));
    const list: string[] = [];
    for (let m = 0; m < 60; m += step) {
      list.push(String(m).padStart(2, '0'));
    }
    if (parsed && !list.includes(parsed.minute)) {
      list.push(parsed.minute);
      list.sort((a, b) => Number(a) - Number(b));
    }
    return list;
  }, [minuteStep, parsed]);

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

  const handleSelectHour = (hour: string) => {
    const nextMinute = parsed?.minute ?? '00';
    onChange(`${hour}:${nextMinute}`);
  };

  const handleSelectMinute = (minute: string) => {
    const nextHour = parsed?.hour ?? '08';
    onChange(`${nextHour}:${minute}`);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-left text-sm transition-colors',
          'hover:border-slate-300 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20',
          'disabled:cursor-not-allowed disabled:opacity-60',
          open && 'border-indigo-400 bg-white ring-2 ring-indigo-500/20'
        )}
      >
        <span className="flex items-center gap-2 truncate">
          <Clock className="h-4 w-4 shrink-0 text-slate-400" />
          <span className={cn('truncate font-mono', parsed ? 'text-slate-900' : 'font-sans text-slate-400')}>
            {parsed ? `${parsed.hour}:${parsed.minute}` : placeholder}
          </span>
        </span>
        {allowClear && parsed && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Hapus jam"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onChange('');
              }
            }}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Pilih waktu"
          className={cn(
            'absolute left-0 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl',
            placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          )}
        >
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-semibold text-slate-700">Pilih Waktu</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
              {parsed ? `${parsed.hour}:${parsed.minute}` : '--:--'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Jam
              </p>
              <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1">
                {HOURS.map((hour) => {
                  const selected = parsed?.hour === hour;
                  return (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => handleSelectHour(hour)}
                      className={cn(
                        'w-full rounded-lg px-2 py-1 text-center font-mono text-xs transition-colors',
                        selected
                          ? 'bg-indigo-600 font-semibold text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      )}
                    >
                      {hour}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-center text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Menit
              </p>
              <div className="max-h-44 space-y-0.5 overflow-y-auto pr-1">
                {minutes.map((minute) => {
                  const selected = parsed?.minute === minute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => handleSelectMinute(minute)}
                      className={cn(
                        'w-full rounded-lg px-2 py-1 text-center font-mono text-xs transition-colors',
                        selected
                          ? 'bg-indigo-600 font-semibold text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      )}
                    >
                      {minute}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
            <div className="flex gap-1">
              {['08:00', '09:00', '17:00'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onChange(preset);
                    setOpen(false);
                  }}
                  className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {preset}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
