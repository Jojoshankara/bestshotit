'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import { pageEditorSchema, fieldErrors } from '@/lib/validation';
import { revalidatePageBySlug } from '@/lib/revalidate';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

/**
 * Saves every section of a page in one round trip. Sections are matched by id,
 * so ordering and visibility changes land together with the copy edits.
 */
export async function savePageSections(input: unknown): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = pageEditorSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: page } = await supabase
    .from('pages')
    .select('id')
    .eq('slug', parsed.data.page_slug)
    .maybeSingle<{ id: string }>();

  if (!page) {
    return failure(
      'That page does not exist in the database yet. Run supabase/migrations/0003_seed.sql.',
    );
  }

  for (const section of parsed.data.sections) {
    const { error } = await supabase
      .from('page_sections')
      .update({
        content: section.content,
        sort_order: section.sort_order,
        is_visible: section.is_visible,
      })
      .eq('id', section.id)
      .eq('page_id', page.id);

    if (error) return failure(describeDbError(error));
  }

  revalidatePageBySlug(parsed.data.page_slug);
  return success('Page saved.');
}
