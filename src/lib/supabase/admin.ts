import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, serviceRoleKey } from '@/lib/env';

/**
 * Service-role client. Bypasses RLS entirely, so it is only ever used for
 * things a request-scoped client cannot do — creating a customer's auth user
 * and minting their one-time setup link.
 *
 * Server-only by construction: `server-only` makes importing this from a
 * client component a build error rather than a runtime leak of the key.
 */
export function createAdminClient() {
  const key = serviceRoleKey();
  if (!SUPABASE_URL || !key) return null;

  return createSupabaseClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function adminClientAvailable(): boolean {
  return Boolean(SUPABASE_URL && serviceRoleKey());
}
