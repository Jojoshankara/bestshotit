import { cache } from 'react';
import { createStaticClient } from '@/lib/supabase/static';
import { defaultPage } from '@/lib/defaults';
import type { PageSection, PageWithSections } from '@/lib/database.types';

export type KnownPageSlug = 'home' | 'about' | 'contact';

/**
 * Returns the page with its sections in save order. Falls back to the seeded
 * defaults when Supabase is unconfigured or the row is missing, so a fresh
 * checkout still renders a complete site.
 */
export const getPage = cache(async (slug: KnownPageSlug): Promise<PageWithSections> => {
  const supabase = createStaticClient();
  if (!supabase) return defaultPage(slug);

  const { data, error } = await supabase
    .from('pages')
    .select('*, sections:page_sections(*)')
    .eq('slug', slug)
    .maybeSingle<PageWithSections>();

  if (error || !data) return defaultPage(slug);

  const sections = [...(data.sections ?? [])].sort(
    (a: PageSection, b: PageSection) => a.sort_order - b.sort_order,
  );

  return { ...data, sections };
});

/** Only the sections an anonymous visitor should see. */
export function visibleSections(page: PageWithSections): PageSection[] {
  return page.sections.filter((s) => s.is_visible);
}

export function findSection(
  page: PageWithSections,
  type: PageSection['section_type'],
): PageSection | null {
  return page.sections.find((s) => s.section_type === type && s.is_visible) ?? null;
}
