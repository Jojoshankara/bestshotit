import Link from 'next/link';
import { NavLink } from '@/components/public/nav-link';
import { MobileMenu } from '@/components/public/mobile-menu';
import { ThemeSelector } from '@/components/public/theme-selector';
import { getLogoAssets, getSiteSettings } from '@/lib/queries/settings';
import { hasBookableServices } from '@/lib/queries/services';
import { publicUrl } from '@/lib/media';

export async function SiteHeader() {
  const settings = await getSiteSettings();
  const logos = await getLogoAssets(settings);
  // Publishing the first service in the admin is what puts this button on the
  // site; hiding the last one takes it away again.
  const bookable = await hasBookableServices();
  const items = settings.nav_items.filter((item) => item.visible);

  const lightLogo = publicUrl(logos.light);
  const darkLogo = publicUrl(logos.dark);

  return (
    <header className="relative z-30 border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="page flex h-[4.5rem] items-center justify-between gap-6 md:h-[5.25rem]">
        <Link
          href="/"
          className="inline-flex items-center"
          aria-label={`${settings.site_name} — home`}
        >
          {lightLogo || darkLogo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightLogo ?? darkLogo ?? ''}
                alt={settings.site_name}
                className="h-6 w-auto dark:hidden"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={darkLogo ?? lightLogo ?? ''}
                alt={settings.site_name}
                className="hidden h-6 w-auto dark:block"
              />
            </>
          ) : (
            <span className="text-[0.9375rem] font-medium tracking-[-0.01em]">
              {settings.wordmark}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-7">
          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            {items.map((item) => (
              <NavLink
                key={`${item.href}-${item.label}`}
                href={item.href}
                label={item.label}
                className="t-small"
              />
            ))}
          </nav>

          {/* Wrapped rather than given a `hidden` class: the selector sets its
              own `inline-flex`, and utility order in the stylesheet — not class
              order — would decide the winner. */}
          {bookable ? (
            <Link href="/book" className="btn btn-primary hidden md:inline-flex">
              Book
            </Link>
          ) : null}

          <div className="hidden sm:block">
            <ThemeSelector />
          </div>
          <MobileMenu
            items={items}
            cta={bookable ? { href: '/book', label: 'Book a shoot' } : undefined}
          />
        </div>
      </div>
    </header>
  );
}
