'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, SITE_URL } from '@/lib/env';
import { paymentProvider, paymentsAreLive } from '@/lib/payments';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';
import type { Booking } from '@/lib/database.types';

function makePaymentReference(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).toUpperCase().slice(2, 8);
  return `PAY-${stamp}-${rand}`;
}

/**
 * Opens a checkout for a booking and returns the URL to send the customer to.
 *
 * The amount is derived here from the booking's stored totals — the caller
 * chooses only *whether* to pay the deposit or the whole thing, never how
 * much.
 */
export async function startPayment(
  bookingId: string,
  choice: 'deposit' | 'full',
): Promise<ActionResult<{ authorizationUrl: string; live: boolean }>> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: booking } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle<Booking>();

  if (!booking) return failure('That booking could not be found.');
  if (booking.status === 'cancelled') return failure('That booking has been cancelled.');

  const outstanding = booking.total_minor - booking.amount_paid_minor;
  if (outstanding <= 0) return failure('This booking is already paid in full.');

  // Deposit only applies to the first payment; afterwards it is the balance.
  const amountMinor =
    booking.amount_paid_minor > 0
      ? outstanding
      : choice === 'deposit'
        ? Math.min(booking.deposit_required_minor, outstanding)
        : outstanding;

  if (amountMinor <= 0) return failure('There is nothing left to pay.');

  const reference = makePaymentReference();
  const kind =
    booking.amount_paid_minor > 0 ? 'balance' : choice === 'deposit' ? 'deposit' : 'full';

  const { error: insertError } = await supabase.from('payments').insert({
    booking_id: booking.id,
    provider: paymentsAreLive() ? 'paystack' : 'dev',
    provider_reference: reference,
    kind,
    status: 'pending',
    amount_minor: amountMinor,
    currency: booking.currency,
  });

  if (insertError) return failure(describeDbError(insertError));

  const provider = paymentProvider();
  const result = await provider.initialize({
    reference,
    amountMinor,
    currency: booking.currency,
    email: booking.customer_email,
    callbackUrl: `${SITE_URL}/book/complete`,
    metadata: { booking_reference: booking.reference, booking_id: booking.id, kind },
  });

  if (!result.ok) {
    await supabase
      .from('payments')
      .update({ status: 'failed' })
      .eq('provider_reference', reference);
    return failure(result.error);
  }

  return success('Checkout ready.', {
    authorizationUrl: result.authorizationUrl,
    live: paymentsAreLive(),
  });
}
