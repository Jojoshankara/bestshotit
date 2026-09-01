import Link from 'next/link';
import { AdminNav } from '@/components/admin/admin-nav';
import { SignOutButton } from '@/components/admin/sign-out-button';
import { ThemeSelector } from '@/components/public/theme-selector';
import { requireAdminPage } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/env';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

// The session must be checked on every request, never cached.
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side gate. Middleware redirects unauthenticated users earlier, but
  // this is the check that actually decides — and it also rejects a signed-in
  // account that lacks the admin role.
  const session = isSupabaseConfigured() ? await requireAdminPage() : null;

  return (
    <>
      <a href="#admin-main" className="skip-link">
        Skip to content
      </a>

      <header className="border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="page flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="text-[0.9375rem] font-medium">
              BestShotIt <span style={{ color: 'var(--text-faint)' }}>admin</span>
            </Link>
            <AdminNav />
          </div>

          <div className="flex items-center gap-3">
            <ThemeSelector />
            <Link href="/" target="_blank" rel="noopener" className="btn btn-quiet">
              View Website
            </Link>
            {session ? <SignOutButton /> : null}
          </div>
        </div>
      </header>

      <main id="admin-main" className="page flex-1 py-10 md:py-14">
        {children}
      </main>
    </>
  );
}
