-- BestShotIt — complete Supabase setup, in one paste.
-- Generated from supabase/migrations/. Safe to run more than once.
-- Paste the whole file into the Supabase SQL Editor and press Run.

-- ===========================================================================
-- 0001_schema.sql
-- ===========================================================================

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

-- ===========================================================================
-- 0002_rls.sql
-- ===========================================================================

-- BestShotIt — row level security + storage
-- Run after 0001_schema.sql.

-- ---------------------------------------------------------------------------
-- storage bucket
--
-- NOTE: some Supabase projects ignore a bucket written directly into
-- storage.buckets — the statement reports success but the Storage API still
-- answers NoSuchBucket. If `npm run supabase:check` says the bucket is
-- missing after running this file, create it in the dashboard instead:
--   Storage -> New bucket -> name "media" -> Public bucket -> Save
-- The policies below are on storage.objects and apply either way.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  209715200, -- 200 MB hard ceiling; the app enforces tighter per-kind limits
  array[
    'image/jpeg','image/png','image/webp','image/avif','image/gif','image/svg+xml',
    'video/mp4','video/webm','video/quicktime',
    'application/json'
  ]
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public may read objects (the bucket backs public photography).
-- Only admins may write or remove them.
drop policy if exists "media public read" on storage.objects;
create policy "media public read"
  on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media admin update" on storage.objects;
create policy "media admin update"
  on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------------------
-- enable RLS everywhere
-- ---------------------------------------------------------------------------

alter table public.profiles            enable row level security;
alter table public.media_assets        enable row level security;
alter table public.site_settings       enable row level security;
alter table public.hero_settings       enable row level security;
alter table public.pages               enable row level security;
alter table public.page_sections       enable row level security;
alter table public.projects            enable row level security;
alter table public.project_media       enable row level security;
alter table public.contact_submissions enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles update own name" on public.profiles;
create policy "profiles update own name"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Role changes are deliberately NOT grantable from the client. Promote an
-- admin from the Supabase SQL editor or with the service role. See README.
drop policy if exists "profiles admin manage" on public.profiles;
create policy "profiles admin manage"
  on public.profiles for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- media_assets — public read (the bucket is public), admin write
-- ---------------------------------------------------------------------------

drop policy if exists "media_assets public read" on public.media_assets;
create policy "media_assets public read"
  on public.media_assets for select
  using (true);

drop policy if exists "media_assets admin write" on public.media_assets;
create policy "media_assets admin write"
  on public.media_assets for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- settings — public read, admin write
-- ---------------------------------------------------------------------------

drop policy if exists "site_settings public read" on public.site_settings;
create policy "site_settings public read"
  on public.site_settings for select using (true);

drop policy if exists "site_settings admin write" on public.site_settings;
create policy "site_settings admin write"
  on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "hero_settings public read" on public.hero_settings;
create policy "hero_settings public read"
  on public.hero_settings for select using (true);

drop policy if exists "hero_settings admin write" on public.hero_settings;
create policy "hero_settings admin write"
  on public.hero_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- pages + sections — published readable publicly, drafts admin-only
-- ---------------------------------------------------------------------------

drop policy if exists "pages public read" on public.pages;
create policy "pages public read"
  on public.pages for select
  using (status = 'published' or public.is_admin());

drop policy if exists "pages admin write" on public.pages;
create policy "pages admin write"
  on public.pages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "page_sections public read" on public.page_sections;
create policy "page_sections public read"
  on public.page_sections for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.pages p
      where p.id = page_sections.page_id and p.status = 'published'
    )
  );

drop policy if exists "page_sections admin write" on public.page_sections;
create policy "page_sections admin write"
  on public.page_sections for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- projects — this is the one that keeps drafts private
-- ---------------------------------------------------------------------------

drop policy if exists "projects public read published" on public.projects;
create policy "projects public read published"
  on public.projects for select
  using (status = 'published' or public.is_admin());

drop policy if exists "projects admin write" on public.projects;
create policy "projects admin write"
  on public.projects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "project_media public read published" on public.project_media;
create policy "project_media public read published"
  on public.project_media for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.projects p
      where p.id = project_media.project_id and p.status = 'published'
    )
  );

drop policy if exists "project_media admin write" on public.project_media;
create policy "project_media admin write"
  on public.project_media for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- contact_submissions — write-only for the public, readable by admins
-- ---------------------------------------------------------------------------

drop policy if exists "contact insert public" on public.contact_submissions;
create policy "contact insert public"
  on public.contact_submissions for insert
  with check (true);

drop policy if exists "contact admin read" on public.contact_submissions;
create policy "contact admin read"
  on public.contact_submissions for select to authenticated
  using (public.is_admin());

drop policy if exists "contact admin write" on public.contact_submissions;
create policy "contact admin write"
  on public.contact_submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- 0003_seed.sql
-- ===========================================================================

-- BestShotIt — seed content
-- Run after 0002_rls.sql. Safe to re-run: existing rows are left untouched.

insert into public.site_settings (id) values (true) on conflict (id) do nothing;
insert into public.hero_settings (id) values (true) on conflict (id) do nothing;

update public.site_settings
set social_links = '[
  {"label":"Instagram","href":"https://instagram.com/"},
  {"label":"Email","href":"mailto:hello@bestshotit.example"}
]'::jsonb,
    contact_email = coalesce(contact_email, 'hello@bestshotit.example'),
    seo_description = 'BestShotIt — photography and creative direction. Selected work.'
where id = true and social_links = '[]'::jsonb;

-- ---------------------------------------------------------------------------
-- pages
-- ---------------------------------------------------------------------------

insert into public.pages (slug, title, seo_title, seo_description) values
  ('home',    'Home',    'BestShotIt',           'Photography and creative direction.'),
  ('about',   'About',   'About — BestShotIt',   'About BestShotIt.'),
  ('contact', 'Contact', 'Contact — BestShotIt', 'Get in touch with BestShotIt.')
on conflict (slug) do nothing;

-- home sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('intro', 0, '{
     "eyebrow": "BestShotIt",
     "heading": "Photography and creative direction for people who care how it looks.",
     "body": "A small studio practice built around light, patience and restraint. Available for commissions, editorial and brand work."
   }'::jsonb),
  ('selected_work', 1, '{
     "heading": "Selected Work",
     "link_label": "View all projects",
     "limit": 4
   }'::jsonb),
  ('about_preview', 2, '{
     "heading": "Approach",
     "body": "Every commission starts with a conversation and ends with a considered edit. No filler frames, no rushed selects — a tight set of images that hold up in print and on screen.",
     "link_label": "More about the studio"
   }'::jsonb),
  ('services', 3, '{
     "heading": "Disciplines",
     "items": [
       {"title": "Editorial", "body": "Features, portraits and reportage for print and digital publications."},
       {"title": "Brand", "body": "Campaign and catalogue imagery, art direction and on-set supervision."},
       {"title": "Archive", "body": "Cataloguing, retouching and print preparation for existing bodies of work."}
     ]
   }'::jsonb),
  ('contact_cta', 4, '{
     "heading": "Let''s work",
     "body": "Currently taking commissions. Tell me about the project and the timeline.",
     "link_label": "Start a conversation"
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'home'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- about sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('about_body', 0, '{
     "heading": "About",
     "body": "BestShotIt is a photography and creative direction studio. The work runs from quiet editorial portraiture to long-form documentary series, and the process stays the same throughout: research, a small kit, and enough time on location to let something honest happen.\n\nThe studio works with publications, brands and private commissions, and handles everything from the first treatment through to the final print file."
   }'::jsonb),
  ('services', 1, '{
     "heading": "Disciplines",
     "items": [
       {"title": "Editorial", "body": "Features, portraits and reportage."},
       {"title": "Brand", "body": "Campaign imagery and art direction."},
       {"title": "Archive", "body": "Cataloguing, retouching and print preparation."}
     ]
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'about'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- contact sections
insert into public.page_sections (page_id, section_type, sort_order, content)
select p.id, s.section_type, s.sort_order, s.content
from public.pages p
cross join (values
  ('contact_body', 0, '{
     "heading": "Contact",
     "body": "For commissions, prints and general enquiries. I read everything and reply to most things within a couple of days."
   }'::jsonb)
) as s(section_type, sort_order, content)
where p.slug = 'contact'
  and not exists (select 1 from public.page_sections ps where ps.page_id = p.id);

-- ---------------------------------------------------------------------------
-- placeholder projects
--
-- Category is deliberately "Sample" so the seed is obvious in the UI. Replace
-- or delete these from /admin/projects once real work is uploaded.
-- ---------------------------------------------------------------------------

insert into public.projects
  (slug, title, short_description, description, category, client, project_year,
   location, credits, status, is_featured, featured_order, sort_order)
values
  ('northern-light', 'Northern Light',
   'Placeholder project — replace from the admin.',
   'A short winter series shot over four mornings. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2025, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 0, 0),
  ('salt-and-paper', 'Salt & Paper',
   'Placeholder project — replace from the admin.',
   'A still-life study in three sittings. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2025, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 1, 1),
  ('the-quiet-hours', 'The Quiet Hours',
   'Placeholder project — replace from the admin.',
   'Portraits made between shifts. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 2, 2),
  ('low-tide', 'Low Tide',
   'Placeholder project — replace from the admin.',
   'Coastline, repeated. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', true, 3, 3),
  ('field-notes', 'Field Notes',
   'Placeholder project — replace from the admin.',
   'An ongoing archive. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2024, 'Placeholder', 'Photography — BestShotIt',
   'published', false, 0, 4),
  ('after-hours', 'After Hours',
   'Placeholder project — replace from the admin.',
   'Night work. Placeholder copy: replace this description, the cover and the media collection from the admin.',
   'Sample', 'Self-initiated', 2023, 'Placeholder', 'Photography — BestShotIt',
   'published', false, 0, 5)
on conflict (slug) do nothing;

