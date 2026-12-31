import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePopoverPlacement } from './usePopoverPlacement';

export interface ColorPickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  presets?: string[];
}

const DEFAULT_PRESETS = [
  '#4f46e5', // Indigo
  '#2563eb', // Blue
  '#0284c7', // Sky
  '#0891b2', // Cyan
  '#059669', // Emerald
  '#16a34a', // Green
  '#ca8a04', // Yellow
  '#d97706', // Amber
  '#ea580c', // Orange
  '#dc2626', // Red
  '#db2777', // Pink
  '#9333ea', // Purple
  '#475569', // Slate
  '#0f172a', // Dark
];

function isValidHex(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex);
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

export function ColorPicker({
  id,
  value,
  onChange,
  disabled = false,
  className,
  presets = DEFAULT_PRESETS,
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const normalizedValue = isValidHex(value) ? value.toLowerCase() : '#4f46e5';
  const [hexInput, setHexInput] = useState(normalizedValue);
  const [copied, setCopied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const spectrumRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const placement = usePopoverPlacement(open, containerRef, popoverRef, 370);

  const hsv = useMemo(() => hexToHsv(normalizedValue), [normalizedValue]);
  const [hue, setHue] = useState(hsv.h);

  useEffect(() => {
    setHexInput(normalizedValue);
    if (hsv.s > 0.02) {
      setHue(hsv.h);
    }
  }, [normalizedValue, hsv.h, hsv.s]);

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

  const updateFromSpectrum = useCallback(
    (clientX: number, clientY: number) => {
      const rect = spectrumRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      onChange(hsvToHex(hue, s, v));
    },
    [hue, onChange]
  );

  const updateFromHue = useCallback(
    (clientX: number) => {
      const rect = hueRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const nextHue = Math.round(Math.max(0, Math.min(359, ((clientX - rect.left) / rect.width) * 359)));
      setHue(nextHue);
      onChange(hsvToHex(nextHue, hsv.s || 0.75, hsv.v || 0.85));
    },
    [hsv.s, hsv.v, onChange]
  );

  const startDrag = (
    e: React.PointerEvent,
    updater: (clientX: number, clientY: number) => void
  ) => {
    e.preventDefault();
    updater(e.clientX, e.clientY);

    const onMove = (moveEvent: PointerEvent) => {
      updater(moveEvent.clientX, moveEvent.clientY);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleHexTextChange = (raw: string) => {
    const clean = raw.replace(/[^0-9a-fA-F#]/g, '');
    const formatted = clean.startsWith('#') ? clean : `#${clean}`;
    setHexInput(formatted.slice(0, 7));
    if (isValidHex(formatted)) {
      onChange(formatted.toLowerCase());
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(normalizedValue.toUpperCase());
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard API may be unavailable in test/non-HTTPS contexts
    }
  };

  const hueBackground = `hsl(${hue}, 100%, 50%)`;

  return (
    <div ref={containerRef} className={cn('relative inline-block w-full', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={cn(
          'group flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 text-left text-sm shadow-xs transition-all',
          'hover:border-slate-300 hover:shadow-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20',
          'disabled:cursor-not-allowed disabled:opacity-60',
          open && 'border-indigo-400 ring-2 ring-indigo-500/20'
        )}
      >
        <span className="flex items-center gap-2.5">
          <span
            className="h-6 w-6 shrink-0 rounded-lg border border-black/10 shadow-inner transition-transform group-hover:scale-105"
            style={{ backgroundColor: normalizedValue }}
          />
          <span className="font-mono text-xs font-semibold uppercase tracking-wide text-slate-700">
            {normalizedValue}
          </span>
        </span>
        <span className="flex items-center gap-1 text-slate-400">
          <Palette className="h-3.5 w-3.5" />
          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-150', open && 'rotate-180')} />
        </span>
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Pilih warna"
          className={cn(
            'absolute left-0 z-50 w-72 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl',
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          )}
        >
          {/* Live Preview Banner */}
          <div
            className="flex items-center justify-between px-3.5 py-2.5 transition-colors"
            style={{ backgroundColor: normalizedValue }}
          >
            <div className={cn('flex items-center gap-2', isLightColor(normalizedValue) ? 'text-slate-900' : 'text-white')}>
              <Palette className="h-4 w-4 opacity-80" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider">
                {normalizedValue}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              title="Salin kode warna"
              className={cn(
                'flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium backdrop-blur-xs transition-colors',
                isLightColor(normalizedValue)
                  ? 'bg-black/10 text-slate-900 hover:bg-black/15'
                  : 'bg-white/20 text-white hover:bg-white/30'
              )}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>

          <div className="space-y-3 p-3.5">
            {/* Interactive 2D Spectrum */}
            <div
              ref={spectrumRef}
              onPointerDown={(e) => startDrag(e, updateFromSpectrum)}
              className="relative h-32 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-200/80 select-none touch-none"
              style={{
                backgroundColor: hueBackground,
                backgroundImage:
                  'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)',
              }}
            >
              <div
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/25"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                  backgroundColor: normalizedValue,
                }}
              />
            </div>

            {/* Rainbow Hue Slider */}
            <div
              ref={hueRef}
              onPointerDown={(e) => startDrag(e, (x) => updateFromHue(x))}
              className="relative h-3.5 w-full cursor-pointer rounded-full border border-slate-200/80 select-none touch-none"
              style={{
                background:
                  'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
            >
              <div
                className="pointer-events-none absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md ring-1 ring-black/25"
                style={{
                  left: `${(hue / 359) * 100}%`,
                  backgroundColor: hueBackground,
                }}
              />
            </div>

            {/* Preset Swatches */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Warna Cepat
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {presets.map((preset) => {
                  const selected = normalizedValue === preset.toLowerCase();
                  return (
                    <button
                      key={preset}
                      type="button"
                      title={preset.toUpperCase()}
                      aria-label={`Warna ${preset}`}
                      onClick={() => {
                        onChange(preset.toLowerCase());
                        setOpen(false);
                      }}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-lg border transition-all hover:scale-110',
                        selected
                          ? 'scale-105 border-slate-900 ring-2 ring-indigo-500/40'
                          : 'border-black/10'
                      )}
                      style={{ backgroundColor: preset }}
                    >
                      {selected && (
                        <Check
                          className={cn(
                            'h-3.5 w-3.5 drop-shadow-xs',
                            isLightColor(preset) ? 'text-slate-900' : 'text-white'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hex Input + Done */}
            <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  aria-label="Kode hex warna"
                  value={hexInput}
                  maxLength={7}
                  onChange={(e) => handleHexTextChange(e.target.value)}
                  placeholder="#4f46e5"
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs font-medium uppercase text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                Pilih
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
