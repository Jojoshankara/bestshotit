import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type {
  Booking,
  BookingAddon,
  BookingService,
  Job,
  JobPreview,
  JobUpdate,
  Payment,
} from '@/lib/database.types';

export type CustomerJob = { job: Job; booking: Booking };

/**
 * Every read here is scoped by RLS to the signed-in customer, so an id swapped
 * in a URL returns nothing rather than someone else's project (§24).
 */
export async function listCustomerJobs(): Promise<CustomerJob[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: jobs } = await supabase
    .from('jobs')
    .select('*')
    .order('created_at', { ascending: false });

  if (!jobs?.length) return [];

  const { data: bookings } = await supabase
    .from('bookings')
    .select('*')
    .in(
      'id',
      (jobs as Job[]).map((j) => j.booking_id),
    );

  const byId = new Map((bookings ?? []).map((b) => [(b as Booking).id, b as Booking]));

  return (jobs as Job[])
    .map((job) => {
      const booking = byId.get(job.booking_id);
      return booking ? { job, booking } : null;
    })
    .filter((v): v is CustomerJob => v !== null);
}

export type CustomerJobDetail = CustomerJob & {
  services: BookingService[];
  addons: BookingAddon[];
  payments: Payment[];
  updates: JobUpdate[];
  previews: (JobPreview & { signedUrl: string | null })[];
};

export async function getCustomerJob(jobId: string): Promise<CustomerJobDetail | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: job } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .maybeSingle<Job>();

  // RLS already refused if this is not their job.
  if (!job) return null;

  const [bookingRes, servicesRes, addonsRes, paymentsRes, updatesRes, previewsRes] =
    await Promise.all([
      supabase.from('bookings').select('*').eq('id', job.booking_id).maybeSingle<Booking>(),
      supabase.from('booking_services').select('*').eq('booking_id', job.booking_id),
      supabase.from('booking_addons').select('*').eq('booking_id', job.booking_id),
      supabase
        .from('payments')
        .select('*')
        .eq('booking_id', job.booking_id)
        .order('created_at', { ascending: true }),
      supabase
        .from('job_updates')
        .select('*')
        .eq('job_id', job.id)
        .order('created_at', { ascending: false }),
      // Unpublished previews are filtered by RLS, not by this query.
      supabase
        .from('job_previews')
        .select('*')
        .eq('job_id', job.id)
        .order('sort_order', { ascending: true }),
    ]);

  if (!bookingRes.data) return null;

  const previews = await signPreviews((previewsRes.data ?? []) as JobPreview[]);

  return {
    job,
    booking: bookingRes.data,
    services: (servicesRes.data ?? []) as BookingService[],
    addons: (addonsRes.data ?? []) as BookingAddon[],
    payments: (paymentsRes.data ?? []) as Payment[],
    updates: (updatesRes.data ?? []) as JobUpdate[],
    previews,
  };
}

/**
 * Preview images live in the private bucket, whose storage policy grants read
 * only to admins. Customers therefore get short-lived signed URLs, minted here
 * *after* RLS has already proved the rows are theirs — the ownership check has
 * happened before any URL is created.
 */
export async function signPreviews(
  previews: JobPreview[],
): Promise<(JobPreview & { signedUrl: string | null })[]> {
  if (previews.length === 0) return [];

  const admin = createAdminClient();
  if (!admin) return previews.map((p) => ({ ...p, signedUrl: null }));

  return Promise.all(
    previews.map(async (preview) => {
      const { data } = await admin.storage
        .from(preview.storage_bucket)
        .createSignedUrl(preview.storage_path, 60 * 60); // one hour
      return { ...preview, signedUrl: data?.signedUrl ?? null };
    }),
  );
}
