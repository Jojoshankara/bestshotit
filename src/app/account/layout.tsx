import Link from 'next/link';
import type { Metadata } from 'next';
import { ThemeSelector } from '@/components/public/theme-selector';
import { getCustomerSession } from '@/lib/customer-auth';
import { CustomerSignOut } from '@/components/account/customer-sign-out';

export const metadata: Metadata = {
  title: 'Your project',
  robots: { index: false, follow: false },
};

// Session state must be checked on every request, never cached.
export const dynamic = 'force-dynamic';

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession();

  return (
    <>
      <a href="#account-main" className="skip-link">
        Skip to content
      </a>

      <header className="border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="page flex flex-wrap items-center justify-between gap-4 py-4">
          <Link href="/account" className="text-[0.9375rem] font-medium">
            BestShotIt <span style={{ color: 'var(--text-faint)' }}>client portal</span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeSelector />
            <Link href="/" className="btn btn-quiet">
              Main site
            </Link>
            {session ? <CustomerSignOut /> : null}
          </div>
        </div>
      </header>

      <main id="account-main" className="page flex-1 py-10 md:py-14">
        {children}
      </main>
    </>
  );
}
