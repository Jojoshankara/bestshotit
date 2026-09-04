'use server';

import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdminAction, NotAuthorizedError } from '@/lib/auth';
import {
  NOT_CONFIGURED_MESSAGE,
  describeDbError,
  failure,
  success,
  type ActionResult,
} from '@/lib/action-result';
import {
  sendFinalDeliveryEmail,
  sendPreviewsReadyEmail,
  sendProjectUpdateEmail,
} from '@/lib/email';
import type { Booking, BookingStatus, Job, JobStatus } from '@/lib/database.types';

/** Customer contact details for a job, for the notification emails. */
async function jobRecipient(
  jobId: string,
): Promise<{ email: string; name: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: job } = await supabase
    .from('jobs')
    .select('booking_id')
    .eq('id', jobId)
    .maybeSingle<Pick<Job, 'booking_id'>>();
  if (!job) return null;

  const { data: booking } = await supabase
    .from('bookings')
    .select('customer_email, customer_name')
    .eq('id', job.booking_id)
    .maybeSingle<Pick<Booking, 'customer_email' | 'customer_name'>>();

  return booking ? { email: booking.customer_email, name: booking.customer_name } : null;
}

async function guard(): Promise<ActionResult | null> {
  if (!isSupabaseConfigured()) return failure(NOT_CONFIGURED_MESSAGE);
  try {
    await requireAdminAction();
  } catch (error) {
    if (error instanceof NotAuthorizedError) return failure(error.message);
    throw error;
  }
  return null;
}

export async function setJobStatus(
  jobId: string,
  status: JobStatus,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  // Reaching a delivered state stamps the date once; going back does not
  // erase the record of when it first shipped.
  const patch: Record<string, unknown> = { status };
  if (status === 'delivered') patch.delivered_at = new Date().toISOString();

  const { error } = await supabase.from('jobs').update(patch).eq('id', jobId);
  if (error) return failure(describeDbError(error));

  return success('Project status updated.');
}

export async function setBookingStatus(
  bookingId: string,
  status: BookingStatus,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('bookings').update({ status }).eq('id', bookingId);
  if (error) {
    // The partial unique index refuses a second live booking on one date.
    if (error.code === '23505') {
      return failure('Another booking already holds that date. Cancel it first.');
    }
    return failure(describeDbError(error));
  }

  return success('Booking status updated.');
}

export async function setDeliveryUrl(jobId: string, url: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const trimmed = url.trim();
  if (trimmed && !/^https:\/\/\S+$/i.test(trimmed)) {
    return failure('Enter a full https:// link, or leave it empty.', {
      delivery_url: 'Must start with https://',
    });
  }

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('jobs')
    .update({ delivery_url: trimmed || null })
    .eq('id', jobId);

  if (error) return failure(describeDbError(error));

  // Only announce a link being added, never one being cleared.
  if (trimmed) {
    const recipient = await jobRecipient(jobId);
    if (recipient) {
      await sendFinalDeliveryEmail({
        to: recipient.email,
        customerName: recipient.name,
        jobId,
      });
    }
  }

  return success(trimmed ? 'Delivery link saved.' : 'Delivery link removed.');
}

export async function addJobUpdate(
  jobId: string,
  body: string,
  isVisible: boolean,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const text = body.trim();
  if (text.length < 2) return failure('Write an update first.', { body: 'Required.' });

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('job_updates')
    .insert({ job_id: jobId, body: text, is_visible: isVisible });

  if (error) return failure(describeDbError(error));

  // An internal note is not something to email the customer about.
  if (isVisible) {
    const recipient = await jobRecipient(jobId);
    if (recipient) {
      await sendProjectUpdateEmail({
        to: recipient.email,
        customerName: recipient.name,
        update: text,
        jobId,
      });
    }
  }

  return success(isVisible ? 'Update posted to the customer.' : 'Internal note saved.');
}

export async function deleteJobUpdate(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase.from('job_updates').delete().eq('id', id);
  if (error) return failure(describeDbError(error));
  return success('Update removed.');
}

export async function addJobPreview(
  jobId: string,
  file: {
    storage_path: string;
    original_filename: string;
    mime_type: string;
    size_bytes: number;
  },
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { count } = await supabase
    .from('job_previews')
    .select('id', { count: 'exact', head: true })
    .eq('job_id', jobId);

  // Previews start unpublished: uploading is not the same as showing the
  // customer, and a half-finished set must never appear in their portal.
  const { error } = await supabase.from('job_previews').insert({
    job_id: jobId,
    storage_path: file.storage_path,
    original_filename: file.original_filename,
    mime_type: file.mime_type,
    size_bytes: file.size_bytes,
    is_published: false,
    sort_order: count ?? 0,
  });

  if (error) return failure(describeDbError(error));
  return success('Preview added. Publish it when you are ready.');
}

export async function setPreviewPublished(
  id: string,
  isPublished: boolean,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('job_previews')
    .update({ is_published: isPublished })
    .eq('id', id);

  if (error) return failure(describeDbError(error));
  return success(isPublished ? 'Preview published.' : 'Preview hidden.');
}

export async function publishAllPreviews(jobId: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('job_previews')
    .update({ is_published: true })
    .eq('job_id', jobId)
    .eq('is_published', false);

  if (error) return failure(describeDbError(error));

  const { count } = await supabase
    .from('job_previews')
    .select('id', { count: 'exact', head: true })
    .eq('job_id', jobId)
    .eq('is_published', true);

  const recipient = await jobRecipient(jobId);
  if (recipient && (count ?? 0) > 0) {
    await sendPreviewsReadyEmail({
      to: recipient.email,
      customerName: recipient.name,
      count: count ?? 0,
      jobId,
    });
  }

  return success('All previews published.');
}

export async function deletePreview(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { data: preview } = await supabase
    .from('job_previews')
    .select('storage_bucket, storage_path')
    .eq('id', id)
    .maybeSingle<{ storage_bucket: string; storage_path: string }>();

  const { error } = await supabase.from('job_previews').delete().eq('id', id);
  if (error) return failure(describeDbError(error));

  // Remove the object too, so deleted previews do not sit in storage
  // indefinitely. A failure here is not worth failing the request over.
  if (preview) {
    const { error: storageError } = await supabase.storage
      .from(preview.storage_bucket)
      .remove([preview.storage_path]);
    if (storageError) console.error('preview object not removed', storageError);
  }

  return success('Preview deleted.');
}

export async function saveAdminNotes(
  bookingId: string,
  notes: string,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return denied;

  const supabase = await createClient();
  if (!supabase) return failure(NOT_CONFIGURED_MESSAGE);

  const { error } = await supabase
    .from('bookings')
    .update({ admin_notes: notes.trim() || null })
    .eq('id', bookingId);

  if (error) return failure(describeDbError(error));
  return success('Notes saved.');
}
