import { paystack } from '@/lib/payments/paystack';
import { devProvider } from '@/lib/payments/dev';
import type { PaymentProvider } from '@/lib/payments/types';

export type { PaymentProvider } from '@/lib/payments/types';

/**
 * Paystack when its key is present, the simulation otherwise. The choice is
 * made from the environment alone, so production cannot accidentally run the
 * dev provider — a deployment with no key takes no money and says so.
 */
export function paymentProvider(): PaymentProvider {
  return paystack.isConfigured() ? paystack : devProvider;
}

export function paymentsAreLive(): boolean {
  return paystack.isConfigured();
}
