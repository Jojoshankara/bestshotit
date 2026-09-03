import Link from 'next/link';
import type { Metadata } from 'next';
import { listAddons, listServices } from '@/lib/queries/services';
import { getBookingSettings } from '@/lib/queries/availability';
import { formatMoney } from '@/lib/money';

export const metadata: Metadata = {
  title: 'Services',
  description: 'Photography and videography services, and what each one costs.',
};

// Prices change in the admin and must show immediately, not after a cache TTL.
export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const [services, addons, settings] = await Promise.all([
    listServices(),
    listAddons(),
    getBookingSettings(),
  ]);

  // RLS hides inactive rows from anonymous visitors, but an admin browsing the
  // public site would otherwise see their own drafts here.
  const active = services.filter((s) => s.is_active);
  const activeAddons = addons.filter((a) => a.is_active);

  // Grouped by the category the admin typed, in their chosen order.
  const categories = [...new Set(active.map((s) => s.category))];

  return (
    <div className="page section">
      <h1 className="t-h1 mb-3">Services</h1>
      <p className="t-body measure mb-12">
        {active.length === 0
          ? 'Bookings are not open at the moment. Get in touch and we will let you know when they are.'
          : 'What we offer, and what it costs. Choose a date and book online in a few minutes.'}
      </p>

      {active.length === 0 ? (
        <Link href="/contact" className="btn btn-primary">
          Get in touch
        </Link>
      ) : (
        <>
          {categories.map((category) => (
            <section key={category} className="mb-14">
              <h2 className="t-h3 mb-5" style={{ textTransform: 'capitalize' }}>
                {category}
              </h2>

              <ul className="hairline">
                {active
                  .filter((s) => s.category === category)
                  .map((service) => (
                    <li
                      key={service.id}
                      className="border-b py-5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-4">
                        <div className="min-w-0">
                          <p className="t-body">{service.name}</p>
                          {service.description ? (
                            <p
                              className="t-small measure mt-1"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {service.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="text-right">
                          <p className="t-body">
                            {formatMoney(service.price_minor, service.currency)}
                          </p>
                          {service.duration_minutes ? (
                            <p className="t-small" style={{ color: 'var(--text-faint)' }}>
                              {service.duration_minutes} min
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}

          {activeAddons.length > 0 ? (
            <section className="mb-14">
              <h2 className="t-h3 mb-5">Add-ons</h2>
              <ul className="hairline">
                {activeAddons.map((addon) => (
                  <li
                    key={addon.id}
                    className="flex flex-wrap items-baseline justify-between gap-4 border-b py-4"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <p className="t-body">{addon.name}</p>
                      {addon.description ? (
                        <p
                          className="t-small measure"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {addon.description}
                        </p>
                      ) : null}
                    </div>
                    <p className="t-body">
                      {formatMoney(addon.price_minor, settings.currency)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="hairline p-6">
            <h2 className="t-h3 mb-3">Ready to book?</h2>
            <p className="t-body measure mb-5" style={{ color: 'var(--text-muted)' }}>
              Pick your services and a date, tell us about the project, and pay
              {settings.deposit_percent > 0 && settings.deposit_percent < 100
                ? ` a ${settings.deposit_percent}% deposit`
                : ''}{' '}
              to secure it.
            </p>
            <Link href="/book" className="btn btn-primary">
              Book a shoot
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
