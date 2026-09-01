import type { Metadata } from 'next';
import { ProjectGrid } from '@/components/public/project-grid';
import { getPublishedProjects } from '@/lib/queries/projects';
import { isSupabaseConfigured } from '@/lib/env';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Projects',
  description: 'Selected projects and collections.',
  alternates: { canonical: '/projects' },
};

export default async function ProjectsPage() {
  const projects = await getPublishedProjects();

  return (
    <main id="main" className="flex-1">
      <div className="page pt-[clamp(3rem,8vw,7rem)]">
        {!isSupabaseConfigured() ? (
          <p className="t-meta mb-6" style={{ color: '#a8332a' }}>
            Preview content — Supabase is not connected yet
          </p>
        ) : null}
        <h1 id="main-heading" className="t-h1">
          Projects
        </h1>
        <p className="t-body mt-5 max-w-[46ch]">
          Complete collections, newest first. Each cover opens the full set.
        </p>
      </div>

      <div className="page section pt-[clamp(2.5rem,6vw,5rem)]">
        {projects.length > 0 ? (
          <ProjectGrid projects={projects} />
        ) : (
          <div className="measure">
            <p className="t-body">There are no published projects yet.</p>
          </div>
        )}
      </div>
    </main>
  );
}
