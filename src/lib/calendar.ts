/**
 * Calendar maths on plain 'YYYY-MM-DD' strings.
 *
 * Deliberately never constructs a local-time Date from a date string: a shoot
 * on the 10th must not become the 9th because the browser sits west of UTC.
 * Everything below builds and reads dates in UTC and formats by hand.
 */

export type YearMonth = { year: number; month: number }; // month is 1-12

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isoFor(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

export function parseIso(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 0 = Monday … 6 = Sunday, matching a Monday-first grid. */
export function firstWeekdayIndex(year: number, month: number): number {
  const jsDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = Sunday
  return (jsDay + 6) % 7;
}

export function addMonths({ year, month }: YearMonth, delta: number): YearMonth {
  const zero = year * 12 + (month - 1) + delta;
  return { year: Math.floor(zero / 12), month: (zero % 12) + 1 };
}

export function addDaysIso(iso: string, days: number): string {
  const { year, month, day } = parseIso(iso);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function monthLabel({ year, month }: YearMonth): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Every ISO date in a month, in order. */
export function monthDays({ year, month }: YearMonth): string[] {
  const total = daysInMonth(year, month);
  return Array.from({ length: total }, (_, i) => isoFor(year, month, i + 1));
}

/** Inclusive list of dates between two ISO dates, capped for safety. */
export function datesBetween(from: string, to: string, cap = 400): string[] {
  const out: string[] = [];
  let cursor = from;
  while (cursor <= to && out.length < cap) {
    out.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return out;
}
