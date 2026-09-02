import type {
  InitPaymentInput,
  InitPaymentResult,
  PaymentProvider,
  VerifyResult,
} from '@/lib/payments/types';

/**
 * Stand-in used when no Paystack key is present, so the booking flow can be
 * exercised locally without taking real money.
 *
 * It never claims a payment succeeded on its own: `verify` reports unpaid, and
 * the checkout page it redirects to says plainly that this is a simulation.
 * A dev provider that silently marked bookings paid would be worse than no
 * provider at all.
 */
export const devProvider: PaymentProvider = {
  name: 'dev',

  isConfigured() {
    return true;
  },

  async initialize(input: InitPaymentInput): Promise<InitPaymentResult> {
    const url = new URL(input.callbackUrl);
    url.searchParams.set('reference', input.reference);
    url.searchParams.set('simulated', '1');
    return {
      ok: true,
      authorizationUrl: url.toString(),
      providerReference: input.reference,
    };
  },

  async verify(reference: string): Promise<VerifyResult> {
    return {
      ok: true,
      paid: false,
      amountMinor: 0,
      currency: '',
      providerReference: reference,
      raw: { simulated: true },
    };
  },

  verifySignature(): boolean {
    // Nothing signs a simulated webhook, so nothing may settle through one.
    return false;
  },
};
