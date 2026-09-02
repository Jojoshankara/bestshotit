import type { Metadata } from 'next';
import { SectionRenderer } from '@/components/public/section-renderer';
import { getPage, visibleSections } from '@/lib/queries/pages';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('about');
  return {
    // An explicit seo_title is the finished title, so bypass the layout's
    // "%s — BestShotIt" template rather than appending the brand twice.
    title: page.seo_title ? { absolute: page.seo_title } : 'About',
    description: page.seo_description ?? undefined,
    alternates: { canonical: '/about' },
  };
}

export default async function AboutPage() {
  const page = await getPage('about');
  const sections = visibleSections(page);

  return (
    <main id="main" className="flex-1">
      {/* The lead section renders the page's <h1>; see SectionRenderer. */}
      {sections.length > 0 ? (
        sections.map((section) => <SectionRenderer key={section.id} section={section} />)
      ) : (
        <div className="page section">
          <h1 id="main-heading" className="t-h1">
            {page.title}
          </h1>
          <p className="t-body measure mt-5">This page has no visible sections yet.</p>
        </div>
      )}
    </main>
  );
}
