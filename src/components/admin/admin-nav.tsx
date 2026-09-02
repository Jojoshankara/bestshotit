'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin', label: 'Dashboard', exact: true },
  { href: '/admin/site', label: 'Site & Hero' },
  { href: '/admin/pages', label: 'Pages' },
  { href: '/admin/projects', label: 'Projects' },
  { href: '/admin/media', label: 'Media' },
  { href: '/admin/bookings', label: 'Bookings' },
  { href: '/admin/jobs', label: 'Client projects' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/enquiries', label: 'Enquiries' },
  { href: '/admin/services', label: 'Services' },
  { href: '/admin/availability', label: 'Availability' },
  { href: '/admin/pricing', label: 'Pricing' },
  { href: '/admin/statistics', label: 'Statistics' },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {LINKS.map((link) => {
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className="link-underline t-small"
            style={{ color: active ? 'var(--text)' : 'var(--text-muted)' }}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
