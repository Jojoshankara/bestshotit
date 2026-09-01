import Link from 'next/link';
import { ProjectCollection } from '@/components/public/project-collection';
import { PreviousNextProjects } from '@/components/public/previous-next-projects';
import { Prose } from '@/components/public/prose';
import type { ProjectNeighbours } from '@/lib/queries/projects';
import type { ProjectDetail } from '@/lib/database.types';

/**
 * The project page body, shared by the public route and the admin draft
 * preview. Keeping it here means drafts never travel through the public route's
 * code path at all — that route only ever queries published projects, so it can
 * stay statically generated.
 */
export function ProjectView({
  project,
  neighbours,
}: {
  project: ProjectDetail;
  neighbours: ProjectNeighbours;
}) {
  const meta = [
    project.client ? { label: 'Client', value: project.client } : null,
    project.category ? { label: 'Category', value: project.category } : null,
    project.project_year ? { label: 'Year', value: String(project.project_year) } : null,
    project.location ? { label: 'Location', value: project.location } : null,
    project.credits ? { label: 'Credits', value: project.credits } : null,
  ].filter((entry): entry is { label: string; value: string } => entry !== null);

  return (
    <>
      <header className="page pt-[clamp(3rem,8vw,7rem)]">
        <Link href="/projects" className="link-underline t-meta">
          ← All projects
        </Link>

        <h1 id="main-heading" className="t-h1 mt-8 max-w-[18ch]">
          {project.title}
        </h1>

        {project.short_description ? (
          <p className="t-body mt-5 max-w-[52ch]">{project.short_description}</p>
        ) : null}
      </header>

      {project.description || meta.length > 0 ? (
        <div className="page section grid gap-[clamp(1.5rem,4vw,5rem)] pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,20ch)]">
          <Prose text={project.description} className="t-body" />

          {meta.length > 0 ? (
            <dl className="flex flex-col gap-5">
              {meta.map((entry) => (
                <div key={entry.label}>
                  <dt className="t-meta">{entry.label}</dt>
                  <dd className="t-small mt-1">{entry.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      ) : null}

      <div className="py-[clamp(3.5rem,9vw,9rem)]">
        <ProjectCollection items={project.media} />
      </div>

      <PreviousNextProjects neighbours={neighbours} />
    </>
  );
}
