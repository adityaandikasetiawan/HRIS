import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Format a date string (`YYYY-MM-DD` or ISO timestamp) or `Date` to `DD/MM/YYYY`. */
export function formatDateDMY(value?: string | Date | null): string {
  if (!value) return '-';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '-';
    return `${pad2(value.getDate())}/${pad2(value.getMonth() + 1)}/${value.getFullYear()}`;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return '-';
  const datePartMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
  if (datePartMatch) {
    const [, yyyy, mm, dd] = datePartMatch;
    return `${dd}/${mm}/${yyyy}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return `${pad2(parsed.getDate())}/${pad2(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
}

/** Format an ISO timestamp or `Date` to `DD/MM/YYYY HH:mm`. */
export function formatDateTimeDMY(value?: string | Date | null): string {
  if (!value) return '-';
  const parsed = value instanceof Date ? value : new Date(String(value).trim());
  if (Number.isNaN(parsed.getTime())) {
    return typeof value === 'string' && value.trim() ? value.trim() : '-';
  }
  return `${pad2(parsed.getDate())}/${pad2(parsed.getMonth() + 1)}/${parsed.getFullYear()} ${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`;
}

/** Replace any embedded `YYYY-MM-DD` dates in free text with `DD/MM/YYYY`. */
export function formatEmbeddedDatesDMY(text: string): string {
  return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
}

/** Return the current local month in `YYYY-MM` format. */
export function currentMonthIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}
