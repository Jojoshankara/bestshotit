import { SetupNotice } from '@/components/admin/setup-notice';
import { getStatistics } from '@/lib/queries/stats';
import { collectionRate } from '@/lib/stats';
import { formatMoney } from '@/lib/money';
import { getBookingSettings } from '@/lib/queries/availability';

export const dynamic = 'force-dynamic';

const LABEL = (s: string) => s.replace(/_/g, ' ');

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="hairline p-5">
      <p className="t-small" style={{ color: 'var(--text-muted)' }}>
        {label}
      </p>
      <p className="t-h2 mt-1">{value}</p>
      {hint ? (
        <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A bar built from a div, so the page needs no charting dependency. */
function Bar({ value, max }: { value: number; max: number }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <div style={{ background: 'var(--border)', height: 6, width: '100%' }}>
      <div style={{ background: 'var(--text)', height: 6, width: `${pct}%` }} />
    </div>
  );
}

export default async function AdminStatisticsPage() {
  const [{ stats, demand, dates, jobsByStatus, consultations }, settings] =
    await Promise.all([getStatistics(), getBookingSettings()]);

  const currency = settings.currency;
  const maxDemand = demand[0]?.count ?? 0;

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Statistics</h1>
      <p className="t-body measure mb-10">
        Calculated from live records. Cancelled bookings are excluded from revenue but still
        counted, so a loss is visible rather than hidden.
      </p>

      <section className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Revenue booked" value={formatMoney(stats.revenueMinor, currency)} />
        <Stat
          label="Collected"
          value={formatMoney(stats.collectedMinor, currency)}
          hint={`${collectionRate(stats)}% of booked`}
        />
        <Stat label="Outstanding" value={formatMoney(stats.outstandingMinor, currency)} />
        <Stat label="Upcoming shoots" value={String(stats.upcoming)} />
      </section>

      <section className="mb-12 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total bookings" value={String(stats.total)} />
        <Stat label="Pending" value={String(stats.pending)} />
        <Stat label="Paid in full" value={String(stats.paidInFull)} />
        <Stat label="On deposit" value={String(stats.onDeposit)} />
        <Stat label="Premium dates" value={String(stats.premium)} />
        <Stat label="Cancelled" value={String(stats.cancelled)} />
      </section>

      <div className="grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="t-h3 mb-5">Most requested</h2>
          {demand.length === 0 ? (
            <p className="t-body" style={{ color: 'var(--text-muted)' }}>
              Nothing booked yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {demand.slice(0, 8).map((row) => (
                <li key={row.name}>
                  <div className="mb-1 flex justify-between gap-4">
                    <span className="t-small">{row.name}</span>
                    <span className="t-small" style={{ color: 'var(--text-muted)' }}>
                      {row.count} · {formatMoney(row.revenueMinor, currency)}
                    </span>
                  </div>
                  <Bar value={row.count} max={maxDemand} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="t-h3 mb-5">Projects by stage</h2>
          {jobsByStatus.length === 0 ? (
            <p className="t-body" style={{ color: 'var(--text-muted)' }}>
              No client projects yet.
            </p>
          ) : (
            <ul className="hairline">
              {jobsByStatus.map((row) => (
                <li
                  key={row.status}
                  className="flex justify-between border-b py-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="t-small">{LABEL(row.status)}</span>
                  <span className="t-body">{row.count}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="t-h3 mt-10 mb-5">Busiest dates</h2>
          {dates.length === 0 ? (
            <p className="t-body" style={{ color: 'var(--text-muted)' }}>
              No bookings yet.
            </p>
          ) : (
            <ul className="hairline">
              {dates.map((row) => (
                <li
                  key={row.date}
                  className="flex justify-between border-b py-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="t-small">{row.date}</span>
                  <span className="t-body">{row.count}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="t-small mt-8" style={{ color: 'var(--text-faint)' }}>
            {consultations} consultation {consultations === 1 ? 'request' : 'requests'}{' '}
            received.
          </p>
        </section>
      </div>
    </div>
  );
}
