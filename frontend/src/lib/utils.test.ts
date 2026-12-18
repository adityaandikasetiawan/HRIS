import { describe, expect, it } from 'vitest';
import { formatDateDMY, formatDateTimeDMY } from './utils';

describe('formatDateDMY', () => {
  it('formats YYYY-MM-DD strings to DD/MM/YYYY without timezone shift', () => {
    expect(formatDateDMY('2026-12-22')).toBe('22/12/2026');
    expect(formatDateDMY('2026-01-05')).toBe('05/01/2026');
  });

  it('formats ISO datetime strings and Date instances to DD/MM/YYYY', () => {
    expect(formatDateDMY('2026-12-16T08:30:00Z')).toBe('16/12/2026');
    expect(formatDateDMY(new Date(2026, 11, 5))).toBe('05/12/2026');
  });

  it('returns fallback dash for nullish or empty values', () => {
    expect(formatDateDMY(null)).toBe('-');
    expect(formatDateDMY(undefined)).toBe('-');
    expect(formatDateDMY('')).toBe('-');
  });
});

describe('formatDateTimeDMY', () => {
  it('formats Date instances to DD/MM/YYYY HH:mm', () => {
    expect(formatDateTimeDMY(new Date(2026, 11, 16, 9, 5))).toBe('16/12/2026 09:05');
  });

  it('returns fallback dash for empty or invalid values', () => {
    expect(formatDateTimeDMY(null)).toBe('-');
    expect(formatDateTimeDMY('')).toBe('-');
  });
});
