import Link from 'next/link';
import { Prose } from '@/components/public/prose';
import { ProjectGrid } from '@/components/public/project-grid';
import { getFeaturedProjects } from '@/lib/queries/projects';
import type { PageSection } from '@/lib/database.types';

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

async function SelectedWork({ section }: { section: PageSection }) {
  const limit = typeof section.content.limit === 'number' ? section.content.limit : 4;
  const projects = await getFeaturedProjects(limit);
  const heading = str(section.content.heading, 'Selected Work');

  return (
    <section className="page section" aria-labelledby={`section-${section.id}`}>
      <div className="mb-[clamp(2rem,5vw,4rem)] flex flex-wrap items-baseline justify-between gap-4">
        <h2 id={`section-${section.id}`} className="t-h2">
          {heading}
        </h2>
        {section.content.link_label ? (
          <Link href="/projects" className="link-underline t-small">
            {str(section.content.link_label)}
          </Link>
        ) : null}
      </div>

      {projects.length > 0 ? (
        <ProjectGrid projects={projects} />
      ) : (
        <p className="t-body measure">
          No featured projects yet. Mark a project as featured in the admin and it will
          appear here.
        </p>
      )}
    </section>
  );
}

export async function SectionRenderer({ section }: { section: PageSection }) {
  const id = `section-${section.id}`;

  switch (section.section_type) {
    case 'intro':
      return (
        <section className="page section" aria-labelledby={id}>
          {section.content.eyebrow ? (
            <p className="t-meta mb-6">{str(section.content.eyebrow)}</p>
          ) : null}
          <h2 id={id} className="t-h1 max-w-[20ch]">
            {str(section.content.heading)}
          </h2>
          <Prose text={str(section.content.body)} className="t-body mt-8" />
        </section>
      );

    case 'selected_work':
      return <SelectedWork section={section} />;

    case 'about_preview':
      return (
        <section
          className="page section grid gap-[clamp(1.5rem,4vw,5rem)] md:grid-cols-[minmax(0,18ch)_minmax(0,1fr)]"
          aria-labelledby={id}
        >
          <h2 id={id} className="t-meta pt-2">
            {str(section.content.heading, 'Approach')}
          </h2>
          <div>
            <Prose text={str(section.content.body)} className="t-body" />
            {section.content.link_label ? (
              <Link href="/about" className="link-underline t-small mt-8 inline-block">
                {str(section.content.link_label)}
              </Link>
            ) : null}
          </div>
        </section>
      );

    case 'services': {
      const items = Array.isArray(section.content.items) ? section.content.items : [];
      if (items.length === 0) return null;
      return (
        <section
          className="page section grid gap-[clamp(1.5rem,4vw,5rem)] md:grid-cols-[minmax(0,18ch)_minmax(0,1fr)]"
          aria-labelledby={id}
        >
          <h2 id={id} className="t-meta pt-2">
            {str(section.content.heading, 'Disciplines')}
          </h2>
          <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => (
              <li key={index}>
                <h3 className="t-h3">{item.title}</h3>
                <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    case 'contact_cta':
      return (
        <section className="page section" aria-labelledby={id}>
          <div className="hairline pt-[clamp(2.5rem,6vw,5rem)]">
            <h2 id={id} className="t-h1 max-w-[16ch]">
              {str(section.content.heading, "Let's work")}
            </h2>
            <Prose text={str(section.content.body)} className="t-body mt-6" />
            <Link href="/contact" className="btn mt-10">
              {str(section.content.link_label, 'Get in touch')}
            </Link>
          </div>
        </section>
      );

    // These two lead their page, so their heading is the page's real <h1>
    // rather than a visually hidden one duplicated above it.
    case 'about_body':
      return (
        <section className="page section" aria-labelledby="main-heading">
          <h1 id="main-heading" className="t-h1 max-w-[16ch]">
            {str(section.content.heading, 'About')}
          </h1>
          <Prose text={str(section.content.body)} className="t-body mt-10" />
        </section>
      );

    case 'contact_body':
      return (
        <section className="page section pb-0" aria-labelledby="main-heading">
          <h1 id="main-heading" className="t-h1 max-w-[16ch]">
            {str(section.content.heading, 'Contact')}
          </h1>
          <Prose text={str(section.content.body)} className="t-body mt-8" />
        </section>
      );

    default:
      return null;
  }
}
