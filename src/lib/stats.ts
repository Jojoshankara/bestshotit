import type { Booking, BookingService } from '@/lib/database.types';

/**
 * Business figures, derived from real rows.
 *
 * Pure and dependency-free so the arithmetic behind every number on the
 * statistics page is directly testable — a dashboard that quietly
 * miscounts revenue is worse than no dashboard.
 */

export type BookingStats = {
  total: number;
  pending: number;
  confirmed: number;
  partiallyPaid: number;
  paid: number;
  completed: number;
  cancelled: number;
  upcoming: number;
  premium: number;
  revenueMinor: number;
  collectedMinor: number;
  outstandingMinor: number;
  paidInFull: number;
  onDeposit: number;
};

/**
 * Cancelled bookings are excluded from revenue: money that was never going to
 * arrive should not inflate the total. They are still counted in `cancelled`
 * so the loss is visible.
 */
export function bookingStats(bookings: Booking[], today: string): BookingStats {
  const stats: BookingStats = {
    total: bookings.length,
    pending: 0,
    confirmed: 0,
    partiallyPaid: 0,
    paid: 0,
    completed: 0,
    cancelled: 0,
    upcoming: 0,
    premium: 0,
    revenueMinor: 0,
    collectedMinor: 0,
    outstandingMinor: 0,
    paidInFull: 0,
    onDeposit: 0,
  };

  for (const booking of bookings) {
    switch (booking.status) {
      case 'pending':
        stats.pending += 1;
        break;
      case 'confirmed':
        stats.confirmed += 1;
        break;
      case 'partially_paid':
        stats.partiallyPaid += 1;
        break;
      case 'paid':
        stats.paid += 1;
        break;
      case 'completed':
        stats.completed += 1;
        break;
      case 'cancelled':
        stats.cancelled += 1;
        break;
    }

    if (booking.status === 'cancelled') continue;

    if (booking.is_premium) stats.premium += 1;
    if (booking.event_date >= today) stats.upcoming += 1;

    stats.revenueMinor += booking.total_minor;
    stats.collectedMinor += booking.amount_paid_minor;
    stats.outstandingMinor += Math.max(0, booking.total_minor - booking.amount_paid_minor);

    if (booking.amount_paid_minor >= booking.total_minor && booking.total_minor > 0) {
      stats.paidInFull += 1;
    } else if (booking.amount_paid_minor > 0) {
      stats.onDeposit += 1;
    }
  }

  return stats;
}

export type DemandRow = { name: string; count: number; revenueMinor: number };

/**
 * What customers actually ask for, counted from the snapshot names on line
 * items rather than live service rows — so a renamed or deleted service does
 * not rewrite last quarter's history.
 */
export function serviceDemand(lines: BookingService[]): DemandRow[] {
  const byName = new Map<string, DemandRow>();

  for (const line of lines) {
    const existing = byName.get(line.name_snapshot);
    const revenue = line.price_minor * line.quantity;
    if (existing) {
      existing.count += line.quantity;
      existing.revenueMinor += revenue;
    } else {
      byName.set(line.name_snapshot, {
        name: line.name_snapshot,
        count: line.quantity,
        revenueMinor: revenue,
      });
    }
  }

  return [...byName.values()].sort(
    (a, b) => b.count - a.count || b.revenueMinor - a.revenueMinor,
  );
}

/** Busiest dates, for spotting the days worth protecting. */
export function popularDates(
  bookings: Booking[],
  limit = 5,
): { date: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const booking of bookings) {
    if (booking.status === 'cancelled') continue;
    counts.set(booking.event_date, (counts.get(booking.event_date) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date))
    .slice(0, limit);
}

/** Share of the collected total, guarding the zero case. */
export function collectionRate(stats: BookingStats): number {
  if (stats.revenueMinor === 0) return 0;
  return Math.round((stats.collectedMinor / stats.revenueMinor) * 100);
}
