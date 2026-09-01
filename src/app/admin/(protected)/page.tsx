import Link from 'next/link';
import { SetupNotice } from '@/components/admin/setup-notice';
import { createClient } from '@/lib/supabase/server';
import { getMediaCounts } from '@/lib/queries/media';
import { isSupabaseConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';

type RecentProject = { title: string; slug: string; updated_at: string; status: string };
type Counts = {
  published: number;
  drafts: number;
  featured: number;
  media: number;
  recent: RecentProject[];
};

const EMPTY_COUNTS: Counts = { published: 0, drafts: 0, featured: 0, media: 0, recent: [] };

async function getCounts(): Promise<Counts> {
  const supabase = await createClient();
  if (!supabase) return EMPTY_COUNTS;

  const [published, drafts, featured, media, recent] = await Promise.all([
    supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published'),
    supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'draft'),
    supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('is_featured', true),
    getMediaCounts(),
    supabase
      .from('projects')
      .select('title, slug, updated_at, status')
      .order('updated_at', { ascending: false })
      .limit(5),
  ]);

  return {
    published: published.count ?? 0,
    drafts: drafts.count ?? 0,
    featured: featured.count ?? 0,
    media: media.total,
    recent: (recent.data ?? []) as RecentProject[],
  };
}

const QUICK_LINKS = [
  {
    href: '/admin/site',
    title: 'Site & Entrance Hero',
    body: 'Brand, navigation, theme default, SEO and the animated entrance.',
  },
  {
    href: '/admin/pages',
    title: 'Pages',
    body: 'Home, About and Contact copy, section order and visibility.',
  },
  {
    href: '/admin/projects',
    title: 'Projects',
    body: 'Create, order, publish and unpublish project collections.',
  },
  {
    href: '/admin/media',
    title: 'Media Library',
    body: 'Upload images and video, edit alt text, remove unused assets.',
  },
];

export default async function AdminDashboard() {
  const counts = isSupabaseConfigured() ? await getCounts() : EMPTY_COUNTS;

  const stats = [
    { label: 'Published projects', value: counts.published },
    { label: 'Drafts', value: counts.drafts },
    { label: 'Featured', value: counts.featured },
    { label: 'Media assets', value: counts.media },
  ];

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1">Dashboard</h1>

      <dl
        className="mt-10 grid grid-cols-2 gap-px border md:grid-cols-4"
        style={{ borderColor: 'var(--border)', background: 'var(--border)' }}
      >
        {stats.map((stat) => (
          <div key={stat.label} className="px-5 py-6" style={{ background: 'var(--bg)' }}>
            <dt className="t-meta">{stat.label}</dt>
            <dd className="mt-2 text-2xl font-medium tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div
        className="mt-12 grid gap-px border md:grid-cols-2"
        style={{ borderColor: 'var(--border)', background: 'var(--border)' }}
      >
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="group block px-6 py-7 transition-colors"
            style={{ background: 'var(--bg)' }}
          >
            <h2 className="t-h3 link-underline inline-block">{link.title}</h2>
            <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
              {link.body}
            </p>
          </Link>
        ))}
      </div>

      {counts.recent.length > 0 ? (
        <section className="mt-14">
          <h2 className="t-meta">Recently edited</h2>
          <ul className="mt-4 flex flex-col">
            {counts.recent.map((project) => (
              <li
                key={project.slug}
                className="flex flex-wrap items-baseline justify-between gap-3 border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="t-small">{project.title}</span>
                <span className="t-meta">
                  {project.status} · {new Date(project.updated_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
