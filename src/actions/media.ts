'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, MEDIA_BUCKET } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import { mediaAssetMetadataSchema, mediaRecordSchema, fieldErrors } from '@/lib/validation';
import { kindFromMime } from '@/lib/media';
import { getAssetUsage, usageCount, type AssetUsage } from '@/lib/queries/media';
import { revalidateSiteWide } from '@/lib/revalidate';
import type { MediaAsset } from '@/lib/database.types';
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
 * Records an object that has already landed in storage.
 *
 * The browser uploads directly (so it can show progress and be cancelled), then
 * calls this. If the row cannot be written we delete the uploaded object again
 * rather than leaving it orphaned in the bucket.
 */
export async function createMediaRecord(input: unknown): Promise<ActionResult<MediaAsset>> {
  let session;
  try {
    session = await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = mediaRecordSchema.safeParse(input);
  if (!parsed.success) {
    return failure('That file could not be accepted.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { storage_path, mime_type, width, height } = parsed.data;

  // Confirm the object really exists before we advertise it in the library.
  const folder = storage_path.split('/').slice(0, -1).join('/');
  const filename = storage_path.split('/').pop() ?? '';
  const { data: listed } = await supabase.storage
    .from(MEDIA_BUCKET)
    .list(folder, { search: filename, limit: 1 });

  if (!listed || listed.length === 0) {
    return failure('The upload did not complete. Please try again.');
  }

  const aspect_ratio = width && height ? Number((width / height).toFixed(6)) : null;

  const { data, error } = await supabase
    .from('media_assets')
    .insert({
      storage_bucket: MEDIA_BUCKET,
      storage_path,
      original_filename: parsed.data.original_filename,
      mime_type,
      kind: kindFromMime(mime_type),
      size_bytes: parsed.data.size_bytes,
      width,
      height,
      aspect_ratio,
      alt_text: parsed.data.alt_text,
      created_by: session.userId,
    })
    .select('*')
    .single<MediaAsset>();

  if (error || !data) {
    // Clean up so a failed insert does not leave a billable orphan.
    await supabase.storage.from(MEDIA_BUCKET).remove([storage_path]);
    return failure(describeDbError(error));
  }

  return success('Upload complete.', data);
}

/** Called by the uploader when a transfer is cancelled or fails part-way. */
export async function discardUploadedObject(storagePath: string): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  await supabase.storage.from(MEDIA_BUCKET).remove([storagePath]);
  return success('Cleaned up.');
}

export async function updateMediaMetadata(input: unknown): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const parsed = mediaAssetMetadataSchema.safeParse(input);
  if (!parsed.success) {
    return failure('Some fields need attention.', fieldErrors(parsed.error));
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { id, ...fields } = parsed.data;
  const { error } = await supabase.from('media_assets').update(fields).eq('id', id);
  if (error) return failure(describeDbError(error));

  revalidateSiteWide();
  return success('Asset details saved.');
}

/**
 * Deletes an asset. Refuses while anything still references it — the caller is
 * expected to have shown the usage list first.
 */
export async function deleteMediaAsset(id: string): Promise<ActionResult> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const usage = await getAssetUsage(id);
  if (usageCount(usage) > 0) {
    return failure(
      'This asset is still in use. Remove it from the places listed before deleting it.',
    );
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: asset } = await supabase
    .from('media_assets')
    .select('storage_bucket, storage_path')
    .eq('id', id)
    .maybeSingle<Pick<MediaAsset, 'storage_bucket' | 'storage_path'>>();

  if (!asset) return failure('That asset no longer exists.');

  // Row first: if the object removal fails we would rather keep a recoverable
  // object than a row pointing at nothing.
  const { error } = await supabase.from('media_assets').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  const { error: storageError } = await supabase.storage
    .from(asset.storage_bucket || MEDIA_BUCKET)
    .remove([asset.storage_path]);

  revalidateSiteWide();

  if (storageError) {
    return success(
      'Asset removed from the library. The stored file could not be deleted and may need clearing manually.',
    );
  }

  return success('Asset deleted.');
}

/** Powers the "where is this used?" dialog before a delete. */
export async function fetchAssetUsage(id: string): Promise<ActionResult<AssetUsage>> {
  try {
    await guard();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }

  const usage = await getAssetUsage(id);
  return success('Usage loaded.', usage);
}
