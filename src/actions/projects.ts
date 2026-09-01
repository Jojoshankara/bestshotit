'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import { projectMediaSchema, projectSchema, fieldErrors } from '@/lib/validation';
import { revalidateProjects } from '@/lib/revalidate';
import type { Project } from '@/lib/database.types';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';

async function guard() {
  if (!isSupabaseConfigured()) throw new NotAuthorizedError(NOT_CONFIGURED_MESSAGE);
  return requireAdminAction();
}

/**
 * A published project with no cover renders as an empty tile on /projects, so
 * publishing is blocked unless the admin explicitly acknowledges it.
 */
function publishBlockers(input: {
  status: string;
  cover_asset_id: string | null;
}): string | null {
  if (input.status !== 'published') return null;
  if (!input.cover_asset_id) return 'This project has no cover image.';
  return null;
}

export async function createProject(
  input: unknown,
  options: { acknowledgePublishWarnings?: boolean } = {},
): Promise<ActionResult<{ id: string }>> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const blocker = publishBlockers(parsed.data);
  if (blocker && !options.acknowledgePublishWarnings) {
    return failure(`${blocker} Choose a cover, or confirm publishing without one.`);
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: last } = await supabase
    .from('projects')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number }>();

  const { data, error } = await supabase
    .from('projects')
    .insert({ ...parsed.data, sort_order: (last?.sort_order ?? -1) + 1 })
    .select('id, slug')
    .single<Pick<Project, 'id' | 'slug'>>();

  if (error || !data) {
    if (error?.code === '23505') {
      return failure('Check the fields below.', { slug: 'That slug is already in use.' });
    }
    return failure(describeDbError(error));
  }

  revalidateProjects([data.slug]);
  return success('Project created.', { id: data.id });
}

export async function updateProject(
  id: string,
  input: unknown,
  options: { acknowledgePublishWarnings?: boolean } = {},
): Promise<ActionResult<{ slug: string }>> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const blocker = publishBlockers(parsed.data);
  if (blocker && !options.acknowledgePublishWarnings) {
    return failure(`${blocker} Choose a cover, or confirm publishing without one.`);
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: existing } = await supabase
    .from('projects')
    .select('slug')
    .eq('id', id)
    .maybeSingle<{ slug: string }>();

  const { error } = await supabase.from('projects').update(parsed.data).eq('id', id);

  if (error) {
    if (error.code === '23505') {
      return failure('Check the fields below.', { slug: 'That slug is already in use.' });
    }
    return failure(describeDbError(error));
  }

  revalidateProjects([parsed.data.slug, existing?.slug]);

  const renamed = existing && existing.slug !== parsed.data.slug;
  return success(
    renamed
      ? `Saved. The public URL is now /projects/${parsed.data.slug} — the old address no longer resolves.`
      : 'Project saved.',
    { slug: parsed.data.slug },
  );
}

export async function setProjectStatus(
  id: string,
  status: 'draft' | 'published',
  options: { acknowledgePublishWarnings?: boolean } = {},
): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: project } = await supabase
    .from('projects')
    .select('slug, cover_asset_id')
    .eq('id', id)
    .maybeSingle<Pick<Project, 'slug' | 'cover_asset_id'>>();

  if (!project) return failure('That project no longer exists.');

  const blocker = publishBlockers({ status, cover_asset_id: project.cover_asset_id });
  if (blocker && !options.acknowledgePublishWarnings) {
    return failure(
      `${blocker} Add a cover before publishing, or confirm to publish anyway.`,
    );
  }

  const { error } = await supabase.from('projects').update({ status }).eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateProjects([project.slug]);
  return success(status === 'published' ? 'Project published.' : 'Project unpublished.');
}

export async function reorderProjects(orderedIds: string[]): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  for (const [index, id] of orderedIds.entries()) {
    const { error } = await supabase
      .from('projects')
      .update({ sort_order: index })
      .eq('id', id);
    if (error) return failure(describeDbError(error));
  }

  revalidateProjects();
  return success('Order saved.');
}

export async function deleteProject(id: string): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: project } = await supabase
    .from('projects')
    .select('slug')
    .eq('id', id)
    .maybeSingle<{ slug: string }>();

  // project_media cascades; the underlying media_assets rows are untouched.
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateProjects([project?.slug]);
  return success('Project deleted. Its media is still in the library.');
}

/**
 * Replaces a project's collection with exactly the items given, in order.
 * Removing an item here never deletes the underlying asset.
 */
export async function saveProjectMedia(input: unknown): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = projectMediaSchema.safeParse(input);
  if (!parsed.success) {
    return failure('The collection could not be saved.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { project_id, items } = parsed.data;

  const { data: project } = await supabase
    .from('projects')
    .select('slug')
    .eq('id', project_id)
    .maybeSingle<{ slug: string }>();

  if (!project) return failure('That project no longer exists.');

  // Upsert first, delete second. Supabase's client cannot open a transaction,
  // so doing it the other way round would wipe the collection if the write
  // failed halfway. This order can at worst leave a stale extra row.
  if (items.length > 0) {
    const { error } = await supabase.from('project_media').upsert(
      items.map((item, index) => ({
        project_id,
        media_asset_id: item.media_asset_id,
        sort_order: index,
        alt_text: item.alt_text,
        caption: item.caption,
        display_mode: item.display_mode,
      })),
      { onConflict: 'project_id,media_asset_id' },
    );
    if (error) return failure(describeDbError(error));
  }

  const keptIds = items.map((item) => item.media_asset_id);
  const removal = supabase.from('project_media').delete().eq('project_id', project_id);
  const { error: removeError } = await (keptIds.length > 0
    ? removal.not('media_asset_id', 'in', `(${keptIds.join(',')})`)
    : removal);

  if (removeError) return failure(describeDbError(removeError));

  revalidateProjects([project.slug]);
  return success('Collection saved.');
}
