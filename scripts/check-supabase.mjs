/**
 * Verifies that a Supabase project is wired up correctly for BestShotIt.
 *
 * Run with:  npm run supabase:check
 *
 * Read-only — it never writes anything.
 *
 * Deliberately uses plain fetch rather than supabase-js, because the client
 * hides the two failures that matter most here:
 *   - a HEAD request (`head: true`) against a missing table returns 404 with an
 *     empty body, so the client reports no error at all;
 *   - `storage.list()` on a bucket that does not exist returns `[]` and HTTP
 *     200, which is indistinguishable from an empty bucket.
 * Both produced false "ok" results. Probing the REST and Storage endpoints
 * directly makes a missing schema impossible to mistake for a healthy one.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const bucket = process.env.NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET || 'media';

let failures = 0;

const pass = (m) => console.log(`  ok    ${m}`);
const fail = (m, hint) => {
  failures += 1;
  console.log(`  FAIL  ${m}`);
  if (hint) console.log(`        -> ${hint}`);
};
const skip = (m, hint) => {
  console.log(`  skip  ${m}`);
  if (hint) console.log(`        -> ${hint}`);
};
const note = (m, hint) => {
  console.log(`  note  ${m}`);
  if (hint) console.log(`        -> ${hint}`);
};

console.log('\nBestShotIt - Supabase check\n');

if (!url || !anonKey) {
  console.log('  FAIL  .env.local is missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY');
  console.log('        -> Copy .env.example to .env.local and fill in both values.\n');
  process.exit(1);
}

try {
  new URL(url);
} catch {
  console.log(`  FAIL  NEXT_PUBLIC_SUPABASE_URL is not a valid URL: ${url}\n`);
  process.exit(1);
}

const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };

/** GET (never HEAD) so PostgREST's JSON error body is actually readable. */
async function rest(path) {
  const response = await fetch(`${url}/rest/v1/${path}`, { headers });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

const MISSING_CODES = new Set(['PGRST205', 'PGRST202', '42P01']);
const AUTH_CODES = new Set(['PGRST301', '401', '42501']);

/** 'ok' | 'missing' | 'restricted' | 'unauthorized' | 'error' */
async function probeTable(table) {
  const { status, body } = await rest(`${table}?select=*&limit=1`);
  if (status >= 200 && status < 300) return { state: 'ok', rows: Array.isArray(body) ? body : [] };

  const code = body?.code ?? String(status);
  if (MISSING_CODES.has(code)) return { state: 'missing' };
  if (status === 401 || AUTH_CODES.has(code)) return { state: 'unauthorized', message: body?.message };
  if (status === 403) return { state: 'restricted' };
  return { state: 'error', message: body?.message ?? `HTTP ${status}` };
}

console.log(`  Project: ${url}\n`);

// --- schema ---------------------------------------------------------------
// The key is validated here rather than against /rest/v1/, which only accepts
// secret keys and so rejects a perfectly good publishable one.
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
const present = new Set();
const results = [];
let missingCount = 0;

for (const table of TABLES) {
  results.push([table, await probeTable(table)]);
}

// An invalid key fails every table the same way; say that once, plainly,
// instead of nine times as a schema problem.
if (results.every(([, r]) => r.state === 'unauthorized')) {
  console.log('  FAIL  the API key was rejected');
  console.log('        -> Copy the anon / publishable key from Settings -> API.\n');
  process.exit(1);
}

pass('API key accepted');

for (const [table, result] of results) {
  if (result.state === 'ok' || result.state === 'restricted') {
    present.add(table);
    pass(result.state === 'restricted' ? `${table} (exists, restricted to anon)` : table);
  } else if (result.state === 'missing') {
    missingCount += 1;
    fail(`${table} is missing`);
  } else {
    fail(`${table} could not be read: ${result.message}`);
  }
}

if (missingCount === TABLES.length) {
  console.log('\n        -> No tables exist yet. Run supabase/setup.sql in the SQL Editor.');
} else if (missingCount > 0) {
  console.log('\n        -> Re-run supabase/setup.sql; it is idempotent.');
}

// --- storage --------------------------------------------------------------
// Ask for the bucket itself. Listing objects in a missing bucket returns an
// empty array and HTTP 200, which proves nothing.
console.log('Storage');
{
  // Probed through the public object endpoint, not /storage/v1/bucket/<name>:
  // that one requires a secret key and answers a publishable key with
  // "Bucket not found" rather than a 401, which reads as a missing bucket.
  //
  // Asking for a key that cannot exist separates the two cases cleanly:
  //   NoSuchKey    -> the bucket is there and publicly readable
  //   NoSuchBucket -> the bucket really is missing
  const probe = `__bestshotit_probe_${Date.now()}__.bin`;
  const response = await fetch(`${url}/storage/v1/object/public/${bucket}/${probe}`);
  const body = await response.json().catch(() => null);
  const code = body?.code;

  if (code === 'NoSuchKey' || response.status === 404) {
    pass(`bucket "${bucket}" exists and is publicly readable`);
  } else if (code === 'NoSuchBucket') {
    fail(
      `bucket "${bucket}" does not exist`,
      'Run supabase/setup.sql, or create it in the dashboard: Storage -> New bucket -> "media" -> Public.',
    );
  } else if (response.ok) {
    // Vanishingly unlikely, but a 200 means the random key resolved.
    pass(`bucket "${bucket}" exists and is publicly readable`);
  } else {
    note(
      `bucket "${bucket}" could not be confirmed (${body?.message ?? `HTTP ${response.status}`})`,
      'Check Storage in the dashboard.',
    );
  }
}

// --- seed -----------------------------------------------------------------
console.log('\nSeed content');
if (!present.has('site_settings')) {
  skip('nothing to check until the schema exists');
} else {
  const site = await rest('site_settings?select=site_name&id=eq.true');
  if (site.body?.[0]) pass(`site settings - ${site.body[0].site_name}`);
  else fail('site_settings row is missing', 'Run the seed section of supabase/setup.sql.');

  const hero = await rest('hero_settings?select=title,cta_label&id=eq.true');
  if (hero.body?.[0]) pass(`hero settings - "${hero.body[0].title}" / "${hero.body[0].cta_label}"`);
  else fail('hero_settings row is missing', 'Run the seed section of supabase/setup.sql.');

  const pages = await rest('pages?select=slug');
  const pageCount = pages.body?.length ?? 0;
  if (pageCount > 0) pass(`${pageCount} page${pageCount === 1 ? '' : 's'}`);
  else fail('no pages found', 'Run the seed section of supabase/setup.sql.');

  const published = await rest('projects?select=id&status=eq.published');
  const projectCount = published.body?.length ?? 0;
  if (projectCount > 0) pass(`${projectCount} published project${projectCount === 1 ? '' : 's'}`);
  else note('no published projects', 'Expected 6 placeholders if you ran the seed.');
}

// --- RLS ------------------------------------------------------------------
// Only meaningful once the tables exist: "anon cannot read drafts" is trivially
// true of a table that is not there.
console.log('\nSecurity');
if (!present.has('projects') || !present.has('profiles')) {
  skip('RLS cannot be verified until the schema exists');
} else {
  const drafts = await rest('projects?select=id&status=eq.draft');
  if (drafts.body?.length > 0) {
    fail(`${drafts.body.length} draft project(s) are visible anonymously`, 'The policies in 0002_rls.sql did not apply.');
  } else {
    pass('drafts are not readable anonymously');
  }

  const profiles = await rest('profiles?select=id');
  if (profiles.body?.length > 0) {
    fail('profiles are readable anonymously', 'The policies in 0002_rls.sql did not apply.');
  } else {
    pass('profiles are not readable anonymously');
  }
}

// --- admin ----------------------------------------------------------------
console.log('\nAdmin account');
note(
  'cannot be checked with the anon key - profiles are private by design',
  "If /admin/login rejects you, run:  update public.profiles set role = 'admin' where email = 'you@example.com';",
);

console.log(
  failures === 0
    ? '\nAll checks passed. Start the app with npm run dev and sign in at /admin/login.\n'
    : `\n${failures} check${failures === 1 ? '' : 's'} failed - see the hints above.\n`,
);

process.exit(failures === 0 ? 0 : 1);
