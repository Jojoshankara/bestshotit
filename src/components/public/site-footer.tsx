import Link from 'next/link';
import { getSiteSettings } from '@/lib/queries/settings';

export async function SiteFooter() {
  const settings = await getSiteSettings();
  const items = settings.nav_items.filter((item) => item.visible);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t" style={{ borderColor: 'var(--border)' }}>
      <div className="page flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between md:py-16">
        <div>
          <p className="text-[0.9375rem] font-medium">{settings.wordmark}</p>
          {settings.footer_text && settings.footer_text !== settings.wordmark ? (
            <p className="t-small mt-2 max-w-xs" style={{ color: 'var(--text-muted)' }}>
              {settings.footer_text}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-8 sm:flex-row sm:gap-16">
          <nav aria-label="Footer">
            <p className="t-meta mb-3">Site</p>
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <Link
                    href={item.href}
                    className="link-underline t-small"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {settings.social_links.length > 0 ? (
            <div>
              <p className="t-meta mb-3">Elsewhere</p>
              <ul className="flex flex-col gap-2">
                {settings.social_links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="link-underline t-small"
                      style={{ color: 'var(--text-muted)' }}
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

      <div className="page pb-10">
        <p className="t-meta">
          © {year} {settings.site_name}
        </p>
      </div>
    </footer>
  );
}
