import type { Metadata } from 'next';
import { LoginForm } from '@/components/admin/login-form';
import { SetupNotice } from '@/components/admin/setup-notice';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main id="main" className="flex flex-1 items-center">
      <div className="page py-20">
        <div className="mx-auto w-full max-w-sm">
          <p className="t-meta">BestShotIt</p>
          <h1 className="t-h1 mt-4">Sign in</h1>
          <p className="t-body t-small mt-3">
            Admin access only. Ask the site owner for an invitation.
          </p>

          <div className="mt-8">
            <SetupNotice />
            <LoginForm next={next} />
          </div>
        </div>
      </div>
    </main>
  );
}
