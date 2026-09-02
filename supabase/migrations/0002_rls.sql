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
