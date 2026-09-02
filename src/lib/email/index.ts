import 'server-only';
import { resendProvider } from '@/lib/email/resend';
import { logProvider } from '@/lib/email/log';
import { SITE_URL } from '@/lib/env';
import {
  accountCreatedEmail,
  finalDeliveryEmail,
  paymentReceivedEmail,
  previewsReadyEmail,
  projectUpdateEmail,
  type BookingSummary,
} from '@/lib/email/templates';
import type { EmailProvider } from '@/lib/email/types';

function provider(): EmailProvider {
  return resendProvider.isConfigured() ? resendProvider : logProvider;
}

export function emailIsLive(): boolean {
  return resendProvider.isConfigured();
}

const STUDIO = process.env.NEXT_PUBLIC_STUDIO_NAME ?? 'BestShotIt';

/**
 * Every send is best-effort and never throws.
 *
 * A failed email must not roll back a payment that has already cleared or
 * block an admin's save — the caller's work is done either way, so failures
 * are logged and swallowed.
 */
async function deliver(to: string, message: { subject: string; text: string }) {
  if (!to) return;
  const result = await provider().send({ to, ...message });
  if (!result.ok) console.error('email send failed', message.subject, result.error);
}

export async function sendAccountCreatedEmail(input: {
  to: string;
  customerName: string;
  setupUrl: string;
}) {
  await deliver(
    input.to,
    accountCreatedEmail({
      customerName: input.customerName,
      setupUrl: input.setupUrl,
      studioName: STUDIO,
    }),
  );
}

export async function sendPaymentReceivedEmail(input: {
  to: string;
  booking: BookingSummary;
}) {
  await deliver(
    input.to,
    paymentReceivedEmail({ booking: input.booking, studioName: STUDIO }),
  );
}

export async function sendProjectUpdateEmail(input: {
  to: string;
  customerName: string;
  update: string;
  jobId: string;
}) {
  await deliver(
    input.to,
    projectUpdateEmail({
      customerName: input.customerName,
      update: input.update,
      portalUrl: `${SITE_URL}/account/projects/${input.jobId}`,
      studioName: STUDIO,
    }),
  );
}

export async function sendPreviewsReadyEmail(input: {
  to: string;
  customerName: string;
  count: number;
  jobId: string;
}) {
  await deliver(
    input.to,
    previewsReadyEmail({
      customerName: input.customerName,
      count: input.count,
      portalUrl: `${SITE_URL}/account/projects/${input.jobId}`,
      studioName: STUDIO,
    }),
  );
}

export async function sendFinalDeliveryEmail(input: {
  to: string;
  customerName: string;
  jobId: string;
}) {
  await deliver(
    input.to,
    finalDeliveryEmail({
      customerName: input.customerName,
      portalUrl: `${SITE_URL}/account/projects/${input.jobId}`,
      studioName: STUDIO,
    }),
  );
}
