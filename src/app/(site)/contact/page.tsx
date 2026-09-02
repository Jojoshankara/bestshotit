import type { Metadata } from 'next';
import { SectionRenderer } from '@/components/public/section-renderer';
import { ContactForm } from '@/components/public/contact-form';
import { getPage, visibleSections } from '@/lib/queries/pages';
import { getSiteSettings } from '@/lib/queries/settings';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('contact');
  return {
    // An explicit seo_title is the finished title, so bypass the layout's
    // "%s — BestShotIt" template rather than appending the brand twice.
    title: page.seo_title ? { absolute: page.seo_title } : 'Contact',
    description: page.seo_description ?? undefined,
    alternates: { canonical: '/contact' },
  };
}

export default async function ContactPage() {
  const [page, settings] = await Promise.all([getPage('contact'), getSiteSettings()]);
  const sections = visibleSections(page);

  return (
    <main id="main" className="flex-1">
      {/* The lead section renders the page's <h1>; see SectionRenderer. */}
      {sections.length > 0 ? (
        sections.map((section) => <SectionRenderer key={section.id} section={section} />)
      ) : (
        <div className="page section pb-0">
          <h1 id="main-heading" className="t-h1">
            {page.title}
          </h1>
        </div>
      )}

      <div className="page section grid gap-[clamp(2rem,5vw,5rem)] md:grid-cols-[minmax(0,1fr)_minmax(0,20ch)]">
        {settings.contact_form_enabled ? (
          <ContactForm />
        ) : (
          <p className="t-body measure">
            The contact form is switched off. Use the details alongside to get in touch.
          </p>
        )}

        <div className="flex flex-col gap-6">
          {settings.contact_email ? (
            <div>
              <p className="t-meta">Email</p>
              <a
                href={`mailto:${settings.contact_email}`}
                className="link-underline t-small mt-1 inline-block"
              >
                {settings.contact_email}
              </a>
            </div>
          ) : null}

          {settings.contact_phone ? (
            <div>
              <p className="t-meta">Phone</p>
              <p className="t-small mt-1">{settings.contact_phone}</p>
            </div>
          ) : null}

          {settings.social_links.length > 0 ? (
            <div>
              <p className="t-meta">Elsewhere</p>
              <ul className="mt-1 flex flex-col gap-1">
                {settings.social_links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="link-underline t-small"
                      rel="noopener noreferrer me"
                      target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
