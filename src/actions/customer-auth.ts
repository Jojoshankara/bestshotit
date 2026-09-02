'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { loginSchema, fieldErrors } from '@/lib/validation';
import { clientKey, rateLimit } from '@/lib/rate-limit';
import { NOT_CONFIGURED_MESSAGE, failure, type ActionResult } from '@/lib/action-result';

/**
 * Customer sign-in. Separate entry point from the admin's, but the same
 * safeguards: rate limited, and deliberately vague on failure so it cannot be
 * used to discover which addresses have accounts.
 */
export async function signInCustomer(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return failure('Check the fields below.', fieldErrors(parsed.error));

  const limit = rateLimit(clientKey(await headers(), 'customer-login'), 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return failure(
      `Too many sign-in attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
    );
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) return failure('Those credentials were not accepted.');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle<{ role: string }>();

  if (profile?.role !== 'customer' && profile?.role !== 'admin') {
    await supabase.auth.signOut();
    return failure('This account does not have a client portal.');
  }

  // Only ever redirect within the portal, so `next` cannot be used as an
  // open redirect to another site.
  const target = input.next?.startsWith('/account') ? input.next : '/account';
  revalidatePath('/account', 'layout');
  redirect(target);
}

export async function signOutCustomer(): Promise<void> {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/account/login');
}
