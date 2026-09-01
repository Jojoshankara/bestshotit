'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { loginSchema, fieldErrors } from '@/lib/validation';
import { clientKey, rateLimit } from '@/lib/rate-limit';
import { NOT_CONFIGURED_MESSAGE, failure, type ActionResult } from '@/lib/action-result';

export async function signIn(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Check the fields below.', fieldErrors(parsed.error));
  }

  // 8 attempts per 10 minutes per address.
  const limit = rateLimit(clientKey(await headers(), 'login'), 8, 10 * 60 * 1000);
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

  if (error || !data.user) {
    // Deliberately vague: do not confirm whether the address exists.
    return failure('Those credentials were not accepted.');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle<{ role: string }>();

  if (profile?.role !== 'admin') {
    await supabase.auth.signOut();
    return failure('This account does not have admin access.');
  }

  const target = input.next?.startsWith('/admin') ? input.next : '/admin';
  revalidatePath('/admin', 'layout');
  redirect(target);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/admin/login');
}
