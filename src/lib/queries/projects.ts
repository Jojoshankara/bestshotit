import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { createStaticClient } from '@/lib/supabase/static';
import { DEFAULT_PROJECTS } from '@/lib/defaults';
import type {
  Project,
  ProjectDetail,
  ProjectMediaItem,
  ProjectWithCover,
} from '@/lib/database.types';

const COVER_JOIN = 'cover:media_assets!projects_cover_asset_id_fkey(*)';
const MEDIA_JOIN =
  'media:project_media(*, asset:media_assets!project_media_media_asset_id_fkey(*))';

/** Published projects, in the admin's saved order. */
export const getPublishedProjects = cache(async (): Promise<ProjectWithCover[]> => {
  const supabase = createStaticClient();
  // No database attached: fall back to the same placeholders the seed inserts.
  if (!supabase) return DEFAULT_PROJECTS;

  const { data, error } = await supabase
    .from('projects')
    .select(`*, ${COVER_JOIN}`)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data as ProjectWithCover[];
});

/** Featured projects for the homepage, in the admin's featured order. */
export const getFeaturedProjects = cache(async (limit = 4): Promise<ProjectWithCover[]> => {
  const supabase = createStaticClient();
  if (!supabase) return DEFAULT_PROJECTS.filter((p) => p.is_featured).slice(0, limit);

  const { data, error } = await supabase
    .from('projects')
    .select(`*, ${COVER_JOIN}`)
    .eq('status', 'published')
    .eq('is_featured', true)
    .order('featured_order', { ascending: true })
    .limit(Math.max(1, Math.min(limit, 12)));

  if (error || !data) return [];
  return data as ProjectWithCover[];
});

/**
 * A single project with its ordered collection.
 *
 * `includeDrafts` is only ever passed by an authenticated admin preview — RLS
 * enforces the same rule server-side, so a forged request still gets nothing.
 */
export const getProjectBySlug = cache(
  async (slug: string, includeDrafts = false): Promise<ProjectDetail | null> => {
    // Drafts need the admin's session for RLS to return them. The public
    // path deliberately avoids cookies() so the page can still be cached.
    const supabase = includeDrafts ? await createClient() : createStaticClient();
    if (!supabase) {
      const fallback = DEFAULT_PROJECTS.find((p) => p.slug === slug);
      return fallback ? { ...fallback, media: [] } : null;
    }

    let query = supabase
      .from('projects')
      .select(`*, ${COVER_JOIN}, ${MEDIA_JOIN}`)
      .eq('slug', slug);

    if (!includeDrafts) query = query.eq('status', 'published');

    const { data, error } = await query.maybeSingle<ProjectDetail>();
    if (error || !data) return null;

    const media = [...(data.media ?? [])]
      .filter((m): m is ProjectMediaItem => Boolean(m.asset))
      .sort((a, b) => a.sort_order - b.sort_order);

    return { ...data, media };
  },
);

/**
 * Published slugs for build-time callers (generateStaticParams, sitemap).
 * Uses the session-less client because those run without an HTTP request.
 */
export async function getPublishedProjectsStatic(): Promise<
  Pick<Project, 'slug' | 'updated_at'>[]
> {
  const supabase = createStaticClient();
  if (!supabase) return DEFAULT_PROJECTS.map((p) => ({ slug: p.slug, updated_at: p.updated_at }));

  const { data, error } = await supabase
    .from('projects')
    .select('slug, updated_at')
    .eq('status', 'published')
    .order('sort_order', { ascending: true });

  if (error || !data) return [];
  return data;
}

export type ProjectNeighbours = {
  previous: Pick<Project, 'slug' | 'title'> | null;
  next: Pick<Project, 'slug' | 'title'> | null;
};

/** Previous/next within the published list, matching the /projects order. */
export const getProjectNeighbours = cache(
  async (slug: string): Promise<ProjectNeighbours> => {
    const published = await getPublishedProjects();
    const index = published.findIndex((p) => p.slug === slug);
    if (index === -1) return { previous: null, next: null };

    const pick = (p: ProjectWithCover | undefined) =>
      p ? { slug: p.slug, title: p.title } : null;

    return {
      previous: pick(published[index - 1]),
      next: pick(published[index + 1]),
    };
  },
);

/** Every project, drafts included. Admin-only — guarded by RLS and by the caller. */
export async function getAllProjectsForAdmin(): Promise<ProjectWithCover[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('projects')
    .select(`*, ${COVER_JOIN}`)
    .order('sort_order', { ascending: true })
    .order('updated_at', { ascending: false });

  if (error || !data) return [];
  return data as ProjectWithCover[];
}

export async function getProjectByIdForAdmin(id: string): Promise<ProjectDetail | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('projects')
    .select(`*, ${COVER_JOIN}, ${MEDIA_JOIN}`)
    .eq('id', id)
    .maybeSingle<ProjectDetail>();

  if (error || !data) return null;

  const media = [...(data.media ?? [])]
    .filter((m): m is ProjectMediaItem => Boolean(m.asset))
    .sort((a, b) => a.sort_order - b.sort_order);

  return { ...data, media };
}
