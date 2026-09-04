import Link from 'next/link';
import { SetupNotice } from '@/components/admin/setup-notice';
import { listBookings } from '@/lib/queries/jobs';
import { formatMoney } from '@/lib/money';

export const dynamic = 'force-dynamic';

const LABEL = (s: string) => s.replace(/_/g, ' ');

export default async function AdminBookingsPage() {
  const bookings = await listBookings();

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Bookings</h1>
      <p className="t-body measure mb-10">
        Every request, newest first. A booking holds its date only once payment clears.
      </p>

      {bookings.length === 0 ? (
        <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
          No bookings yet.
        </p>
      ) : (
        <ul className="hairline">
          {bookings.map((booking) => {
            const outstanding = booking.total_minor - booking.amount_paid_minor;
            const needsAttention = booking.admin_notes?.includes('[ACTION REQUIRED]');
            return (
              <li
                key={booking.id}
                className="border-b py-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <p className="t-body">
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="link-underline"
                      >
                        {booking.customer_name}
                      </Link>
                      {needsAttention ? (
                        <span className="t-small" style={{ color: 'var(--text)' }}>
                          {' '}
                          · needs attention
                        </span>
                      ) : null}
                    </p>
                    <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                      {booking.reference} · {booking.event_date} · {LABEL(booking.status)}
                      {booking.is_premium ? ' · premium' : ''}
                    </p>
                    <p className="t-small" style={{ color: 'var(--text-faint)' }}>
                      {booking.customer_email}
                      {booking.customer_phone ? ` · ${booking.customer_phone}` : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="t-small">
                      {formatMoney(booking.amount_paid_minor, booking.currency)} of{' '}
                      {formatMoney(booking.total_minor, booking.currency)}
                    </p>
                    {outstanding > 0 ? (
                      <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                        {formatMoney(outstanding, booking.currency)} outstanding
                      </p>
                    ) : null}
                    {booking.job_id ? (
                      <Link
                        href={`/admin/jobs/${booking.job_id}`}
                        className="link-underline t-small"
                      >
                        Open project
                      </Link>
                    ) : null}
                  </div>
                </div>

                {booking.admin_notes ? (
                  <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                    {booking.admin_notes}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
