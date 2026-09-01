import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SetupNotice } from '@/components/admin/setup-notice';
import { ProjectEditor } from '@/components/admin/project-editor';
import { ProjectMediaManager } from '@/components/admin/project-media-manager';
import { Tabs } from '@/components/admin/tabs';
import { getProjectByIdForAdmin } from '@/lib/queries/projects';
import { isSupabaseConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div>
        <SetupNotice />
        <h1 className="t-h1">Edit project</h1>
      </div>
    );
  }

  const project = await getProjectByIdForAdmin(id);
  if (!project) notFound();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/admin/projects" className="link-underline t-meta">
          ← Projects
        </Link>
        <Link
          href={
            project.status === 'draft'
              ? `/admin/preview/${project.slug}`
              : `/projects/${project.slug}`
          }
          target="_blank"
          rel="noopener"
          className="btn btn-quiet"
        >
          Preview
        </Link>
      </div>

      <h1 className="t-h1 mt-6 mb-2">{project.title}</h1>
      <p className="t-meta mb-10">
        {project.status === 'published' ? 'Published' : 'Draft'} · {project.media.length}{' '}
        item{project.media.length === 1 ? '' : 's'} in collection
      </p>

      <Tabs
        tabs={[
          {
            id: 'details',
            label: 'Details',
            panel: <ProjectEditor project={project} cover={project.cover} />,
          },
          {
            id: 'collection',
            label: 'Collection',
            panel: <ProjectMediaManager projectId={project.id} items={project.media} />,
          },
        ]}
      />
    </div>
  );
}
