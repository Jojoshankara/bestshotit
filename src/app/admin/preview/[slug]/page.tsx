import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/public/site-header';
import { SiteFooter } from '@/components/public/site-footer';
import { ProjectView } from '@/components/public/project-view';
import { getProjectBySlug } from '@/lib/queries/projects';
import { requireAdminPage } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Draft preview',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Draft preview, rendered with the public chrome so it looks like the real
 * page. Guarded twice: this server check, and the RLS policy that only returns
 * a draft row to an admin.
 */
export default async function ProjectPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await requireAdminPage(`/admin/preview/${slug}`);

  const project = await getProjectBySlug(slug, true);
  if (!project) notFound();

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" className="flex-1">
        <div
          className="page py-3 text-center"
          style={{ background: 'var(--surface-sunken)' }}
        >
          <p className="t-small">
            {project.status === 'draft'
              ? 'Draft preview — this project is not visible to the public.'
              : 'Preview of a published project.'}{' '}
            <Link href={`/admin/projects/${project.id}`} className="link-underline">
              Edit it
            </Link>
          </p>
        </div>

        <ProjectView project={project} neighbours={{ previous: null, next: null }} />
      </main>

      <SiteFooter />
    </>
  );
}
