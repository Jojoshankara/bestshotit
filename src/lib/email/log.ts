import type { EmailMessage, EmailProvider, SendResult } from '@/lib/email/types';

/**
 * Development stand-in: prints the message instead of sending it.
 *
 * Reports success, because for the caller the message *was* handled — but it
 * prints the whole body, so a setup link generated locally is still usable.
 * Without this, testing the signup flow would need a live Resend key.
 */
export const logProvider: EmailProvider = {
  name: 'log',

  isConfigured() {
    return true;
  },

  async send(message: EmailMessage): Promise<SendResult> {
    console.info(
      `\n--- email (not sent: no RESEND_API_KEY) ---\n` +
        `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n` +
        `------------------------------------------\n`,
    );
    return { ok: true, id: null };
  },
};
