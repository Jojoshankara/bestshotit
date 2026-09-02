import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireCustomerPage } from '@/lib/customer-auth';
import { getCustomerJob } from '@/lib/queries/customer';
import { PreviewGallery } from '@/components/account/preview-gallery';
import { timelineFor, statusHeadline, isCancelled } from '@/lib/job-timeline';
import { formatMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function CustomerProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireCustomerPage();
  const { id } = await params;

  // RLS scopes this to the signed-in customer, so another customer's id
  // returns nothing rather than their project.
  const detail = await getCustomerJob(id);
  if (!detail) notFound();

  const { job, booking, services, addons, payments, updates, previews } = detail;
  const outstanding = booking.total_minor - booking.amount_paid_minor;
  const stages = timelineFor(job.status);

  return (
    <div>
      <Link href="/account" className="link-underline t-small">
        ← All projects
      </Link>

      <h1 className="t-h1 mt-6 mb-3">{job.title}</h1>
      <p className="t-body measure mb-10">{statusHeadline(job.status)}</p>

      {/* ---- timeline ---- */}
      {!isCancelled(job.status) ? (
        <section className="mb-14">
          <h2 className="t-h3 mb-5">Progress</h2>
          <ol className="flex flex-col gap-3">
            {stages.map((stage) => (
              <li key={stage.key} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="t-small"
                  style={{
                    color: stage.state === 'upcoming' ? 'var(--text-faint)' : 'var(--text)',
                  }}
                >
                  {stage.state === 'done' ? '✓' : stage.state === 'current' ? '●' : '○'}
                </span>
                <span
                  className="t-body"
                  style={{
                    color: stage.state === 'upcoming' ? 'var(--text-faint)' : 'var(--text)',
                    fontWeight: stage.state === 'current' ? 600 : 400,
                  }}
                >
                  {stage.label}
                </span>
                <span className="sr-only">
                  {stage.state === 'done'
                    ? 'completed'
                    : stage.state === 'current'
                      ? 'in progress'
                      : 'not started'}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* ---- final delivery ---- */}
      {job.delivery_url ? (
        <section className="hairline mb-14 p-6">
          <h2 className="t-h3 mb-3">Your finished work</h2>
          <p className="t-body measure mb-5" style={{ color: 'var(--text-muted)' }}>
            Your full-resolution files are ready.
          </p>
          <a
            href={job.delivery_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            Access final files
          </a>
        </section>
      ) : null}

      {/* ---- previews ---- */}
      <section className="mb-14">
        <h2 className="t-h3 mb-5">Previews</h2>
        <PreviewGallery
          items={previews.map((p) => ({
            id: p.id,
            signedUrl: p.signedUrl,
            caption: p.caption,
          }))}
        />
      </section>

      {/* ---- updates ---- */}
      <section className="mb-14">
        <h2 className="t-h3 mb-5">Updates</h2>
        {updates.length === 0 ? (
          <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
            No updates yet.
          </p>
        ) : (
          <ul className="hairline">
            {updates.map((update) => (
              <li
                key={update.id}
                className="border-b py-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <p className="t-body">{update.body}</p>
                <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
                  {new Date(update.created_at).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- booking + payment ---- */}
      <section className="grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="t-h3 mb-5">Your booking</h2>
          <dl className="hairline">
            <div
              className="flex justify-between border-b py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <dt className="t-small">Reference</dt>
              <dd className="t-body">{booking.reference}</dd>
            </div>
            <div
              className="flex justify-between border-b py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <dt className="t-small">Date</dt>
              <dd className="t-body">{booking.event_date}</dd>
            </div>
            {[...services, ...addons].map((line) => (
              <div
                key={line.id}
                className="flex justify-between border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="t-small">
                  {line.name_snapshot}
                  {line.quantity > 1 ? ` × ${line.quantity}` : ''}
                </dt>
                <dd className="t-body">
                  {formatMoney(line.price_minor * line.quantity, booking.currency)}
                </dd>
              </div>
            ))}
            {booking.premium_fee_minor > 0 ? (
              <div
                className="flex justify-between border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="t-small">Premium date</dt>
                <dd className="t-body">
                  {formatMoney(booking.premium_fee_minor, booking.currency)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div>
          <h2 className="t-h3 mb-5">Payment</h2>
          <dl className="hairline">
            <div
              className="flex justify-between border-b py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <dt className="t-small">Total</dt>
              <dd className="t-body">
                {formatMoney(booking.total_minor, booking.currency)}
              </dd>
            </div>
            <div
              className="flex justify-between border-b py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <dt className="t-small">Paid</dt>
              <dd className="t-body">
                {formatMoney(booking.amount_paid_minor, booking.currency)}
              </dd>
            </div>
            <div
              className="flex justify-between border-b py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <dt className="t-small">Outstanding</dt>
              <dd className="t-body">
                {formatMoney(Math.max(0, outstanding), booking.currency)}
              </dd>
            </div>
          </dl>

          {payments.length > 0 ? (
            <ul className="mt-4">
              {payments
                .filter((p) => p.status === 'success')
                .map((p) => (
                  <li key={p.id} className="t-small" style={{ color: 'var(--text-muted)' }}>
                    {formatMoney(p.amount_minor, p.currency)} · {p.kind} ·{' '}
                    {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : ''}
                  </li>
                ))}
            </ul>
          ) : null}
        </div>
      </section>
    </div>
  );
}
