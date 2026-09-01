'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import { heroSettingsSchema, siteSettingsSchema, fieldErrors } from '@/lib/validation';
import { revalidateSiteWide, revalidateHome } from '@/lib/revalidate';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

export async function saveSiteSettings(input: unknown): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = siteSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('site_settings').update(parsed.data).eq('id', true);

  if (error) return failure(describeDbError(error));

  revalidateSiteWide();
  return success('Site settings saved.');
}

export async function saveHeroSettings(input: unknown): Promise<ActionResult> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);

  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = heroSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  // A video hero without a poster leaves a blank frame while it buffers.
  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('hero_settings').update(parsed.data).eq('id', true);

  if (error) return failure(describeDbError(error));

  revalidateHome();
  return success('Entrance hero saved.');
}
