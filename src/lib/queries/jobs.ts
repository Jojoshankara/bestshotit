import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { signPreviews } from '@/lib/queries/customer';
import type {
  Booking,
  BookingAddon,
  BookingService,
  Consultation,
  ConsultationFile,
  Job,
  JobPreview,
  JobUpdate,
  Payment,
  Profile,
} from '@/lib/database.types';

export type AdminBookingRow = Booking & { job_id: string | null };

export async function listBookings(): Promise<AdminBookingRow[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: bookings } = await supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (!bookings?.length) return [];

  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, booking_id')
    .in(
      'booking_id',
      (bookings as Booking[]).map((b) => b.id),
    );

  const jobByBooking = new Map(
    ((jobs ?? []) as { id: string; booking_id: string }[]).map((j) => [j.booking_id, j.id]),
  );

  return (bookings as Booking[]).map((b) => ({
    ...b,
    job_id: jobByBooking.get(b.id) ?? null,
  }));
}

export async function listJobs(): Promise<{ job: Job; booking: Booking }[]> {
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

  const byId = new Map(((bookings ?? []) as Booking[]).map((b) => [b.id, b]));

  return (jobs as Job[])
    .map((job) => {
      const booking = byId.get(job.booking_id);
      return booking ? { job, booking } : null;
    })
    .filter((v): v is { job: Job; booking: Booking } => v !== null);
}

export type AdminJobDetail = {
  job: Job;
  booking: Booking;
  consultation: Consultation | null;
  consultationFiles: (ConsultationFile & { signedUrl: string | null })[];
  services: BookingService[];
  addons: BookingAddon[];
  payments: Payment[];
  updates: JobUpdate[];
  previews: (JobPreview & { signedUrl: string | null })[];
};

export async function getAdminJob(jobId: string): Promise<AdminJobDetail | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: job } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .maybeSingle<Job>();
  if (!job) return null;

  const { data: booking } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', job.booking_id)
    .maybeSingle<Booking>();
  if (!booking) return null;

  const [consultationRes, servicesRes, addonsRes, paymentsRes, updatesRes, previewsRes] =
    await Promise.all([
      booking.consultation_id
        ? supabase
            .from('consultations')
            .select('*')
            .eq('id', booking.consultation_id)
            .maybeSingle<Consultation>()
        : Promise.resolve({ data: null }),
      supabase.from('booking_services').select('*').eq('booking_id', booking.id),
      supabase.from('booking_addons').select('*').eq('booking_id', booking.id),
      supabase.from('payments').select('*').eq('booking_id', booking.id),
      supabase
        .from('job_updates')
        .select('*')
        .eq('job_id', job.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('job_previews')
        .select('*')
        .eq('job_id', job.id)
        .order('sort_order', { ascending: true }),
    ]);

  const consultation = consultationRes.data as Consultation | null;

  let files: ConsultationFile[] = [];
  if (consultation) {
    const { data } = await supabase
      .from('consultation_files')
      .select('*')
      .eq('consultation_id', consultation.id);
    files = (data ?? []) as ConsultationFile[];
  }

  const [previews, consultationFiles] = await Promise.all([
    signPreviews((previewsRes.data ?? []) as JobPreview[]),
    signConsultationFiles(files),
  ]);

  return {
    job,
    booking,
    consultation,
    consultationFiles,
    services: (servicesRes.data ?? []) as BookingService[],
    addons: (addonsRes.data ?? []) as BookingAddon[],
    payments: (paymentsRes.data ?? []) as Payment[],
    updates: (updatesRes.data ?? []) as JobUpdate[],
    previews,
  };
}

async function signConsultationFiles(
  files: ConsultationFile[],
): Promise<(ConsultationFile & { signedUrl: string | null })[]> {
  if (files.length === 0) return [];
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const admin = createAdminClient();
  if (!admin) return files.map((f) => ({ ...f, signedUrl: null }));

  return Promise.all(
    files.map(async (file) => {
      const { data } = await admin.storage
        .from(file.storage_bucket)
        .createSignedUrl(file.storage_path, 60 * 60);
      return { ...file, signedUrl: data?.signedUrl ?? null };
    }),
  );
}

export async function listCustomers(): Promise<Profile[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'customer')
    .order('created_at', { ascending: false });
  return (data ?? []) as Profile[];
}

export type AdminBookingDetail = {
  booking: Booking;
  consultation: Consultation | null;
  consultationFiles: (ConsultationFile & { signedUrl: string | null })[];
  services: BookingService[];
  addons: BookingAddon[];
  payments: Payment[];
  jobId: string | null;
};

/**
 * Everything a customer submitted, for one booking.
 *
 * Deliberately keyed off the booking rather than the job: a job only exists
 * once payment clears, so reading through it left every pending request —
 * concept, inspiration images and all — invisible to the admin.
 */
export async function getAdminBooking(
  bookingId: string,
): Promise<AdminBookingDetail | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: booking } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle<Booking>();

  if (!booking) return null;

  const [consultationRes, servicesRes, addonsRes, paymentsRes, jobRes] = await Promise.all([
    booking.consultation_id
      ? supabase
          .from('consultations')
          .select('*')
          .eq('id', booking.consultation_id)
          .maybeSingle<Consultation>()
      : Promise.resolve({ data: null }),
    supabase.from('booking_services').select('*').eq('booking_id', booking.id),
    supabase.from('booking_addons').select('*').eq('booking_id', booking.id),
    supabase
      .from('payments')
      .select('*')
      .eq('booking_id', booking.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('jobs')
      .select('id')
      .eq('booking_id', booking.id)
      .maybeSingle<{ id: string }>(),
  ]);

  const consultation = consultationRes.data as Consultation | null;

  let files: ConsultationFile[] = [];
  if (consultation) {
    const { data } = await supabase
      .from('consultation_files')
      .select('*')
      .eq('consultation_id', consultation.id);
    files = (data ?? []) as ConsultationFile[];
  }

  return {
    booking,
    consultation,
    consultationFiles: await signConsultationFiles(files),
    services: (servicesRes.data ?? []) as BookingService[],
    addons: (addonsRes.data ?? []) as BookingAddon[],
    payments: (paymentsRes.data ?? []) as Payment[],
    jobId: jobRes.data?.id ?? null,
  };
}
