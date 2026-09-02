import Link from 'next/link';
import { SetupNotice } from '@/components/admin/setup-notice';
import { listJobs } from '@/lib/queries/jobs';

export const dynamic = 'force-dynamic';

const LABEL = (s: string) => s.replace(/_/g, ' ');

export default async function AdminJobsPage() {
  const jobs = await listJobs();

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Client projects</h1>
      <p className="t-body measure mb-10">
        Work booked through the site. Separate from the public portfolio under Projects.
      </p>

      {jobs.length === 0 ? (
        <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
          No client projects yet. One is created when a booking is paid.
        </p>
      ) : (
        <ul className="hairline">
          {jobs.map(({ job, booking }) => (
            <li
              key={job.id}
              className="border-b py-4"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/admin/jobs/${job.id}`} className="link-underline t-body">
                    {job.title}
                  </Link>
                  <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                    {booking.reference} · {LABEL(job.status)}
                  </p>
                </div>
                <p className="t-small" style={{ color: 'var(--text-faint)' }}>
                  {job.delivery_url ? 'Delivered' : booking.event_date}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
