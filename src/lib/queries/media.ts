import { createClient } from '@/lib/supabase/server';
import type { MediaAsset, MediaKind } from '@/lib/database.types';

export const MEDIA_PAGE_SIZE = 36;

export type MediaQuery = {
  kind?: MediaKind | 'all';
  search?: string;
  page?: number;
  pageSize?: number;
};

export type MediaPage = {
  assets: MediaAsset[];
  total: number;
  page: number;
  pageSize: number;
};

export async function listMedia(options: MediaQuery = {}): Promise<MediaPage> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(options.pageSize ?? MEDIA_PAGE_SIZE, 100);
  const empty: MediaPage = { assets: [], total: 0, page, pageSize };

  const supabase = await createClient();
  if (!supabase) return empty;

  let query = supabase
    .from('media_assets')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (options.kind && options.kind !== 'all') query = query.eq('kind', options.kind);

  if (options.search?.trim()) {
    // Escape PostgREST's `or` separators before interpolating user input.
    const term = options.search.trim().replace(/[,()*]/g, ' ');
    query = query.or(`original_filename.ilike.%${term}%,alt_text.ilike.%${term}%`);
  }

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query.range(from, from + pageSize - 1);

  if (error || !data) return empty;
  return { assets: data as MediaAsset[], total: count ?? data.length, page, pageSize };
}

export async function getMediaAsset(id: string): Promise<MediaAsset | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from('media_assets')
    .select('*')
    .eq('id', id)
    .maybeSingle<MediaAsset>();
  return data ?? null;
}

export type AssetUsage = {
  projectCovers: { id: string; title: string }[];
  projectCollections: { id: string; title: string }[];
  heroFields: string[];
  logoFields: string[];
  sectionImages: string[];
};

export function usageCount(usage: AssetUsage): number {
  return (
    usage.projectCovers.length +
    usage.projectCollections.length +
    usage.heroFields.length +
    usage.logoFields.length +
    usage.sectionImages.length
  );
}

/**
 * Everything that currently points at an asset. Deletion is refused while this
 * is non-empty, so a published page can never lose its image silently.
 */
export async function getAssetUsage(assetId: string): Promise<AssetUsage> {
  const usage: AssetUsage = {
    projectCovers: [],
    projectCollections: [],
    heroFields: [],
    logoFields: [],
    sectionImages: [],
  };

  const supabase = await createClient();
  if (!supabase) return usage;

  const [covers, collection, hero, site, sections] = await Promise.all([
    supabase.from('projects').select('id, title').eq('cover_asset_id', assetId),
    supabase
      .from('project_media')
      .select('project:projects!project_media_project_id_fkey(id, title)')
      .eq('media_asset_id', assetId),
    supabase
      .from('hero_settings')
      .select('hero_asset_id, poster_asset_id')
      .eq('id', true)
      .maybeSingle<{ hero_asset_id: string | null; poster_asset_id: string | null }>(),
    supabase
      .from('site_settings')
      .select('logo_light_asset_id, logo_dark_asset_id')
      .eq('id', true)
      .maybeSingle<{
        logo_light_asset_id: string | null;
        logo_dark_asset_id: string | null;
      }>(),
    supabase.from('page_sections').select('id, section_type, content'),
  ]);

  usage.projectCovers = (covers.data ?? []) as { id: string; title: string }[];

  type CollectionRow = { project: { id: string; title: string } | null };
  const seen = new Set<string>();
  for (const row of (collection.data ?? []) as unknown as CollectionRow[]) {
    if (row.project && !seen.has(row.project.id)) {
      seen.add(row.project.id);
      usage.projectCollections.push(row.project);
    }
  }

  if (hero.data?.hero_asset_id === assetId) usage.heroFields.push('Entrance hero media');
  if (hero.data?.poster_asset_id === assetId) usage.heroFields.push('Entrance hero poster');
  if (site.data?.logo_light_asset_id === assetId) usage.logoFields.push('Light-mode logo');
  if (site.data?.logo_dark_asset_id === assetId) usage.logoFields.push('Dark-mode logo');

  type SectionRow = { id: string; section_type: string; content: Record<string, unknown> };
  for (const row of (sections.data ?? []) as SectionRow[]) {
    if (row.content?.image_asset_id === assetId) usage.sectionImages.push(row.section_type);
  }

  return usage;
}

export async function getMediaCounts(): Promise<{ total: number }> {
  const supabase = await createClient();
  if (!supabase) return { total: 0 };
  const { count } = await supabase
    .from('media_assets')
    .select('id', { count: 'exact', head: true });
  return { total: count ?? 0 };
}
