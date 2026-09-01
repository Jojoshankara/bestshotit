'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { contactSchema, fieldErrors } from '@/lib/validation';
import { clientKey, rateLimit } from '@/lib/rate-limit';
import { describeDbError, failure, success, type ActionResult } from '@/lib/action-result';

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
