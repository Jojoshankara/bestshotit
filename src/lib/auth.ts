import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type { Profile } from '@/lib/database.types';

export class NotAuthorizedError extends Error {
  constructor(message = 'You are not authorised to perform this action.') {
    super(message);
    this.name = 'NotAuthorizedError';
  }
}

export type AdminSession = { userId: string; email: string | null; profile: Profile };

/**
 * Resolves the signed-in admin, or null. Uses `getUser()` (which validates the
 * JWT against the auth server) rather than trusting the cookie payload.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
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

  if (!profile || profile.role !== 'admin') return null;

  return { userId: user.id, email: user.email ?? null, profile };
});

/** For pages and layouts: redirects to the login screen. */
export async function requireAdminPage(nextPath = '/admin'): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}

/** For server actions: throws, so the action can return a form error. */
export async function requireAdminAction(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new NotAuthorizedError();
  return session;
}

/** True when a user is signed in but lacks the admin role. */
export async function isSignedInNonAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const supabase = await createClient();
  if (!supabase) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const session = await getAdminSession();
  return session === null;
}
