import { paystack } from '@/lib/payments/paystack';
import { settlePaymentByReference } from '@/lib/payments/settle';

/**
 * POST /api/paystack/webhook
 *
 * Paystack's server-to-server notification. This, not the browser callback, is
 * the authority on whether money moved — a customer who closes the tab after
 * paying still gets their booking confirmed.
 *
 * Returns 200 for anything already handled or not actionable, so Paystack
 * stops retrying. Only a bad signature is rejected.
 */
export async function POST(request: Request) {
  // The raw body is required: re-serialising parsed JSON would change the
  // bytes and break the HMAC.
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  if (!paystack.verifySignature(rawBody, signature)) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return Response.json({ error: 'Malformed body' }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (event.event !== 'charge.success' || !reference) {
    // Not something we act on — acknowledge so it is not retried forever.
    return Response.json({ received: true });
  }

  const outcome = await settlePaymentByReference(reference);

  if (outcome.status === 'error') {
    // Signal a retry: a transient database failure should not lose a payment.
    console.error('paystack settle failed', reference, outcome.error);
    return Response.json({ error: 'Settlement failed' }, { status: 500 });
  }

  if (outcome.status === 'date_conflict') {
    console.error('paystack settle: date already taken', reference, outcome.bookingId);
  }

  return Response.json({ received: true, outcome: outcome.status });
}
