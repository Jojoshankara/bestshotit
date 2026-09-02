import { SetupNotice } from '@/components/admin/setup-notice';
import { listCustomers } from '@/lib/queries/jobs';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  const customers = await listCustomers();

  return (
    <div>
      <SetupNotice />

      <h1 className="t-h1 mb-3">Customers</h1>
      <p className="t-body measure mb-10">
        Accounts created automatically when a booking is paid. Each can sign in at /account
        to follow their project.
      </p>

      {customers.length === 0 ? (
        <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
          No customer accounts yet.
        </p>
      ) : (
        <ul className="hairline">
          {customers.map((customer) => (
            <li
              key={customer.id}
              className="border-b py-4"
              style={{ borderColor: 'var(--border)' }}
            >
              <p className="t-body">{customer.full_name ?? 'Unnamed'}</p>
              <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                {customer.email}
                {customer.phone ? ` · ${customer.phone}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
