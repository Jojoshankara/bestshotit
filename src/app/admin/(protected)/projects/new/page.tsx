import Link from 'next/link';
import { SetupNotice } from '@/components/admin/setup-notice';
import { ProjectEditor } from '@/components/admin/project-editor';

export const dynamic = 'force-dynamic';

export default function NewProjectPage() {
  return (
    <div>
      <SetupNotice />

      <Link href="/admin/projects" className="link-underline t-meta">
        ← Projects
      </Link>

      <h1 className="t-h1 mt-6 mb-3">New project</h1>
      <p className="t-body measure mb-10">
        Save the details first, then add the media collection.
      </p>

      <ProjectEditor project={null} cover={null} />
    </div>
  );
}
