import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SetupNotice } from '@/components/admin/setup-notice';
import { JobManager } from '@/components/admin/job-manager';
import { getAdminJob } from '@/lib/queries/jobs';

export const dynamic = 'force-dynamic';

export default async function AdminJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getAdminJob(id);
  if (!detail) notFound();

  return (
    <div>
      <SetupNotice />

      <Link href="/admin/jobs" className="link-underline t-small">
        ← All projects
      </Link>

      <h1 className="t-h1 mt-6 mb-8">{detail.job.title}</h1>

      <JobManager detail={detail} />
    </div>
  );
}
