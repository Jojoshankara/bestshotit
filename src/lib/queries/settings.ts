import { cache } from 'react';
import { createStaticClient } from '@/lib/supabase/static';
import { DEFAULT_HERO_SETTINGS, DEFAULT_SITE_SETTINGS } from '@/lib/defaults';
import type { HeroSettings, MediaAsset, SiteSettings } from '@/lib/database.types';

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const supabase = createStaticClient();
  if (!supabase) return DEFAULT_SITE_SETTINGS;

  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle<SiteSettings>();

  if (error || !data) return DEFAULT_SITE_SETTINGS;
  return { ...DEFAULT_SITE_SETTINGS, ...data };
});

export type HeroSettingsWithAssets = HeroSettings & {
  hero_asset: MediaAsset | null;
  poster_asset: MediaAsset | null;
};

export const getHeroSettings = cache(async (): Promise<HeroSettingsWithAssets> => {
  const supabase = createStaticClient();
  const fallback: HeroSettingsWithAssets = {
    ...DEFAULT_HERO_SETTINGS,
    hero_asset: null,
    poster_asset: null,
  };
  if (!supabase) return fallback;

  const { data, error } = await supabase
    .from('hero_settings')
    .select(
      '*, hero_asset:media_assets!hero_settings_hero_asset_id_fkey(*), poster_asset:media_assets!hero_settings_poster_asset_id_fkey(*)',
    )
    .eq('id', true)
    .maybeSingle<HeroSettingsWithAssets>();

  if (error || !data) return fallback;
  return { ...fallback, ...data };
});

/** Resolves the two logo assets referenced by site settings, if any. */
export const getLogoAssets = cache(
  async (
    settings: SiteSettings,
  ): Promise<{ light: MediaAsset | null; dark: MediaAsset | null }> => {
    const ids = [settings.logo_light_asset_id, settings.logo_dark_asset_id].filter(
      (id): id is string => Boolean(id),
    );
    if (ids.length === 0) return { light: null, dark: null };

    const supabase = createStaticClient();
    if (!supabase) return { light: null, dark: null };

    const { data } = await supabase.from('media_assets').select('*').in('id', ids);
    const byId = new Map((data ?? []).map((a: MediaAsset) => [a.id, a]));
    return {
      light: settings.logo_light_asset_id
        ? (byId.get(settings.logo_light_asset_id) ?? null)
        : null,
      dark: settings.logo_dark_asset_id
        ? (byId.get(settings.logo_dark_asset_id) ?? null)
        : null,
    };
  },
);
