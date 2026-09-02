# BestShotIt

An editorial photography portfolio with a working admin area: persistent content
editing, real media uploads to object storage, dynamic project collection pages
and an animated entrance hero.

- **Public:** `/`, `/projects`, `/projects/[slug]`, `/about`, `/contact`
- **Admin:** `/admin/login`, `/admin`, `/admin/site`, `/admin/pages`,
  `/admin/projects`, `/admin/projects/new`, `/admin/projects/[id]`, `/admin/media`

---

## Stack

| Concern    | Choice                                                          |
| ---------- | --------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router, React 19, TypeScript strict)            |
| Styling    | Tailwind CSS v4 + a design-token layer in `src/app/globals.css` |
| Database   | Supabase Postgres, with row level security                      |
| Auth       | Supabase Auth (email + password) via `@supabase/ssr`            |
| Storage    | Supabase Storage (`media` bucket)                               |
| Validation | Zod, on every server action                                     |
| Theming    | `next-themes`, three-state Light / Dark / System                |
| Motion     | CSS transitions, all respecting `prefers-reduced-motion`        |

There is no second styling system, no second auth system and no client-side
state library. Uploaded media lives in object storage, never on the runtime
filesystem and never as base64 in the database.

---

## Running without Supabase

The app boots and renders a complete site with **no** environment variables set,
using the seeded defaults in `src/lib/defaults.ts` so the layout can be reviewed
immediately.

In that state it is explicit about what it is: `/projects` is labelled
"Preview content — Supabase is not connected yet", and every admin screen shows a
notice saying nothing can be saved. No control pretends to work.

```bash
npm install
npm run dev
```

---

## Full setup

### 1. Create the Supabase project

Create a project at [supabase.com](https://supabase.com), then from
**Settings → API** copy the **Project URL** and the **anon / publishable** key.

### 2. Configure the environment

```bash
cp .env.example .env.local
```

Fill in:

| Variable                            | Required | Purpose                                                                               |
| ----------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`          | yes      | Project URL, e.g. `https://abcd.supabase.co`                                          |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`     | yes      | Anon key. Safe in the browser — RLS is the protection                                 |
| `NEXT_PUBLIC_SITE_URL`              | yes      | Public origin, no trailing slash. Used for canonical URLs, Open Graph and the sitemap |
| `NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET` | no       | Defaults to `media`                                                                   |
| `SUPABASE_SERVICE_ROLE_KEY`         | no       | Not used at runtime. Only for one-off scripts you run yourself                        |

`.env.local` is git-ignored. `.env.example` contains names only and no values.

### 3. Run the migrations

Open **SQL Editor** in the Supabase dashboard, paste the whole of
`supabase/setup.sql` and press **Run**. That one file is the three migrations
concatenated, and it is idempotent — re-running it is safe.

If you would rather run them separately, they are:

1. `supabase/migrations/0001_schema.sql` — tables, indexes, triggers
2. `supabase/migrations/0002_rls.sql` — the `media` storage bucket and every RLS policy
3. `supabase/migrations/0003_seed.sql` — site settings, hero settings, pages, sections and six clearly-marked placeholder projects

With the Supabase CLI instead:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

`0002_rls.sql` creates the `media` bucket (public read, admin-only write) and its
storage policies, so there is nothing to click in the dashboard.

### 4. Create the first admin

Creating an admin is deliberately a two-step, out-of-band process. There is no
sign-up form, and no RLS policy lets a client grant itself the `admin` role.

**Step 1 — create the user.** In the Supabase dashboard go to
**Authentication → Users → Add user**, enter an email and a strong password, and
tick _Auto Confirm User_. A `profiles` row is created automatically by trigger,
with role `viewer`.

**Step 2 — promote them.** In the **SQL Editor**:

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

Then sign in at `/admin/login`. A signed-in account without the `admin` role is
rejected at the door and signed straight back out.

> No admin password is stored anywhere in this repository, and the service role
> key is never sent to the browser.

> **If the check reports `bucket "media" does not exist`:** create it in the
> dashboard — **Storage → New bucket**, name it `media`, enable **Public
> bucket**, Save. Some projects silently ignore a bucket inserted as SQL. The
> storage policies are installed separately and apply to the bucket however it
> was created.

### 5. Verify the wiring

```bash
npm run supabase:check
```

Read-only. It confirms the credentials work, every table and the `media` bucket
exist, the seed rows landed, and — importantly — that RLS is actually on, by
checking that an anonymous caller cannot read drafts or profiles. Each failure
prints the fix.

### 6. Run it

```bash
npm run dev
```

---

## Commands

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run check
```

`check` runs format check → lint → typecheck → production build, which is the
gate to use before deploying. Individual scripts: `lint`, `lint:fix`,
`typecheck`, `format`, `format:check`, `start`.

---

## Deploying

Any Node host that runs Next.js works. On Vercel:

1. Import the repository.
2. Add the four `NEXT_PUBLIC_*` variables from `.env.example` to the project's
   environment. Set `NEXT_PUBLIC_SITE_URL` to the production origin.
3. Deploy. Build command `npm run build`, output handled by the Next.js preset.
4. Add the deployed origin to **Authentication → URL Configuration → Redirect URLs**
   in Supabase.

Uploads go to Supabase Storage, so nothing depends on the serverless filesystem.

---

## How things work

### The entrance hero

`/` renders the landing page with a full-viewport overlay above it. The admin
chooses the media, poster, overlay opacity, focal point, transition duration and
whether it appears once per browser session or on every homepage load — and can
switch it off entirely.

Flash prevention is split deliberately:

- A tiny script in `<head>` (`INTRO_BOOT_SCRIPT`) reads `sessionStorage` and
  stamps `data-intro-seen` on `<html>`. It never touches an element React owns.
- A CSS rule in `globals.css` hides an already-seen once-per-session intro before
  first paint.
- React reaches the same conclusion on its first hydrated render and unmounts it.

Activating the CTA fades and masks the overlay away, releases the scroll lock and
moves focus to the revealed page's heading. Under `prefers-reduced-motion` the
transition collapses to ~120 ms and video is replaced by its poster.

### Theming

Three real states, not a toggle. `next-themes` writes the class before paint, so
there is no flash; `System` follows the OS live. The default for a first-time
visitor is an admin setting.

### Media uploads

The browser uploads straight to Supabase Storage over XHR — which is what makes a
genuine progress bar and cancellation possible — then a server action records the
asset. If that record fails, the uploaded object is deleted again, so the bucket
never accumulates files the library does not know about. Every file is validated
in the browser _and_ revalidated on the server.

Deleting an asset first checks everything that references it (project covers,
project collections, hero media, hero poster, logos, page sections) and refuses
while the list is non-empty. Removing an asset from a project collection only
detaches it; the file stays in the library.

### Security

- Every admin route is gated server-side in `src/app/admin/(protected)/layout.tsx`,
  not by client redirects. `src/proxy.ts` refreshes the session and does a first
  pass, but it is not treated as the authorization boundary.
- Every server action re-checks the admin role before it writes.
- RLS enforces the same rules at the database, so a crafted request with a valid
  anon key still gets nothing: draft projects and their collections are invisible
  to anyone who is not an admin.
- Storage policies allow public reads and admin-only writes and deletes.
- Admin-authored body copy is rendered as text nodes, never as HTML.
- Login and the contact form are rate-limited per IP (`src/lib/rate-limit.ts`).
  The limiter is per-instance; swap the store for Redis if you need a global one.
- `/admin` is `noindex` via both `robots.ts` and an `X-Robots-Tag` header.

---

## Project structure

```
supabase/migrations/     0001_schema.sql, 0002_rls.sql, 0003_seed.sql
src/
  app/
    layout.tsx           html/body, fonts, theme provider, intro boot script
    globals.css          design tokens, typography, layout primitives
    (site)/              public routes — /, /projects, /projects/[slug], /about, /contact
    admin/
      login/             unauthenticated
      (protected)/       server-gated: dashboard, site, pages, projects, media
    sitemap.ts robots.ts not-found.tsx error.tsx
  components/
    public/              header, footer, theme selector, intro hero, project grid…
    admin/               editors, uploader, media picker, save bar, dialogs
  lib/
    supabase/            browser, server and proxy clients
    queries/             typed reads: settings, pages, projects, media
    auth.ts defaults.ts env.ts media.ts validation.ts rate-limit.ts revalidate.ts
  actions/               server actions: auth, settings, pages, projects, media, contact
  proxy.ts               session refresh + first-pass admin gate
```

---

## Content model

`profiles` · `site_settings` (singleton) · `hero_settings` (singleton) · `pages` ·
`page_sections` · `media_assets` · `projects` · `project_media` ·
`contact_submissions`

Slugs are unique, foreign keys are explicit, `project_media.media_asset_id` uses
`on delete restrict` so a referenced asset cannot vanish from under a published
page, and `published_at` is maintained by trigger.

---

## Replacing the seed content

The six seeded projects use the category `Sample` and a description that says so.
From `/admin/projects` you can edit them in place or delete them. Nothing in the
seed claims a real client, award or testimonial.
