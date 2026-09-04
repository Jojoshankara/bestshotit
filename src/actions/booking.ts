'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { bookingRequestSchema, fieldErrors } from '@/lib/validation';
import { clientKey, rateLimit } from '@/lib/rate-limit';
import { buildQuote } from '@/lib/booking-totals';
import { isBookable, resolveDayStatus } from '@/lib/availability-rules';
import { addDaysIso, todayIso } from '@/lib/calendar';
import { revalidateBooking } from '@/lib/revalidate';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';
import type {
  AvailabilityBlock,
  AvailabilityDay,
  BookingSettings,
  Service,
  ServiceAddon,
} from '@/lib/database.types';

/** Short, human-quotable, and unique enough to survive the unique constraint. */
function makeReference(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `BSI-${stamp}${rand}`;
}

/**
 * Creates a consultation and a pending booking.
 *
 * Everything that decides money or availability is recomputed here from
 * database rows. The browser's totals are display only — a tampered payload
 * cannot buy a GHS 2,000 shoot for GHS 1, nor claim a blocked date.
 *
 * The booking is created `pending`, which deliberately does not hold the date:
 * the partial unique index only covers confirmed and paid states, so an
 * abandoned checkout never sterilises a Saturday. The date is claimed when
 * payment confirms, in Phase 4.
 */
export async function createBooking(
  input: unknown,
): Promise<ActionResult<{ reference: string; bookingId: string; amountDueMinor: number }>> {
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Please check the form.', fieldErrors(parsed.error));
  }

  // Honeypot filled: accept silently so a bot learns nothing.
  if (parsed.data.website) {
    return success('Thank you — your request has been received.', {
      reference: makeReference(),
      bookingId: '',
      amountDueMinor: 0,
    });
  }

  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  const requestHeaders = await headers();
  const limit = rateLimit(clientKey(requestHeaders, 'booking'), 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return failure('Too many booking requests. Please try again later.');
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  /*
   * Reads use the request-scoped client; writes use the service role.
   *
   * bookings, booking_services and booking_addons are admin-write by policy,
   * and deliberately so: a public insert policy would let anyone POST a
   * booking with any price straight to PostgREST. The prices and availability
   * have already been recomputed from the database above, so this write is the
   * trusted result of that work rather than anything the browser supplied.
   */
  const writer = createAdminClient();
  if (!writer) {
    return failure(
      'Bookings are not available right now. (The server is missing its ' +
        'SUPABASE_SERVICE_ROLE_KEY — see the README.)',
    );
  }

  const data = parsed.data;

  // ---- load the authoritative rows -------------------------------------
  const [servicesRes, addonsRes, settingsRes, dayRes, blocksRes, heldRes] =
    await Promise.all([
      supabase.from('services').select('*'),
      supabase.from('service_addons').select('*'),
      supabase.from('booking_settings').select('*').eq('id', true).maybeSingle(),
      supabase
        .from('availability_days')
        .select('*')
        .eq('day', data.event_date)
        .maybeSingle(),
      supabase.from('availability_blocks').select('*'),
      supabase
        .from('bookings')
        .select('id')
        .eq('event_date', data.event_date)
        .in('status', ['confirmed', 'paid', 'partially_paid', 'completed'])
        .maybeSingle(),
    ]);

  const settings = settingsRes.data as BookingSettings | null;
  if (!settings)
    return failure('Booking is not configured yet. Please get in touch directly.');

  const services = (servicesRes.data ?? []) as Service[];
  const addons = (addonsRes.data ?? []) as ServiceAddon[];
  const day = (dayRes.data ?? null) as AvailabilityDay | null;
  const blocks = (blocksRes.data ?? []) as AvailabilityBlock[];

  // ---- availability, enforced server-side (§5, §34) ---------------------
  const status = resolveDayStatus(data.event_date, {
    settings,
    days: day ? new Map([[day.day, day]]) : new Map(),
    blocks,
    booked: new Set(heldRes.data ? [data.event_date] : []),
  });

  if (!isBookable(status)) {
    return failure('That date is no longer available. Please choose another.', {
      event_date: 'Not available.',
    });
  }

  const today = todayIso();
  if (data.event_date < addDaysIso(today, settings.min_notice_days)) {
    return failure(
      `Please choose a date at least ${settings.min_notice_days} days ahead.`,
      {
        event_date: 'Too soon.',
      },
    );
  }
  if (data.event_date > addDaysIso(today, settings.max_advance_days)) {
    return failure('That date is too far ahead to book yet.', {
      event_date: 'Too far ahead.',
    });
  }

  // ---- price, recomputed from the database ------------------------------
  const quote = buildQuote({
    selection: { services: data.services, addons: data.addons },
    services,
    addons,
    settings,
    day: { iso: data.event_date, isPremium: status === 'premium_only', override: day },
  });

  if (quote.services.length === 0) {
    return failure('Choose at least one service.', { services: 'Select a service.' });
  }

  // ---- persist ----------------------------------------------------------
  const { data: consultation, error: consultationError } = await writer
    .from('consultations')
    .insert({
      name: data.name,
      email: data.email,
      phone: data.phone,
      project_date: data.event_date,
      concept: data.concept,
      source_ip: requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      user_agent: requestHeaders.get('user-agent')?.slice(0, 300) ?? null,
    })
    .select('id')
    .single<{ id: string }>();

  if (consultationError || !consultation)
    return failure(describeDbError(consultationError));

  if (data.files.length > 0) {
    const { error } = await writer.from('consultation_files').insert(
      data.files.map((file) => ({
        consultation_id: consultation.id,
        storage_path: file.storage_path,
        original_filename: file.original_filename,
        mime_type: file.mime_type,
        size_bytes: file.size_bytes,
      })),
    );
    // A lost attachment must not lose the enquiry itself; the concept text
    // is the part that matters most.
    if (error) console.error('inspiration files insert failed', error);
  }

  const { data: booking, error: bookingError } = await writer
    .from('bookings')
    .insert({
      reference: makeReference(),
      consultation_id: consultation.id,
      customer_name: data.name,
      customer_email: data.email,
      customer_phone: data.phone,
      event_date: data.event_date,
      status: 'pending',
      currency: quote.currency,
      subtotal_minor: quote.subtotalMinor,
      premium_fee_minor: quote.premiumFeeMinor,
      total_minor: quote.totalMinor,
      deposit_required_minor: quote.depositRequiredMinor,
      is_premium: quote.isPremium,
    })
    .select('id, reference')
    .single<{ id: string; reference: string }>();

  if (bookingError || !booking) {
    // Otherwise a failed booking leaves an orphan consultation behind, which
    // shows up in the admin as an enquiry that never happened.
    await writer.from('consultations').delete().eq('id', consultation.id);
    return failure(describeDbError(bookingError));
  }

  const lineRows = quote.services.map((line) => ({
    booking_id: booking.id,
    service_id: line.id,
    name_snapshot: line.name,
    price_minor: line.unitPriceMinor,
    quantity: line.quantity,
  }));
  if (lineRows.length > 0) {
    const { error } = await writer.from('booking_services').insert(lineRows);
    if (error) return failure(describeDbError(error));
  }

  const addonRows = quote.addons.map((line) => ({
    booking_id: booking.id,
    addon_id: line.id,
    name_snapshot: line.name,
    price_minor: line.unitPriceMinor,
    quantity: line.quantity,
  }));
  if (addonRows.length > 0) {
    const { error } = await writer.from('booking_addons').insert(addonRows);
    if (error) return failure(describeDbError(error));
  }

  await writer
    .from('consultations')
    .update({ status: 'converted' })
    .eq('id', consultation.id);

  revalidateBooking();

  return success('Booking request received.', {
    reference: booking.reference,
    bookingId: booking.id,
    amountDueMinor:
      data.payment_choice === 'deposit' ? quote.depositRequiredMinor : quote.totalMinor,
  });
}
