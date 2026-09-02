'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useHydrated } from '@/lib/use-hydrated';

/**
 * A primary navigation link that marks the current route.
 *
 * The active state is deliberately withheld until after hydration. During a
 * build-time prerender `usePathname()` does not reliably resolve to the route
 * the page will be served at, so deriving markup from it made the server HTML
 * and the client's first render disagree — the active link gained an
 * `aria-current` attribute and an extra dot element, which React rejected as a
 * hydration mismatch (#418) on every statically prerendered page.
 *
 * Rendering the inactive state on both passes keeps them identical, and the
 * highlight appears on the render immediately after. `aria-current` still
 * reaches assistive technology, just a tick later.
 */
export function NavLink({
  href,
  label,
  onNavigate,
  className = '',
}: {
  href: string;
  label: string;
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();
  const hydrated = useHydrated();

  const isActive =
    hydrated && (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={`link-underline ${className}`}
      style={{ color: isActive ? 'var(--text)' : 'var(--text-muted)' }}
    >
      {label}
      {isActive ? (
        <span
          aria-hidden="true"
          className="ml-1.5 inline-block h-[3px] w-[3px] translate-y-[-3px] rounded-full"
          style={{ background: 'currentColor' }}
        />
      ) : null}
    </Link>
  );
}
