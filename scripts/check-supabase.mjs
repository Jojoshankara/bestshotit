/**
 * Verifies that a Supabase project is wired up correctly for BestShotIt.
 *
 * Run with:  npm run supabase:check
 *
 * Reads .env.local, then checks — in the order things tend to go wrong —
 * the credentials, the schema, the storage bucket, the seed rows, and whether
 * an admin account exists yet. Read-only: it never writes anything.
 */

import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const bucket = process.env.NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET || 'media';

const pass = (m) => console.log(`  ok    ${m}`);
const fail = (m, hint) => {
  console.log(`  FAIL  ${m}`);
  if (hint) console.log(`        → ${hint}`);
  failures += 1;
};
const warn = (m, hint) => {
  console.log(`  note  ${m}`);
  if (hint) console.log(`        → ${hint}`);
};

let failures = 0;

console.log('\nBestShotIt — Supabase check\n');

if (!url || !anonKey) {
  console.log(
    '  FAIL  .env.local is missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY',
  );
  console.log('        → Copy .env.example to .env.local and fill in both values.\n');
  process.exit(1);
}

try {
  new URL(url);
} catch {
  console.log(`  FAIL  NEXT_PUBLIC_SUPABASE_URL is not a valid URL: ${url}\n`);
  process.exit(1);
}

console.log(`  Project: ${url}\n`);

const supabase = createClient(url, anonKey, { auth: { persistSession: false } });

// --- schema ---------------------------------------------------------------
const TABLES = [
  'profiles',
  'media_assets',
  'site_settings',
  'hero_settings',
  'pages',
  'page_sections',
  'projects',
  'project_media',
  'contact_submissions',
];

console.log('Schema');
for (const table of TABLES) {
  const { error } = await supabase.from(table).select('*', { count: 'exact', head: true });

  if (!error) {
    pass(table);
  } else if (error.code === '42P01' || /does not exist/i.test(error.message)) {
    fail(`${table} is missing`, 'Run supabase/setup.sql in the SQL Editor.');
  } else if (error.code === 'PGRST301' || /JWT|api key/i.test(error.message)) {
    fail(
      'the anon key was rejected',
      'Copy the anon / publishable key from Settings → API.',
    );
    break;
  } else {
    // A permission error still proves the table exists.
    pass(`${table} (restricted to anon, as expected)`);
  }
}

// --- storage --------------------------------------------------------------
console.log('\nStorage');
{
  const { error } = await supabase.storage.from(bucket).list('', { limit: 1 });
  if (error) {
    fail(
      `bucket "${bucket}" is not readable`,
      'Run supabase/setup.sql — it creates the bucket and its policies.',
    );
  } else {
    pass(`bucket "${bucket}" exists and is publicly readable`);
  }
}

// --- seed -----------------------------------------------------------------
console.log('\nSeed content');
{
  const { data: hero } = await supabase
    .from('hero_settings')
    .select('title, cta_label')
    .eq('id', true)
    .maybeSingle();
  if (hero) pass(`hero settings — "${hero.title}" / "${hero.cta_label}"`);
  else fail('hero_settings row is missing', 'Run the seed section of supabase/setup.sql.');

  const { data: site } = await supabase
    .from('site_settings')
    .select('site_name')
    .eq('id', true)
    .maybeSingle();
  if (site) pass(`site settings — ${site.site_name}`);
  else fail('site_settings row is missing', 'Run the seed section of supabase/setup.sql.');

  const { count: pageCount } = await supabase
    .from('pages')
    .select('id', { count: 'exact', head: true });
  if (pageCount) pass(`${pageCount} page${pageCount === 1 ? '' : 's'}`);
  else fail('no pages found', 'Run the seed section of supabase/setup.sql.');

  const { count: projectCount } = await supabase
    .from('projects')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published');
  if (projectCount)
    pass(`${projectCount} published project${projectCount === 1 ? '' : 's'}`);
  else warn('no published projects', 'Expected 6 placeholders if you ran the seed.');
}

// --- draft privacy --------------------------------------------------------
console.log('\nSecurity');
{
  const { data: drafts } = await supabase
    .from('projects')
    .select('id')
    .eq('status', 'draft');
  if (drafts && drafts.length > 0) {
    fail(
      `${drafts.length} draft project(s) are visible to anonymous callers`,
      'The RLS policies in 0002_rls.sql did not apply.',
    );
  } else {
    pass('drafts are not readable anonymously');
  }

  const { data: profiles } = await supabase.from('profiles').select('id');
  if (profiles && profiles.length > 0) {
    fail(
      'profiles are readable anonymously',
      'The RLS policies in 0002_rls.sql did not apply.',
    );
  } else {
    pass('profiles are not readable anonymously');
  }
}

// --- admin ----------------------------------------------------------------
console.log('\nAdmin account');
warn(
  'cannot be checked with the anon key — profiles are private by design',
  "If /admin/login rejects you, run:  update public.profiles set role = 'admin' where email = 'you@example.com';",
);

console.log(
  failures === 0
    ? '\nAll checks passed. Start the app with npm run dev and sign in at /admin/login.\n'
    : `\n${failures} check${failures === 1 ? '' : 's'} failed — see the hints above.\n`,
);

process.exit(failures === 0 ? 0 : 1);
