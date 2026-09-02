import type { EmailMessage, EmailProvider, SendResult } from '@/lib/email/types';
import { textToHtml } from '@/lib/email/templates';

/** Server-only. Never referenced from a client component. */
function apiKey(): string {
  return process.env.RESEND_API_KEY ?? '';
}

function fromAddress(): string {
  return process.env.EMAIL_FROM ?? 'onboarding@resend.dev';
}

/**
 * Resend over plain fetch — no SDK, so no dependency to keep current.
 */
export const resendProvider: EmailProvider = {
  name: 'resend',

  isConfigured() {
    return apiKey().length > 0;
  },

  async send(message: EmailMessage): Promise<SendResult> {
    if (!this.isConfigured()) return { ok: false, error: 'Email is not configured.' };

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress(),
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: textToHtml(message.text),
        }),
      });

      const body = (await response.json()) as { id?: string; message?: string };
      if (!response.ok) {
        return { ok: false, error: body.message ?? `Resend returned ${response.status}.` };
      }
      return { ok: true, id: body.id ?? null };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Could not reach Resend.',
      };
    }
  },
};
