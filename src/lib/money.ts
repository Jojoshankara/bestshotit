/**
 * Money is stored as an integer in the currency's minor unit (pesewas for
 * GHS). Nothing here ever produces a float total — parsing rounds once, at
 * the edge, and every sum afterwards is integer arithmetic.
 */

export const DEFAULT_CURRENCY = 'GHS';

/** 150000 -> "GHS 1,500.00" */
export function formatMoney(minor: number, currency = DEFAULT_CURRENCY): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    }).format(major);
  } catch {
    // Unknown or malformed currency code — fall back to a plain number.
    return `${currency} ${major.toFixed(2)}`;
  }
}

/** 150000 -> "1500.00", for prefilling a form input. */
export function toMajorInput(minor: number): string {
  return (minor / 100).toFixed(2);
}

/**
 * "1,500.50" -> 150050. Returns null for anything that is not a
 * non-negative amount, so callers can surface a field error.
 */
export function parseMoneyToMinor(input: string): number | null {
  const cleaned = input.replace(/[\s,]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  // Round once here; every downstream sum stays in integers.
  return Math.round(Number(cleaned) * 100);
}

/** Percentage of an amount, rounded to the nearest minor unit. */
export function percentOf(minor: number, percent: number): number {
  return Math.round((minor * percent) / 100);
}
