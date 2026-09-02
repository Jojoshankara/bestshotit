'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import {
  availabilityBlockSchema,
  availabilityDaySchema,
  bookingSettingsSchema,
  fieldErrors,
} from '@/lib/validation';
import { parseMoneyToMinor } from '@/lib/money';
import { revalidateBooking } from '@/lib/revalidate';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

async function guard(): Promise<ActionResult | null> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);
  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }
  return null;
}

/** Upserts one date. Setting it back to 'available' clears the row entirely. */
export async function setDayStatus(input: unknown): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = availabilityDaySchema.safeParse(input);
  if (!parsed.success) {
    return failure('Check the date details.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { day, status, note, premium_fee } = parsed.data;

  // A date held by a live booking is not the admin's to reassign here —
  // cancel or move the booking instead.
  const { data: held } = await supabase
    .from('bookings')
    .select('reference')
    .eq('event_date', day)
    .in('status', ['confirmed', 'paid', 'partially_paid', 'completed'])
    .maybeSingle<{ reference: string }>();

  if (held) {
    return failure(
      `${day} is held by booking ${held.reference}. Cancel or move that booking first.`,
    );
  }

  // Storing an explicit 'available' row would only shadow the default, so
  // clear it and let the fallback rule apply.
  if (status === 'available' && !note && premium_fee === null) {
    const { error } = await supabase.from('availability_days').delete().eq('day', day);
    if (error) return failure(describeDbError(error));
    revalidateBooking();
    return success('Date cleared.');
  }

  const { error } = await supabase
    .from('availability_days')
    .upsert({ day, status, note, premium_fee_minor: premium_fee }, { onConflict: 'day' });

  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success('Date updated.');
}

export async function saveBlock(input: unknown): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = availabilityBlockSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Check the range.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { id, ...row } = parsed.data;

  const { error } = id
    ? await supabase.from('availability_blocks').update(row).eq('id', id)
    : await supabase.from('availability_blocks').insert(row);

  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success(id ? 'Range updated.' : 'Range blocked.');
}

export async function deleteBlock(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('availability_blocks').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success('Range removed.');
}

export async function saveBookingSettings(input: unknown): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = bookingSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const { premium_fee_value, premium_fee_mode, ...rest } = parsed.data;

  // The premium field means different things per mode, so it is validated
  // here where both values are in hand: money when fixed, 0-100 when percent.
  let value: number | null;
  if (premium_fee_mode === 'fixed') {
    value = parseMoneyToMinor(premium_fee_value);
    if (value === null) {
      return failure('Some fields need attention.', {
        premium_fee_value: 'Enter an amount like 500 or 500.00.',
      });
    }
  } else {
    const percent = Number(premium_fee_value);
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      return failure('Some fields need attention.', {
        premium_fee_value: 'Enter a whole percentage between 0 and 100.',
      });
    }
    value = percent;
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('booking_settings')
    .update({ ...rest, premium_fee_mode, premium_fee_value: value })
    .eq('id', true);

  if (error) return failure(describeDbError(error));

  revalidateBooking();
  return success('Booking settings saved.');
}
