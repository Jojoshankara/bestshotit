import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { paymentProvider } from '@/lib/payments';
import { amountMatches, decideBookingStatus, sumCleared } from '@/lib/payments/settlement';
import { ensureCustomerAccount } from '@/lib/customer-account';
import { sendAccountCreatedEmail, sendPaymentReceivedEmail } from '@/lib/email';
import type { Booking, Payment } from '@/lib/database.types';

export type SettleOutcome =
  | {
      status: 'applied';
      bookingId: string;
      bookingStatus: string;
      setupUrl: string | null;
    }
  | { status: 'already_applied'; bookingId: string }
  | { status: 'not_paid' }
  | { status: 'date_conflict'; bookingId: string }
  | { status: 'error'; error: string };

/**
 * Credits a cleared payment against its booking.
 *
 * Safe to call more than once for the same reference: Paystack retries
 * webhooks, and the browser also hits the callback. The first call does the
 * work and the rest report `already_applied`.
 *
 * The amount is taken from Paystack's own verify endpoint, never from the
 * webhook body — a forged body with a valid-looking reference still cannot
 * credit an amount we did not charge.
 */
export async function settlePaymentByReference(reference: string): Promise<SettleOutcome> {
  const supabase = await createClient();
  if (!supabase) return { status: 'error', error: 'Database unavailable.' };

  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .eq('provider_reference', reference)
    .maybeSingle<Payment>();

  if (!payment) return { status: 'error', error: 'Unknown payment reference.' };
  if (payment.status === 'success') {
    return { status: 'already_applied', bookingId: payment.booking_id };
  }

  // Ask the provider directly rather than believing the caller.
  const verified = await paymentProvider().verify(reference);
  if (!verified.ok) return { status: 'error', error: verified.error };
  if (!verified.paid) return { status: 'not_paid' };

  if (!amountMatches(payment.amount_minor, verified.amountMinor)) {
    await supabase
      .from('payments')
      .update({
        status: 'failed',
        provider_payload: verified.raw,
      })
      .eq('id', payment.id);
    return {
      status: 'error',
      error: `Amount mismatch: expected ${payment.amount_minor}, provider reported ${verified.amountMinor}.`,
    };
  }

  const { error: payErr } = await supabase
    .from('payments')
    .update({
      status: 'success',
      paid_at: new Date().toISOString(),
      provider_payload: verified.raw,
    })
    .eq('id', payment.id)
    // Only settle a payment still waiting, so two concurrent webhooks cannot
    // both proceed past this point.
    .eq('status', 'pending');

  if (payErr) return { status: 'error', error: payErr.message };

  const { data: booking } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', payment.booking_id)
    .maybeSingle<Booking>();

  if (!booking) return { status: 'error', error: 'Booking not found.' };

  const { data: allPayments } = await supabase
    .from('payments')
    .select('status, amount_minor')
    .eq('booking_id', booking.id);

  const paidMinor = sumCleared(
    (allPayments ?? []) as { status: string; amount_minor: number }[],
  );
  const nextStatus = decideBookingStatus(booking.total_minor, paidMinor);

  const { error: claimErr } = await supabase
    .from('bookings')
    .update({ status: nextStatus, amount_paid_minor: paidMinor })
    .eq('id', booking.id);

  if (claimErr) {
    // 23505 is the partial unique index on event_date: someone else's booking
    // reached a date-holding state first. The money has cleared, so this is a
    // refund case, not something to hide — flag it loudly for the admin and
    // leave the booking unconfirmed.
    if (claimErr.code === '23505') {
      await supabase
        .from('bookings')
        .update({
          admin_notes:
            `[ACTION REQUIRED] Payment cleared but ${booking.event_date} was already taken ` +
            `by another booking. Refund or reschedule. ${booking.admin_notes ?? ''}`.trim(),
        })
        .eq('id', booking.id);
      return { status: 'date_conflict', bookingId: booking.id };
    }
    return { status: 'error', error: claimErr.message };
  }

  // Every booking that holds a date gets a job, created once.
  const { data: existingJob } = await supabase
    .from('jobs')
    .select('id')
    .eq('booking_id', booking.id)
    .maybeSingle<{ id: string }>();

  if (!existingJob) {
    await supabase.from('jobs').insert({
      booking_id: booking.id,
      customer_id: booking.customer_id,
      title: `${booking.customer_name} — ${booking.event_date}`,
      status: nextStatus === 'paid' ? 'payment_completed' : 'booking_confirmed',
    });
  }

  // The account is a consequence of a cleared payment, never of a submitted
  // form — so nobody can create accounts by spamming the booking form.
  // A failure here must not undo a payment that has already cleared.
  const account = await ensureCustomerAccount(booking);
  if (!account.ok && account.reason === 'error') {
    console.error('customer account setup failed', booking.id, account.error);
  }

  // Both sends are best-effort: money has already cleared, and a mail outage
  // must not undo that.
  if (account.ok && account.setupUrl) {
    await sendAccountCreatedEmail({
      to: booking.customer_email,
      customerName: booking.customer_name,
      setupUrl: account.setupUrl,
    });
  }

  await sendPaymentReceivedEmail({
    to: booking.customer_email,
    booking: {
      reference: booking.reference,
      customerName: booking.customer_name,
      eventDate: booking.event_date,
      totalMinor: booking.total_minor,
      paidMinor,
      currency: booking.currency,
    },
  });

  return {
    status: 'applied',
    bookingId: booking.id,
    bookingStatus: nextStatus,
    // Handed to the email layer in Phase 6; logged in the meantime so a real
    // customer is never stranded without a way in.
    setupUrl: account.ok ? account.setupUrl : null,
  };
}
