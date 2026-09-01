import Link from 'next/link';
import { SiteHeader } from '@/components/public/site-header';
import { SiteFooter } from '@/components/public/site-footer';

export default function NotFound() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex flex-1 items-center">
        <div className="page section">
          <p className="t-meta">404</p>
          <h1 id="main-heading" className="t-h1 mt-5 max-w-[16ch]">
            This page doesn&rsquo;t exist.
          </h1>
          <p className="t-body mt-5 max-w-[44ch]">
            The address may be mistyped, or the page may have moved.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/" className="btn">
              Back to home
            </Link>
            <Link href="/projects" className="btn btn-quiet">
              View projects
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
