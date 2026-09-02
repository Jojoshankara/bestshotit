import type { BookingStatus } from '@/lib/database.types';

/**
 * Pure settlement rules — no database, no network, so the arithmetic that
 * decides whether someone has paid is directly testable.
 */

/**
 * A booking is `paid` only when the full total has cleared. Anything above
 * zero but short of it is `partially_paid`; a deposit is exactly that case.
 *
 * Deliberately compares against the total, not the deposit: a customer who
 * pays a 50% deposit has not paid for the shoot, and the admin list must not
 * imply otherwise.
 */
export function decideBookingStatus(totalMinor: number, paidMinor: number): BookingStatus {
  if (paidMinor <= 0) return 'pending';
  if (paidMinor >= totalMinor) return 'paid';
  return 'partially_paid';
}

/** A booking in one of these states holds its date against all comers. */
export function holdsDate(status: BookingStatus): boolean {
  return (
    status === 'confirmed' ||
    status === 'paid' ||
    status === 'partially_paid' ||
    status === 'completed'
  );
}

/**
 * Guards against a webhook claiming a different amount than we asked for.
 * Paystack bills in the currency's minor unit, the same as our storage, so
 * these compare directly.
 */
export function amountMatches(expectedMinor: number, reportedMinor: number): boolean {
  return Number.isInteger(reportedMinor) && reportedMinor === expectedMinor;
}

/** Sum of only the payments that actually cleared. */
export function sumCleared(payments: { status: string; amount_minor: number }[]): number {
  return payments
    .filter((p) => p.status === 'success')
    .reduce((sum, p) => sum + p.amount_minor, 0);
}
