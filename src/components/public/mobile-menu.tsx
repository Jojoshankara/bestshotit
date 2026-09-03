'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { NavLink } from '@/components/public/nav-link';
import { ThemeSelector } from '@/components/public/theme-selector';
import type { NavItem } from '@/lib/database.types';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Full-screen menu with focus trapping, Escape to close and focus restore. */
export function MobileMenu({
  items,
  cta,
}: {
  items: NavItem[];
  /** Shown below the nav. Omitted entirely when bookings are closed. */
  cta?: { href: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const [lastPathname, setLastPathname] = useState(pathname);

  // Close on route change, including browser back/forward. Adjusting state
  // during render is the supported pattern for reacting to a changed prop.
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;

      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      (previouslyFocused ?? trigger)?.focus?.();
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-menu-panel"
        className="btn btn-quiet min-h-11 px-3"
      >
        <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
        <span aria-hidden="true" className="flex w-5 flex-col gap-[5px]">
          <span
            className="block h-px w-full transition-transform duration-300"
            style={{
              background: 'currentColor',
              transform: open ? 'translateY(3px) rotate(45deg)' : undefined,
            }}
          />
          <span
            className="block h-px w-full transition-transform duration-300"
            style={{
              background: 'currentColor',
              transform: open ? 'translateY(-3px) rotate(-45deg)' : undefined,
            }}
          />
        </span>
      </button>

      {open ? (
        <div
          id="mobile-menu-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          className="fixed inset-0 z-50 flex flex-col"
          style={{ background: 'var(--bg)' }}
        >
          <div className="flex items-center justify-end px-[var(--gutter)] py-5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn btn-quiet min-h-11"
            >
              Close
            </button>
          </div>

          <nav
            aria-label="Primary"
            className="flex flex-1 flex-col justify-center gap-6 px-[var(--gutter)] pb-24"
          >
            {items.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                className="t-h1"
                onNavigate={() => setOpen(false)}
              />
            ))}

            {cta ? (
              <Link
                href={cta.href}
                onClick={() => setOpen(false)}
                className="btn btn-primary mt-4 self-start"
              >
                {cta.label}
              </Link>
            ) : null}
          </nav>

          <div className="px-[var(--gutter)] pb-10">
            <ThemeSelector />
          </div>
        </div>
      ) : null}
    </div>
  );
}
