import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { bookingStats, popularDates, serviceDemand } from '@/lib/stats';
import { todayIso } from '@/lib/calendar';
import type { Booking, BookingService, Job } from '@/lib/database.types';

export async function getStatistics() {
  const today = todayIso();
  const supabase = await createClient();

  if (!supabase) {
    return {
      stats: bookingStats([], today),
      demand: [],
      dates: [],
      jobsByStatus: [] as { status: string; count: number }[],
      consultations: 0,
    };
  }

  const [bookingsRes, linesRes, addonsRes, jobsRes, consultationsRes] = await Promise.all([
    supabase.from('bookings').select('*'),
    supabase.from('booking_services').select('*'),
    supabase.from('booking_addons').select('*'),
    supabase.from('jobs').select('status'),
    supabase.from('consultations').select('id', { count: 'exact', head: true }),
  ]);

  const bookings = (bookingsRes.data ?? []) as Booking[];
  const lines = (linesRes.data ?? []) as BookingService[];

  // Add-ons share the line shape, so demand covers both in one ranking.
  const addonLines = (
    (addonsRes.data ?? []) as {
      name_snapshot: string;
      price_minor: number;
      quantity: number;
    }[]
  ).map(
    (a) =>
      ({
        id: '',
        booking_id: '',
        service_id: null,
        name_snapshot: a.name_snapshot,
        price_minor: a.price_minor,
        quantity: a.quantity,
        created_at: '',
      }) as BookingService,
  );

  const jobCounts = new Map<string, number>();
  for (const job of (jobsRes.data ?? []) as Pick<Job, 'status'>[]) {
    jobCounts.set(job.status, (jobCounts.get(job.status) ?? 0) + 1);
  }

  return {
    stats: bookingStats(bookings, today),
    demand: serviceDemand([...lines, ...addonLines]),
    dates: popularDates(bookings),
    jobsByStatus: [...jobCounts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    consultations: consultationsRes.count ?? 0,
  };
}
