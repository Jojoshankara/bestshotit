import type {
  AvailabilityBlock,
  AvailabilityDay,
  AvailabilityStatus,
  BookingSettings,
} from '@/lib/database.types';

/**
 * Pure availability rules — no database, no framework.
 *
 * Deliberately dependency-free (types only, which erase at build time) so the
 * rule that decides whether a date can be booked is directly testable. The
 * admin calendar and the public date picker both read this, so they cannot
 * disagree about what "available" means.
 */

export type DayContext = {
  settings: BookingSettings;
  days: Map<string, AvailabilityDay>;
  blocks: AvailabilityBlock[];
  booked: Set<string>;
};

/**
 * Priority order: a live booking, then an explicit day row, then the pause
 * date, then any covering block, then the configured default.
 */
export function resolveDayStatus(day: string, input: DayContext): AvailabilityStatus {
  if (input.booked.has(day)) return 'booked';

  const explicit = input.days.get(day);
  if (explicit) return explicit.status;

  const pausedFrom = input.settings.bookings_paused_from;
  if (pausedFrom && day >= pausedFrom) return 'unavailable';

  for (const block of input.blocks) {
    const withinStart = day >= block.starts_on;
    const withinEnd = block.ends_on === null || day <= block.ends_on;
    if (withinStart && withinEnd) return block.status;
  }

  return input.settings.default_day_status === 'unavailable' ? 'unavailable' : 'available';
}

/** Only these two states accept a new customer booking. */
export function isBookable(status: AvailabilityStatus): boolean {
  return status === 'available' || status === 'premium_only';
}

/** The surcharge for a date, honouring a per-date override. */
export function premiumFeeFor(
  day: string,
  subtotalMinor: number,
  input: Pick<DayContext, 'settings' | 'days'>,
): number {
  const override = input.days.get(day)?.premium_fee_minor;
  if (override !== null && override !== undefined) return override;

  const { premium_fee_mode, premium_fee_value } = input.settings;
  return premium_fee_mode === 'percent'
    ? Math.round((subtotalMinor * premium_fee_value) / 100)
    : premium_fee_value;
}
