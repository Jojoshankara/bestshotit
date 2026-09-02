'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { contactSchema, fieldErrors } from '@/lib/validation';
import { clientKey, rateLimit } from '@/lib/rate-limit';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

/**
 * Persists an enquiry to contact_submissions. If Supabase is not connected the
 * form says so plainly rather than showing a success state it cannot back up.
 */
export async function submitContactForm(input: unknown): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Please check the form.', fieldErrors(parsed.error));
  }

  // Honeypot filled in — accept silently so bots learn nothing.
  if (parsed.data.website) return success('Thank you — your message has been sent.');

  if (!isSupabaseConfigured()) {
    return failure(
      'The message could not be sent because no mail backend is connected yet. Please email directly instead.',
    );
  }

  const requestHeaders = await headers();
  const limit = rateLimit(clientKey(requestHeaders, 'contact'), 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return failure('Too many messages sent. Please try again later.');
  }

  const supabase = await createClient();
  if (!supabase)
    return failure('The message could not be sent. Please email directly instead.');

  const { error } = await supabase.from('contact_submissions').insert({
    name: parsed.data.name,
    email: parsed.data.email,
    message: parsed.data.message,
    source_ip: requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
    user_agent: requestHeaders.get('user-agent')?.slice(0, 300) ?? null,
  });

  if (error) return failure(describeDbError(error));

  return success('Thank you — your message has been sent.');
}

/* --------------------------------------------------------------------------
 * Admin side of the inbox.
 *
 * Server Functions are reachable by direct POST, not only through the UI, so
 * each of these re-checks the admin session itself rather than relying on the
 * /admin layout gate. RLS is the second line of defence.
 * ----------------------------------------------------------------------- */

/** Shared preamble: configured, and signed in as an admin. */
async function requireConfiguredAdmin(): Promise<ActionResult | null> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);
  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }
  return null;
}

export async function setSubmissionRead(
  id: string,
  isRead: boolean,
): Promise<ActionResult> {
  const denied = await requireConfiguredAdmin();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('contact_submissions')
    .update({ is_read: isRead })
    .eq('id', id);

  if (error) return failure(describeDbError(error));
  return success(isRead ? 'Marked as read.' : 'Marked as unread.');
}

export async function markAllSubmissionsRead(): Promise<ActionResult> {
  const denied = await requireConfiguredAdmin();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('contact_submissions')
    .update({ is_read: true })
    .eq('is_read', false);

  if (error) return failure(describeDbError(error));
  return success('All enquiries marked as read.');
}

export async function deleteSubmission(id: string): Promise<ActionResult> {
  const denied = await requireConfiguredAdmin();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('contact_submissions').delete().eq('id', id);

  if (error) return failure(describeDbError(error));
  return success('Enquiry deleted.');
}
