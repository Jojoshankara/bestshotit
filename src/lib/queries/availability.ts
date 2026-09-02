import { createClient } from '@/lib/supabase/server';
import { DEFAULT_CURRENCY } from '@/lib/money';
import type {
  AvailabilityBlock,
  AvailabilityDay,
  BookingSettings,
} from '@/lib/database.types';

// The resolution rules live in a dependency-free module so they stay
// directly testable; re-exported here for callers that want both.
export { resolveDayStatus, isBookable, premiumFeeFor } from '@/lib/availability-rules';
export type { DayContext } from '@/lib/availability-rules';

/** Mirrors the column defaults in 0004, for when Supabase is unreachable. */
const FALLBACK_SETTINGS: BookingSettings = {
  id: true,
  currency: DEFAULT_CURRENCY,
  deposit_percent: 50,
  premium_fee_mode: 'fixed',
  premium_fee_value: 0,
  premium_description:
    'This date carries a surcharge because it falls outside normal working days.',
  default_day_status: 'available',
  min_notice_days: 2,
  max_advance_days: 365,
  bookings_paused_from: null,
  updated_at: new Date().toISOString(),
};

export async function getBookingSettings(): Promise<BookingSettings> {
  const supabase = await createClient();
  if (!supabase) return FALLBACK_SETTINGS;

  const { data } = await supabase
    .from('booking_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle<BookingSettings>();

  return data ?? FALLBACK_SETTINGS;
}

export async function listAvailabilityDays(
  from: string,
  to: string,
): Promise<AvailabilityDay[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('availability_days')
    .select('*')
    .gte('day', from)
    .lte('day', to)
    .order('day', { ascending: true });

  if (error || !data) return [];
  return data as AvailabilityDay[];
}

export async function listAvailabilityBlocks(): Promise<AvailabilityBlock[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('availability_blocks')
    .select('*')
    .order('starts_on', { ascending: true });

  if (error || !data) return [];
  return data as AvailabilityBlock[];
}

/** Dates already held by a live booking, so the calendar can show them. */
export async function listBookedDates(from: string, to: string): Promise<string[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('bookings')
    .select('event_date')
    .gte('event_date', from)
    .lte('event_date', to)
    .in('status', ['confirmed', 'paid', 'partially_paid', 'completed']);

  if (error || !data) return [];
  return (data as { event_date: string }[]).map((r) => r.event_date);
}
