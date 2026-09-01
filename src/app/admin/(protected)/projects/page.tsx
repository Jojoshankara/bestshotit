import { SetupNotice } from '@/components/admin/setup-notice';
import { ProjectList } from '@/components/admin/project-list';
import { getAllProjectsForAdmin } from '@/lib/queries/projects';

export const dynamic = 'force-dynamic';

export default async function AdminProjectsPage() {
  const projects = await getAllProjectsForAdmin();

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Projects</h1>
      <p className="t-body measure mb-10">
        The order here is the order visitors see on the projects index.
      </p>

      <ProjectList projects={projects} />
    </div>
  );
}
