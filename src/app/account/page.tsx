import Link from 'next/link';
import { requireCustomerPage } from '@/lib/customer-auth';
import { listCustomerJobs } from '@/lib/queries/customer';
import { statusHeadline } from '@/lib/job-timeline';
import { formatMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function CustomerDashboardPage() {
  const session = await requireCustomerPage();
  const jobs = await listCustomerJobs();

  return (
    <div>
      <h1 className="t-h1 mb-3">
        {session.profile.full_name
          ? `Hello, ${session.profile.full_name}`
          : 'Your projects'}
      </h1>
      <p className="t-body measure mb-10">
        Everything you have booked with us, and where each one has got to.
      </p>

      {jobs.length === 0 ? (
        <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
          Nothing here yet. A project appears once a booking is confirmed.
        </p>
      ) : (
        <ul className="hairline">
          {jobs.map(({ job, booking }) => {
            const outstanding = booking.total_minor - booking.amount_paid_minor;
            return (
              <li
                key={job.id}
                className="border-b py-5"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      href={`/account/projects/${job.id}`}
                      className="link-underline t-body"
                    >
                      {job.title}
                    </Link>
                    <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                      {booking.event_date} · {statusHeadline(job.status)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="t-small">
                      {formatMoney(booking.amount_paid_minor, booking.currency)} paid of{' '}
                      {formatMoney(booking.total_minor, booking.currency)}
                    </p>
                    {outstanding > 0 ? (
                      <p className="t-small" style={{ color: 'var(--text)' }}>
                        {formatMoney(outstanding, booking.currency)} outstanding
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
