/** Extract `YYYY-MM-DD` from a `Date` or date-like string. */
export function toDateStr(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

/** Convert a `Date` or timestamp string to an ISO-8601 string. */
export function toIso(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

/** Format an ISO `YYYY-MM-DD` date string to `DD/MM/YYYY`. */
export function formatDateDMY(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : isoDate;
}
