-- BestShotIt — RLS for booking, payments and client projects
-- Run after 0004_booking_schema.sql. Idempotent.
--
-- Shape of the rules:
--   • Catalogue data (services, add-ons, availability, settings) is world
--     readable — the booking form needs it before anyone signs in.
--   • Everything customer-specific is readable only by that customer and by
--     admins. Customers never write to it; the app does, through server
--     actions that re-check authorisation.

-- ---------------------------------------------------------------------------
-- private bucket for client files
-- ---------------------------------------------------------------------------

-- Separate from the public `media` bucket. Inspiration uploads and unpublished
-- previews must never be world readable (§30).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-files',
  'client-files',
  false,
  52428800, -- 50 MB; the app enforces tighter per-file limits
  array[
    'image/jpeg','image/png','image/webp','image/avif','image/gif','image/heic',
    'video/mp4','video/webm','video/quicktime',
    'application/pdf'
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Admins have full control of the bucket.
drop policy if exists "client files admin all" on storage.objects;
create policy "client files admin all"
  on storage.objects for all to authenticated
  using (bucket_id = 'client-files' and public.is_admin())
  with check (bucket_id = 'client-files' and public.is_admin());

-- Anonymous visitors may WRITE inspiration files while submitting a
-- consultation, but only under the consultations/ prefix and never read back.
-- The bucket's size and MIME limits are the guardrails; the consultation
-- action rate-limits submissions.
--
-- Deliberately no public SELECT: customers reach their own files through
-- short-lived signed URLs minted server-side after an ownership check, which
-- is simpler to reason about than parsing paths inside a storage policy.
drop policy if exists "client files public insert" on storage.objects;
create policy "client files public insert"
  on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'client-files'
    and (storage.foldername(name))[1] = 'consultations'
  );

-- ---------------------------------------------------------------------------
-- ownership helpers
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so policies can call them without recursing into the
-- policies of the tables they read.
create or replace function public.owns_booking(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.bookings
    where id = target and customer_id = auth.uid()
  );
$$;

create or replace function public.owns_job(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.jobs
    where id = target and customer_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- catalogue — public read, admin write
-- ---------------------------------------------------------------------------

alter table public.services enable row level security;
alter table public.service_addons enable row level security;
alter table public.availability_days enable row level security;
alter table public.availability_blocks enable row level security;
alter table public.booking_settings enable row level security;

drop policy if exists "services public read" on public.services;
create policy "services public read"
  on public.services for select
  using (is_active or public.is_admin());

drop policy if exists "services admin write" on public.services;
create policy "services admin write"
  on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "addons public read" on public.service_addons;
create policy "addons public read"
  on public.service_addons for select
  using (is_active or public.is_admin());

drop policy if exists "addons admin write" on public.service_addons;
create policy "addons admin write"
  on public.service_addons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "availability public read" on public.availability_days;
create policy "availability public read"
  on public.availability_days for select using (true);

drop policy if exists "availability admin write" on public.availability_days;
create policy "availability admin write"
  on public.availability_days for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "blocks public read" on public.availability_blocks;
create policy "blocks public read"
  on public.availability_blocks for select using (true);

drop policy if exists "blocks admin write" on public.availability_blocks;
create policy "blocks admin write"
  on public.availability_blocks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking settings public read" on public.booking_settings;
create policy "booking settings public read"
  on public.booking_settings for select using (true);

drop policy if exists "booking settings admin write" on public.booking_settings;
create policy "booking settings admin write"
  on public.booking_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- consultations — write-only for the public, readable by admins
-- ---------------------------------------------------------------------------

alter table public.consultations enable row level security;
alter table public.consultation_files enable row level security;

drop policy if exists "consultations insert public" on public.consultations;
create policy "consultations insert public"
  on public.consultations for insert with check (true);

drop policy if exists "consultations admin read" on public.consultations;
create policy "consultations admin read"
  on public.consultations for select to authenticated
  using (public.is_admin());

drop policy if exists "consultations admin write" on public.consultations;
create policy "consultations admin write"
  on public.consultations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "consultation files insert public" on public.consultation_files;
create policy "consultation files insert public"
  on public.consultation_files for insert with check (true);

drop policy if exists "consultation files admin" on public.consultation_files;
create policy "consultation files admin"
  on public.consultation_files for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- bookings, line items and payments
-- ---------------------------------------------------------------------------

alter table public.bookings enable row level security;
alter table public.booking_services enable row level security;
alter table public.booking_addons enable row level security;
alter table public.payments enable row level security;

-- Customers read their own; only admins (and server actions acting as them)
-- write. A customer cannot alter their own price or status.
drop policy if exists "bookings owner read" on public.bookings;
create policy "bookings owner read"
  on public.bookings for select to authenticated
  using (public.is_admin() or customer_id = auth.uid());

drop policy if exists "bookings admin write" on public.bookings;
create policy "bookings admin write"
  on public.bookings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking services owner read" on public.booking_services;
create policy "booking services owner read"
  on public.booking_services for select to authenticated
  using (public.is_admin() or public.owns_booking(booking_id));

drop policy if exists "booking services admin write" on public.booking_services;
create policy "booking services admin write"
  on public.booking_services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking addons owner read" on public.booking_addons;
create policy "booking addons owner read"
  on public.booking_addons for select to authenticated
  using (public.is_admin() or public.owns_booking(booking_id));

drop policy if exists "booking addons admin write" on public.booking_addons;
create policy "booking addons admin write"
  on public.booking_addons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Payment rows are never written by a browser: only the Paystack webhook
-- handler and admin actions touch them, both server-side.
drop policy if exists "payments owner read" on public.payments;
create policy "payments owner read"
  on public.payments for select to authenticated
  using (public.is_admin() or public.owns_booking(booking_id));

drop policy if exists "payments admin write" on public.payments;
create policy "payments admin write"
  on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- jobs and everything hanging off them
-- ---------------------------------------------------------------------------

alter table public.jobs enable row level security;
alter table public.job_stages enable row level security;
alter table public.job_updates enable row level security;
alter table public.job_previews enable row level security;

drop policy if exists "jobs owner read" on public.jobs;
create policy "jobs owner read"
  on public.jobs for select to authenticated
  using (public.is_admin() or customer_id = auth.uid());

drop policy if exists "jobs admin write" on public.jobs;
create policy "jobs admin write"
  on public.jobs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "job stages owner read" on public.job_stages;
create policy "job stages owner read"
  on public.job_stages for select to authenticated
  using (public.is_admin() or public.owns_job(job_id));

drop policy if exists "job stages admin write" on public.job_stages;
create policy "job stages admin write"
  on public.job_stages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Internal notes stay internal: is_visible gates the customer's read.
drop policy if exists "job updates owner read" on public.job_updates;
create policy "job updates owner read"
  on public.job_updates for select to authenticated
  using (public.is_admin() or (is_visible and public.owns_job(job_id)));

drop policy if exists "job updates admin write" on public.job_updates;
create policy "job updates admin write"
  on public.job_updates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- An unpublished preview is invisible to the customer at the database level,
-- not merely hidden in the UI (§28).
drop policy if exists "job previews owner read" on public.job_previews;
create policy "job previews owner read"
  on public.job_previews for select to authenticated
  using (public.is_admin() or (is_published and public.owns_job(job_id)));

drop policy if exists "job previews admin write" on public.job_previews;
create policy "job previews admin write"
  on public.job_previews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
