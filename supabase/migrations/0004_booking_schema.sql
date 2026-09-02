-- BestShotIt — booking, payments and client projects
-- Run after 0003_seed.sql. Idempotent where practical.
--
-- Naming note: `projects` (0001) is the PUBLIC PORTFOLIO. Client work booked
-- through the site lives in `jobs` below. They are deliberately separate — a
-- paid client shoot must never appear on the public projects index.
--
-- Money note: every amount is an integer in the currency's minor unit
-- (pesewas for GHS). Never floats — 0.1 + 0.2 problems have no place in an
-- invoice total.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- customer role
-- ---------------------------------------------------------------------------

-- Customers are auth users like admins, distinguished by role. 'viewer'
-- remains the default for anyone who signs up without being invited.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'viewer', 'customer'));

alter table public.profiles add column if not exists phone text;

-- ---------------------------------------------------------------------------
-- services and add-ons
-- ---------------------------------------------------------------------------

create table if not exists public.services (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  category       text not null default 'photography',
  description    text,
  price_minor    integer not null default 0 check (price_minor >= 0),
  currency       text not null default 'GHS',
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  cover_asset_id uuid references public.media_assets(id) on delete set null,
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists services_active_sort_idx on public.services (is_active, sort_order);
create index if not exists services_category_idx on public.services (category);

drop trigger if exists services_set_updated_at on public.services;
create trigger services_set_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

-- A null service_id means the add-on can be applied to any service.
create table if not exists public.service_addons (
  id          uuid primary key default gen_random_uuid(),
  service_id  uuid references public.services(id) on delete cascade,
  name        text not null,
  description text,
  price_minor integer not null default 0 check (price_minor >= 0),
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists service_addons_service_idx on public.service_addons (service_id, sort_order);

drop trigger if exists service_addons_set_updated_at on public.service_addons;
create trigger service_addons_set_updated_at
  before update on public.service_addons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- availability
-- ---------------------------------------------------------------------------

-- One row per explicitly managed date. A date with no row falls back to the
-- default in booking_settings, so the admin never has to fill a calendar.
create table if not exists public.availability_days (
  day               date primary key,
  status            text not null default 'available'
                      check (status in ('available', 'booked', 'not_working',
                                        'unavailable', 'break', 'premium_only')),
  note              text,
  -- Overrides the global premium fee for this date only.
  premium_fee_minor integer check (premium_fee_minor is null or premium_fee_minor >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists availability_days_status_idx on public.availability_days (status);

drop trigger if exists availability_days_set_updated_at on public.availability_days;
create trigger availability_days_set_updated_at
  before update on public.availability_days
  for each row execute function public.set_updated_at();

-- Ranges: holidays, long breaks, "closed until further notice" (ends_on null).
create table if not exists public.availability_blocks (
  id         uuid primary key default gen_random_uuid(),
  starts_on  date not null,
  ends_on    date,
  status     text not null default 'not_working'
               check (status in ('not_working', 'unavailable', 'break')),
  reason     text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint availability_blocks_range_valid
    check (ends_on is null or ends_on >= starts_on)
);

create index if not exists availability_blocks_range_idx on public.availability_blocks (starts_on, ends_on);

drop trigger if exists availability_blocks_set_updated_at on public.availability_blocks;
create trigger availability_blocks_set_updated_at
  before update on public.availability_blocks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- booking settings (singleton, mirrors site_settings' shape)
-- ---------------------------------------------------------------------------

create table if not exists public.booking_settings (
  id                    boolean primary key default true check (id),
  currency              text not null default 'GHS',
  deposit_percent       integer not null default 50
                          check (deposit_percent between 0 and 100),
  premium_fee_mode      text not null default 'fixed'
                          check (premium_fee_mode in ('fixed', 'percent')),
  premium_fee_value     integer not null default 0 check (premium_fee_value >= 0),
  premium_description   text not null default
    'This date carries a surcharge because it falls outside normal working days.',
  -- Dates with no availability_days row are treated as this status.
  default_day_status    text not null default 'available'
                          check (default_day_status in ('available', 'unavailable')),
  min_notice_days       integer not null default 2 check (min_notice_days >= 0),
  max_advance_days      integer not null default 365 check (max_advance_days > 0),
  -- Set to pause all bookings from a date onwards, indefinitely.
  bookings_paused_from  date,
  updated_at            timestamptz not null default now()
);

insert into public.booking_settings (id) values (true) on conflict (id) do nothing;

drop trigger if exists booking_settings_set_updated_at on public.booking_settings;
create trigger booking_settings_set_updated_at
  before update on public.booking_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- consultations
-- ---------------------------------------------------------------------------

-- The customer's own words and reference material, captured before a booking
-- exists. Kept verbatim — nothing here is ever machine-rewritten.
create table if not exists public.consultations (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  email        text not null,
  phone        text,
  project_date date,
  concept      text not null,
  status       text not null default 'new'
                 check (status in ('new', 'reviewed', 'converted', 'archived')),
  source_ip    text,
  user_agent   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists consultations_created_idx on public.consultations (created_at desc);
create index if not exists consultations_email_idx on public.consultations (lower(email));
create index if not exists consultations_status_idx on public.consultations (status);

drop trigger if exists consultations_set_updated_at on public.consultations;
create trigger consultations_set_updated_at
  before update on public.consultations
  for each row execute function public.set_updated_at();

-- Inspiration uploads. These live in the PRIVATE bucket (see 0005), never the
-- public `media` bucket that backs the portfolio.
create table if not exists public.consultation_files (
  id              uuid primary key default gen_random_uuid(),
  consultation_id uuid not null references public.consultations(id) on delete cascade,
  storage_bucket  text not null default 'client-files',
  storage_path    text not null,
  original_filename text not null,
  mime_type       text not null,
  size_bytes      integer not null check (size_bytes >= 0),
  created_at      timestamptz not null default now()
);

create index if not exists consultation_files_consultation_idx
  on public.consultation_files (consultation_id);

-- ---------------------------------------------------------------------------
-- bookings
-- ---------------------------------------------------------------------------

create table if not exists public.bookings (
  id                     uuid primary key default gen_random_uuid(),
  reference              text not null unique,
  consultation_id        uuid references public.consultations(id) on delete set null,
  customer_id            uuid references public.profiles(id) on delete set null,
  -- Contact details are copied here so a booking is readable even before an
  -- account exists, and stays correct if the profile is later edited.
  customer_name          text not null,
  customer_email         text not null,
  customer_phone         text,
  event_date             date not null,
  status                 text not null default 'pending'
                           check (status in ('pending', 'confirmed', 'paid',
                                             'partially_paid', 'completed', 'cancelled')),
  currency               text not null default 'GHS',
  subtotal_minor         integer not null default 0 check (subtotal_minor >= 0),
  premium_fee_minor      integer not null default 0 check (premium_fee_minor >= 0),
  total_minor            integer not null default 0 check (total_minor >= 0),
  deposit_required_minor integer not null default 0 check (deposit_required_minor >= 0),
  amount_paid_minor      integer not null default 0 check (amount_paid_minor >= 0),
  is_premium             boolean not null default false,
  admin_notes            text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_event_date_idx on public.bookings (event_date);
create index if not exists bookings_customer_idx on public.bookings (customer_id);
create index if not exists bookings_email_idx on public.bookings (lower(customer_email));

-- Double-booking protection at the only level that actually holds (§34).
-- Application checks can race; a unique index cannot. Cancelled and still
-- pending bookings do not hold the date.
create unique index if not exists bookings_one_per_active_date_idx
  on public.bookings (event_date)
  where status in ('confirmed', 'paid', 'partially_paid', 'completed');

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- Line items snapshot their name and price. Editing a service's price later
-- must never silently rewrite what a customer already agreed to pay.
create table if not exists public.booking_services (
  id               uuid primary key default gen_random_uuid(),
  booking_id       uuid not null references public.bookings(id) on delete cascade,
  service_id       uuid references public.services(id) on delete set null,
  name_snapshot    text not null,
  price_minor      integer not null check (price_minor >= 0),
  quantity         integer not null default 1 check (quantity > 0),
  created_at       timestamptz not null default now()
);

create index if not exists booking_services_booking_idx on public.booking_services (booking_id);

create table if not exists public.booking_addons (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings(id) on delete cascade,
  addon_id      uuid references public.service_addons(id) on delete set null,
  name_snapshot text not null,
  price_minor   integer not null check (price_minor >= 0),
  quantity      integer not null default 1 check (quantity > 0),
  created_at    timestamptz not null default now()
);

create index if not exists booking_addons_booking_idx on public.booking_addons (booking_id);

-- ---------------------------------------------------------------------------
-- payments (Paystack)
-- ---------------------------------------------------------------------------

create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null references public.bookings(id) on delete cascade,
  provider            text not null default 'paystack'
                        check (provider in ('paystack', 'manual', 'dev')),
  -- Paystack's reference. Unique per provider so a replayed webhook cannot
  -- credit the same payment twice.
  provider_reference  text,
  kind                text not null default 'full'
                        check (kind in ('deposit', 'balance', 'full')),
  status              text not null default 'pending'
                        check (status in ('pending', 'success', 'failed', 'abandoned')),
  amount_minor        integer not null check (amount_minor >= 0),
  currency            text not null default 'GHS',
  paid_at             timestamptz,
  -- Verbatim provider payload, for reconciling a disputed charge later.
  provider_payload    jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create unique index if not exists payments_provider_reference_idx
  on public.payments (provider, provider_reference)
  where provider_reference is not null;

create index if not exists payments_booking_idx on public.payments (booking_id);
create index if not exists payments_status_idx on public.payments (status);

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- jobs — the client-facing project behind a confirmed booking
-- ---------------------------------------------------------------------------

create table if not exists public.jobs (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null unique references public.bookings(id) on delete cascade,
  customer_id  uuid references public.profiles(id) on delete set null,
  title        text not null,
  status       text not null default 'booking_confirmed'
                 check (status in ('consultation', 'booking_pending', 'booking_confirmed',
                                   'payment_pending', 'payment_completed', 'scheduled',
                                   'shoot_completed', 'editing', 'review', 'revisions',
                                   'finalizing', 'completed', 'delivered', 'cancelled')),
  -- Set by the admin when the finished work is ready. Null until then.
  delivery_url text,
  delivered_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists jobs_customer_idx on public.jobs (customer_id);
create index if not exists jobs_status_idx on public.jobs (status);

drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

-- Explicit stage completion (§17), independent of the headline status so the
-- admin can tick off work without advancing the customer-visible stage.
create table if not exists public.job_stages (
  id           uuid primary key default gen_random_uuid(),
  job_id       uuid not null references public.jobs(id) on delete cascade,
  stage        text not null,
  is_complete  boolean not null default false,
  completed_at timestamptz,
  sort_order   integer not null default 0,
  unique (job_id, stage)
);

create index if not exists job_stages_job_idx on public.job_stages (job_id, sort_order);

create table if not exists public.job_updates (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  body        text not null,
  -- Lets the admin keep an internal note without showing it to the customer.
  is_visible  boolean not null default true,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists job_updates_job_idx on public.job_updates (job_id, created_at desc);

-- Preview images live in the private bucket and are invisible to the customer
-- until published (§28).
create table if not exists public.job_previews (
  id                uuid primary key default gen_random_uuid(),
  job_id            uuid not null references public.jobs(id) on delete cascade,
  storage_bucket    text not null default 'client-files',
  storage_path      text not null,
  original_filename text,
  mime_type         text,
  size_bytes        integer check (size_bytes is null or size_bytes >= 0),
  caption           text,
  is_published      boolean not null default false,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists job_previews_job_order_idx on public.job_previews (job_id, sort_order);
create index if not exists job_previews_published_idx on public.job_previews (job_id, is_published);

drop trigger if exists job_previews_set_updated_at on public.job_previews;
create trigger job_previews_set_updated_at
  before update on public.job_previews
  for each row execute function public.set_updated_at();
