import { IntroHero } from '@/components/public/intro-hero';
import { SectionRenderer } from '@/components/public/section-renderer';
import { getHeroSettings } from '@/lib/queries/settings';
import { getPage, visibleSections } from '@/lib/queries/pages';

export const revalidate = 60;

export default async function HomePage() {
  const [hero, page] = await Promise.all([getHeroSettings(), getPage('home')]);
  const sections = visibleSections(page);

  return (
    <>
      {hero.enabled ? <IntroHero hero={hero} /> : null}

      <main id="main" className="flex-1">
        <h1 id="main-heading" className="sr-only">
          {page.title === 'Home' ? 'BestShotIt' : page.title}
        </h1>

        {sections.length > 0 ? (
          sections.map((section) => <SectionRenderer key={section.id} section={section} />)
        ) : (
          <div className="page section">
            <p className="t-body measure">
              This page has no visible sections yet. Add or unhide one from the admin.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
