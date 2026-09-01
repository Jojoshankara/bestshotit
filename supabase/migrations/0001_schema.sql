-- BestShotIt — core schema
-- Run this first. Idempotent where practical.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'viewer' check (role in ('admin', 'viewer')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Mirror new auth users into profiles. Role defaults to 'viewer'; promotion to
-- 'admin' is a deliberate manual step (see README).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- SECURITY DEFINER so RLS policies can call it without recursing into
-- profiles' own policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- media_assets
-- ---------------------------------------------------------------------------

create table if not exists public.media_assets (
  id                 uuid primary key default gen_random_uuid(),
  storage_bucket     text not null default 'media',
  storage_path       text not null,
  original_filename  text not null,
  mime_type          text not null,
  kind               text not null default 'image' check (kind in ('image', 'video', 'animation')),
  size_bytes         bigint not null default 0,
  width              integer,
  height             integer,
  aspect_ratio       numeric(10, 6),
  alt_text           text not null default '',
  caption            text,
  created_by         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint media_assets_bucket_path_key unique (storage_bucket, storage_path)
);

create index if not exists media_assets_created_at_idx on public.media_assets (created_at desc);
create index if not exists media_assets_kind_idx on public.media_assets (kind);

drop trigger if exists media_assets_set_updated_at on public.media_assets;
create trigger media_assets_set_updated_at
  before update on public.media_assets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- site_settings (singleton)
-- ---------------------------------------------------------------------------

create table if not exists public.site_settings (
  id                   boolean primary key default true check (id),
  site_name            text not null default 'BestShotIt',
  wordmark             text not null default 'BestShotIt',
  logo_light_asset_id  uuid references public.media_assets(id) on delete set null,
  logo_dark_asset_id   uuid references public.media_assets(id) on delete set null,
  default_theme        text not null default 'system' check (default_theme in ('light', 'dark', 'system')),
  nav_items            jsonb not null default
    '[{"label":"Home","href":"/","visible":true},
      {"label":"Projects","href":"/projects","visible":true},
      {"label":"About","href":"/about","visible":true},
      {"label":"Contact","href":"/contact","visible":true}]'::jsonb,
  social_links         jsonb not null default '[]'::jsonb,
  contact_email        text,
  contact_phone        text,
  footer_text          text not null default 'BestShotIt',
  seo_title            text not null default 'BestShotIt',
  seo_description      text not null default 'Selected work by BestShotIt.',
  contact_form_enabled boolean not null default true,
  updated_at           timestamptz not null default now()
);

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- hero_settings (singleton)
-- ---------------------------------------------------------------------------

create table if not exists public.hero_settings (
  id                  boolean primary key default true check (id),
  enabled             boolean not null default true,
  title               text not null default 'Welcome to BestShotIt',
  cta_label           text not null default 'Let''s Work',
  hero_asset_id       uuid references public.media_assets(id) on delete set null,
  poster_asset_id     uuid references public.media_assets(id) on delete set null,
  overlay_opacity     numeric(3, 2) not null default 0.35 check (overlay_opacity >= 0 and overlay_opacity <= 1),
  focal_x             numeric(5, 2) not null default 50 check (focal_x >= 0 and focal_x <= 100),
  focal_y             numeric(5, 2) not null default 50 check (focal_y >= 0 and focal_y <= 100),
  display_mode        text not null default 'once_per_session' check (display_mode in ('once_per_session', 'every_load')),
  transition_duration integer not null default 700 check (transition_duration between 300 and 1200),
  updated_at          timestamptz not null default now()
);

drop trigger if exists hero_settings_set_updated_at on public.hero_settings;
create trigger hero_settings_set_updated_at
  before update on public.hero_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- pages + page_sections
-- ---------------------------------------------------------------------------

create table if not exists public.pages (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null,
  status          text not null default 'published' check (status in ('draft', 'published')),
  seo_title       text,
  seo_description text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

drop trigger if exists pages_set_updated_at on public.pages;
create trigger pages_set_updated_at
  before update on public.pages
  for each row execute function public.set_updated_at();

create table if not exists public.page_sections (
  id           uuid primary key default gen_random_uuid(),
  page_id      uuid not null references public.pages(id) on delete cascade,
  section_type text not null,
  content      jsonb not null default '{}'::jsonb,
  sort_order   integer not null default 0,
  is_visible   boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists page_sections_page_order_idx
  on public.page_sections (page_id, sort_order);

drop trigger if exists page_sections_set_updated_at on public.page_sections;
create trigger page_sections_set_updated_at
  before update on public.page_sections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  title             text not null,
  short_description text,
  description       text,
  category          text,
  client            text,
  project_year      integer,
  credits           text,
  location          text,
  cover_asset_id    uuid references public.media_assets(id) on delete set null,
  is_featured       boolean not null default false,
  featured_order    integer not null default 0,
  sort_order        integer not null default 0,
  status            text not null default 'draft' check (status in ('draft', 'published')),
  seo_title         text,
  seo_description   text,
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists projects_status_sort_idx on public.projects (status, sort_order);
create index if not exists projects_featured_idx on public.projects (is_featured, featured_order);
create index if not exists projects_cover_idx on public.projects (cover_asset_id);

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- Keep published_at honest without the caller having to remember it.
create or replace function public.sync_published_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  elsif new.status = 'draft' then
    new.published_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists projects_sync_published_at on public.projects;
create trigger projects_sync_published_at
  before insert or update on public.projects
  for each row execute function public.sync_published_at();

-- ---------------------------------------------------------------------------
-- project_media
-- ---------------------------------------------------------------------------

create table if not exists public.project_media (
  id             uuid primary key default gen_random_uuid(),
  project_id     uuid not null references public.projects(id) on delete cascade,
  media_asset_id uuid not null references public.media_assets(id) on delete restrict,
  sort_order     integer not null default 0,
  alt_text       text,
  caption        text,
  display_mode   text not null default 'contained'
    check (display_mode in ('contained', 'wide', 'full_bleed', 'paired')),
  created_at     timestamptz not null default now(),
  constraint project_media_unique_asset unique (project_id, media_asset_id)
);

create index if not exists project_media_project_order_idx
  on public.project_media (project_id, sort_order);
create index if not exists project_media_asset_idx
  on public.project_media (media_asset_id);

-- ---------------------------------------------------------------------------
-- contact_submissions
-- ---------------------------------------------------------------------------

create table if not exists public.contact_submissions (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  message    text not null,
  source_ip  text,
  user_agent text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists contact_submissions_created_idx
  on public.contact_submissions (created_at desc);
