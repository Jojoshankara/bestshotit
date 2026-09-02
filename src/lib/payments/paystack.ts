import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  InitPaymentInput,
  InitPaymentResult,
  PaymentProvider,
  VerifyResult,
} from '@/lib/payments/types';

const API = 'https://api.paystack.co';

/** Server-only. Never referenced from a client component. */
function secretKey(): string {
  return process.env.PAYSTACK_SECRET_KEY ?? '';
}

/**
 * Paystack bills in the currency's smallest unit — pesewas for GHS — which is
 * exactly how amounts are stored here, so no conversion is needed. That
 * coincidence is load-bearing: a stray divide-by-100 would undercharge by
 * a factor of a hundred, so amounts are passed straight through and asserted
 * on the way back.
 */
export const paystack: PaymentProvider = {
  name: 'paystack',

  isConfigured() {
    return secretKey().length > 0;
  },

  async initialize(input: InitPaymentInput): Promise<InitPaymentResult> {
    if (!this.isConfigured()) return { ok: false, error: 'Payments are not configured.' };

    try {
      const response = await fetch(`${API}/transaction/initialize`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: input.email,
          amount: input.amountMinor,
          currency: input.currency,
          reference: input.reference,
          callback_url: input.callbackUrl,
          metadata: input.metadata,
        }),
      });

      const body = (await response.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; reference?: string };
      };

      if (!response.ok || !body.status || !body.data?.authorization_url) {
        return {
          ok: false,
          error: body.message ?? `Paystack returned ${response.status}.`,
        };
      }

      return {
        ok: true,
        authorizationUrl: body.data.authorization_url,
        providerReference: body.data.reference ?? input.reference,
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Could not reach Paystack.',
      };
    }
  },

  async verify(reference: string): Promise<VerifyResult> {
    if (!this.isConfigured()) return { ok: false, error: 'Payments are not configured.' };

    try {
      const response = await fetch(
        `${API}/transaction/verify/${encodeURIComponent(reference)}`,
        {
          headers: { Authorization: `Bearer ${secretKey()}` },
          cache: 'no-store',
        },
      );

      const body = (await response.json()) as {
        status?: boolean;
        message?: string;
        data?: { status?: string; amount?: number; currency?: string; reference?: string };
      };

      if (!response.ok || !body.status || !body.data) {
        return {
          ok: false,
          error: body.message ?? `Paystack returned ${response.status}.`,
        };
      }

      return {
        ok: true,
        paid: body.data.status === 'success',
        amountMinor: body.data.amount ?? 0,
        currency: body.data.currency ?? '',
        providerReference: body.data.reference ?? reference,
        raw: body.data as Record<string, unknown>,
      };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Could not reach Paystack.',
      };
    }
  },

  /**
   * Paystack signs the raw body with the secret key (HMAC SHA-512). The
   * comparison is constant-time: a fast `!==` leaks, byte by byte, how much of
   * a forged signature was correct.
   */
  verifySignature(rawBody: string, signature: string | null): boolean {
    const key = secretKey();
    if (!key || !signature) return false;

    const expected = createHmac('sha512', key).update(rawBody, 'utf8').digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  },
};
