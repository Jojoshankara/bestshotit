import { createClient } from '@/lib/supabase/server';
import { getBookingSettings } from '@/lib/queries/availability';
import { resolveDayStatus } from '@/lib/availability-rules';
import { addDaysIso, todayIso } from '@/lib/calendar';
import type {
  AvailabilityBlock,
  AvailabilityDay,
  AvailabilityStatus,
  BookingSettings,
  Service,
  ServiceAddon,
} from '@/lib/database.types';

export type BookingCalendarDay = {
  iso: string;
  status: AvailabilityStatus;
  premiumFeeMinor: number | null;
};

export type BookingPageData = {
  services: Service[];
  addons: ServiceAddon[];
  settings: BookingSettings;
  days: BookingCalendarDay[];
  earliest: string;
  latest: string;
};

/**
 * Everything the public booking form needs, with availability already
 * resolved server-side. The browser receives a plain list of dates and their
 * status — never the rules — so a tampered client cannot invent an opening.
 * The action re-checks anyway before anything is written.
 */
export async function getBookingPageData(): Promise<BookingPageData> {
  const settings = await getBookingSettings();
  const today = todayIso();
  const earliest = addDaysIso(today, settings.min_notice_days);
  const latest = addDaysIso(today, settings.max_advance_days);

  const supabase = await createClient();

  let dayRows: AvailabilityDay[] = [];
  let blocks: AvailabilityBlock[] = [];
  let booked: string[] = [];
  let services: Service[] = [];
  let addons: ServiceAddon[] = [];

  if (supabase) {
    const [s, a, d, b, k] = await Promise.all([
      supabase
        .from('services')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('service_addons')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('availability_days')
        .select('*')
        .gte('day', earliest)
        .lte('day', latest),
      supabase.from('availability_blocks').select('*'),
      supabase
        .from('bookings')
        .select('event_date')
        .gte('event_date', earliest)
        .lte('event_date', latest)
        .in('status', ['confirmed', 'paid', 'partially_paid', 'completed']),
    ]);

    services = (s.data ?? []) as Service[];
    addons = (a.data ?? []) as ServiceAddon[];
    dayRows = (d.data ?? []) as AvailabilityDay[];
    blocks = (b.data ?? []) as AvailabilityBlock[];
    booked = ((k.data ?? []) as { event_date: string }[]).map((r) => r.event_date);
  }

  const dayMap = new Map(dayRows.map((r) => [r.day, r]));
  const bookedSet = new Set(booked);
  const context = { settings, days: dayMap, blocks, booked: bookedSet };

  const days: BookingCalendarDay[] = [];
  let cursor = earliest;
  // Cap defensively; max_advance_days is admin-controlled.
  for (let i = 0; cursor <= latest && i < 800; i += 1) {
    const status = resolveDayStatus(cursor, context);
    days.push({
      iso: cursor,
      status,
      premiumFeeMinor: dayMap.get(cursor)?.premium_fee_minor ?? null,
    });
    cursor = addDaysIso(cursor, 1);
  }

  return { services, addons, settings, days, earliest, latest };
}
