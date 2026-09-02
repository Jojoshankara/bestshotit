/**
 * Provider-agnostic payment surface.
 *
 * Paystack is the live implementation, but nothing outside src/lib/payments
 * imports it directly — the rest of the app talks to this interface, so
 * swapping to Flutterwave later is one new file plus a change of provider.
 */

export type PaymentKind = 'deposit' | 'balance' | 'full';

export type InitPaymentInput = {
  /** Our own payments row id, echoed back by the provider. */
  reference: string;
  amountMinor: number;
  currency: string;
  email: string;
  callbackUrl: string;
  metadata: Record<string, string>;
};

export type InitPaymentResult =
  | { ok: true; authorizationUrl: string; providerReference: string }
  | { ok: false; error: string };

export type VerifyResult =
  | {
      ok: true;
      paid: boolean;
      amountMinor: number;
      currency: string;
      providerReference: string;
      raw: Record<string, unknown>;
    }
  | { ok: false; error: string };

export interface PaymentProvider {
  readonly name: 'paystack' | 'dev';
  /** True when the keys needed to take real money are present. */
  isConfigured(): boolean;
  initialize(input: InitPaymentInput): Promise<InitPaymentResult>;
  verify(reference: string): Promise<VerifyResult>;
  /** Confirms a webhook body really came from the provider. */
  verifySignature(rawBody: string, signature: string | null): boolean;
}
