import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/env';

/**
 * A session-less Supabase client for contexts that run without an HTTP
 * request: `generateStaticParams`, `sitemap.ts`, and anything else evaluated at
 * build time. Those cannot call `cookies()`, so the cookie-bound server client
 * throws there.
 *
 * It reads as an anonymous visitor, which is exactly right for both callers —
 * RLS limits it to published rows, so a draft can never leak into a static
 * param list or the sitemap.
 */
export function createStaticClient() {
  if (!isSupabaseConfigured()) return null;
  return createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
