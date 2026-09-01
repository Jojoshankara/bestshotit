import { Tabs } from '@/components/admin/tabs';
import { SetupNotice } from '@/components/admin/setup-notice';
import { HeroEditor } from '@/components/admin/hero-editor';
import { SiteSettingsEditor } from '@/components/admin/site-settings-editor';
import { getHeroSettings, getLogoAssets, getSiteSettings } from '@/lib/queries/settings';

export const dynamic = 'force-dynamic';

export default async function AdminSitePage() {
  const [settings, hero] = await Promise.all([getSiteSettings(), getHeroSettings()]);
  const logos = await getLogoAssets(settings);

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-10">Site & Entrance Hero</h1>

      <Tabs
        tabs={[
          {
            id: 'hero',
            label: 'Entrance hero',
            panel: <HeroEditor hero={hero} />,
          },
          {
            id: 'site',
            label: 'Site settings',
            panel: (
              <SiteSettingsEditor
                settings={settings}
                logoLight={logos.light}
                logoDark={logos.dark}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
