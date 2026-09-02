import Link from 'next/link';
import type { Metadata } from 'next';
import { settlePaymentByReference } from '@/lib/payments/settle';
import { paymentsAreLive } from '@/lib/payments';

export const metadata: Metadata = {
  title: 'Payment',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Where Paystack returns the customer. The webhook is the authority, but
 * settling here too means someone who lands back before the webhook arrives
 * still sees the right thing — the call is idempotent.
 */
export default async function BookingCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; simulated?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference;
  const simulated = params.simulated === '1' || !paymentsAreLive();

  let heading = 'Payment status unknown';
  let body =
    'We could not find that payment reference. Please contact us with your booking reference.';

  if (simulated) {
    heading = 'Simulated checkout';
    body =
      'No payment provider is connected, so nothing was charged and no booking has been confirmed. This is the development stand-in.';
  } else if (reference) {
    const outcome = await settlePaymentByReference(reference);

    switch (outcome.status) {
      case 'applied':
      case 'already_applied':
        heading = 'Payment received';
        body =
          'Thank you — your booking is confirmed and your date is held. You will hear from us shortly.';
        break;
      case 'not_paid':
        heading = 'Payment not completed';
        body =
          'That checkout was not completed. You can try again from your booking email.';
        break;
      case 'date_conflict':
        heading = 'We need to sort something out';
        body =
          'Your payment went through, but that date was taken moments before. We will contact you right away to reschedule or refund.';
        break;
      default:
        heading = 'Payment status unclear';
        body =
          'Your payment may still be processing. If money left your account, contact us with your booking reference and we will confirm.';
    }
  }

  return (
    <div className="page section">
      <h1 className="t-h1 mb-4">{heading}</h1>
      <p className="t-body measure mb-8">{body}</p>
      <Link href="/" className="btn btn-quiet">
        Back to the site
      </Link>
    </div>
  );
}
