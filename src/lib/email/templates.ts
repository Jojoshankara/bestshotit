import { formatMoney } from '@/lib/money';

/**
 * Every email body, as pure functions of their inputs.
 *
 * Kept free of provider and framework code so the wording is directly
 * testable — an email that quotes the wrong amount or omits a setup link is
 * the kind of bug you only find out about from an upset customer.
 */

export type BookingSummary = {
  reference: string;
  customerName: string;
  eventDate: string;
  totalMinor: number;
  paidMinor: number;
  currency: string;
};

const sign = (studio: string) => `\n\n— ${studio}`;

export function accountCreatedEmail(input: {
  customerName: string;
  setupUrl: string;
  studioName: string;
}) {
  return {
    subject: 'Set up your client portal',
    text:
      `Hi ${input.customerName},\n\n` +
      `Your account has been created so you can follow your project, see previews and ` +
      `access your finished work.\n\n` +
      `Set your password here:\n${input.setupUrl}\n\n` +
      `This link can only be used once and will expire, so use it soon. ` +
      `We never send passwords by email.` +
      sign(input.studioName),
  };
}

export function paymentReceivedEmail(input: {
  booking: BookingSummary;
  studioName: string;
}) {
  const { booking } = input;
  const outstanding = booking.totalMinor - booking.paidMinor;

  return {
    subject: `Payment received — ${booking.reference}`,
    text:
      `Hi ${booking.customerName},\n\n` +
      `We have received ${formatMoney(booking.paidMinor, booking.currency)} for your ` +
      `booking on ${booking.eventDate}. Your date is now held.\n\n` +
      `Reference: ${booking.reference}\n` +
      `Total: ${formatMoney(booking.totalMinor, booking.currency)}\n` +
      (outstanding > 0
        ? `Balance outstanding: ${formatMoney(outstanding, booking.currency)}\n`
        : `Paid in full.\n`) +
      sign(input.studioName),
  };
}

export function projectUpdateEmail(input: {
  customerName: string;
  update: string;
  portalUrl: string;
  studioName: string;
}) {
  return {
    subject: 'An update on your project',
    text:
      `Hi ${input.customerName},\n\n` +
      `${input.update}\n\n` +
      `See your project: ${input.portalUrl}` +
      sign(input.studioName),
  };
}

export function previewsReadyEmail(input: {
  customerName: string;
  count: number;
  portalUrl: string;
  studioName: string;
}) {
  return {
    subject: 'Your previews are ready',
    text:
      `Hi ${input.customerName},\n\n` +
      `${input.count} ${input.count === 1 ? 'preview is' : 'previews are'} ready to look at ` +
      `in your portal.\n\n${input.portalUrl}` +
      sign(input.studioName),
  };
}

export function finalDeliveryEmail(input: {
  customerName: string;
  portalUrl: string;
  studioName: string;
}) {
  return {
    subject: 'Your finished work is ready',
    text:
      `Hi ${input.customerName},\n\n` +
      `Your project is complete and your full-resolution files are ready to download ` +
      `from your portal.\n\n${input.portalUrl}` +
      sign(input.studioName),
  };
}

/** Minimal, readable HTML from the plain-text body. No tracking, no images. */
export function textToHtml(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#111">$1</a>',
  );

  return (
    `<div style="font-family:ui-sans-serif,system-ui,sans-serif;font-size:15px;` +
    `line-height:1.6;color:#111;max-width:34rem">` +
    linked
      .split('\n\n')
      .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('') +
    `</div>`
  );
}
