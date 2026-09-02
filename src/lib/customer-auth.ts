import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type { Profile } from '@/lib/database.types';

export type CustomerSession = { userId: string; email: string | null; profile: Profile };

/**
 * Resolves the signed-in customer, or null.
 *
 * Mirrors getAdminSession: validates the JWT with getUser() rather than
 * trusting the cookie payload. Admins are allowed through too, so the owner
 * can see a portal exactly as a client sees it.
 */
export const getCustomerSession = cache(async (): Promise<CustomerSession | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  if (!profile) return null;
  if (profile.role !== 'customer' && profile.role !== 'admin') return null;

  return { userId: user.id, email: user.email ?? null, profile };
});

export async function requireCustomerPage(nextPath = '/account'): Promise<CustomerSession> {
  const session = await getCustomerSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(nextPath)}`);
  return session;
}
