'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
  const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);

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
