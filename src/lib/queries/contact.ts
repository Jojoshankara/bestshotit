import { createClient } from '@/lib/supabase/server';
import type { ContactSubmission } from '@/lib/database.types';

export const ENQUIRY_PAGE_SIZE = 50;

export type EnquiryFilter = 'all' | 'unread';

export type EnquiryPage = {
  submissions: ContactSubmission[];
  total: number;
  page: number;
  pageSize: number;
};

/**
 * Reads are gated by the "contact admin read" RLS policy, so an
 * unauthenticated caller gets an empty list rather than an error.
 */
export async function listContactSubmissions(
  options: { filter?: EnquiryFilter; page?: number; pageSize?: number } = {},
): Promise<EnquiryPage> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(options.pageSize ?? ENQUIRY_PAGE_SIZE, 100);
  const empty: EnquiryPage = { submissions: [], total: 0, page, pageSize };

  const supabase = await createClient();
  if (!supabase) return empty;

  let query = supabase
    .from('contact_submissions')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (options.filter === 'unread') query = query.eq('is_read', false);

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query.range(from, from + pageSize - 1);

  if (error || !data) return empty;
  return {
    submissions: data as ContactSubmission[],
    total: count ?? data.length,
    page,
    pageSize,
  };
}

export async function getEnquiryCounts(): Promise<{ total: number; unread: number }> {
  const supabase = await createClient();
  if (!supabase) return { total: 0, unread: 0 };

  const [all, unread] = await Promise.all([
    supabase.from('contact_submissions').select('id', { count: 'exact', head: true }),
    supabase
      .from('contact_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false),
  ]);

  return { total: all.count ?? 0, unread: unread.count ?? 0 };
}
