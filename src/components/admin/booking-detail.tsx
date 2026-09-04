'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/admin/service-form';
import { saveAdminNotes, setBookingStatus } from '@/actions/jobs';
import { formatMoney } from '@/lib/money';
import type { AdminBookingDetail } from '@/lib/queries/jobs';
import type { BookingStatus } from '@/lib/database.types';

const STATUSES: BookingStatus[] = [
  'pending',
  'confirmed',
  'partially_paid',
  'paid',
  'completed',
  'cancelled',
];

const LABEL = (s: string) => s.replace(/_/g, ' ');

export function BookingDetail({ detail }: { detail: AdminBookingDetail }) {
  const { booking, consultation, consultationFiles, services, addons, payments, jobId } =
    detail;

  const [status, setStatus] = useState<BookingStatus>(booking.status);
  const [notes, setNotes] = useState(booking.admin_notes ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function run(fn: () => Promise<{ ok: boolean; message: string }>) {
    startTransition(async () => {
      const result = await fn();
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  const outstanding = booking.total_minor - booking.amount_paid_minor;

  return (
    <div>
      <p
        role="status"
        aria-live="polite"
        className="t-small mb-8"
        style={{ color: 'var(--text-muted)' }}
      >
        {message ??
          `${booking.reference} · created ${new Date(booking.created_at).toLocaleDateString()}`}
      </p>

      <div className="grid gap-12 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {/* ---- what the customer actually wrote ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Their concept</h2>
            {consultation?.concept ? (
              // Verbatim (§20) — never summarised or rewritten.
              <p className="t-body measure whitespace-pre-wrap">{consultation.concept}</p>
            ) : (
              <p className="t-body" style={{ color: 'var(--text-muted)' }}>
                No concept was submitted with this booking.
              </p>
            )}
          </section>

          {/* ---- their reference images ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Inspiration</h2>
            {consultationFiles.length === 0 ? (
              <p className="t-body" style={{ color: 'var(--text-muted)' }}>
                No reference material uploaded.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-3">
                {consultationFiles.map((file) => (
                  <li key={file.id} className="hairline p-2">
                    {file.signedUrl && file.mime_type.startsWith('image/') ? (
                      <a href={file.signedUrl} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={file.signedUrl}
                          alt={file.original_filename}
                          className="w-full object-cover"
                          style={{ aspectRatio: '1 / 1' }}
                        />
                      </a>
                    ) : file.signedUrl ? (
                      <a
                        href={file.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-underline t-small"
                      >
                        {file.original_filename}
                      </a>
                    ) : (
                      <span className="t-small" style={{ color: 'var(--text-faint)' }}>
                        {file.original_filename} — unavailable
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ---- what they bought ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Selected</h2>
            <dl className="hairline">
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
              <div className="flex justify-between py-3">
                <dt className="t-body">Total</dt>
                <dd className="t-body">
                  {formatMoney(booking.total_minor, booking.currency)}
                </dd>
              </div>
            </dl>
          </section>

          {/* ---- money in ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Payments</h2>
            {payments.length === 0 ? (
              <p className="t-body" style={{ color: 'var(--text-muted)' }}>
                Nothing paid yet. The date is not held until a payment clears.
              </p>
            ) : (
              <ul className="hairline">
                {payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex justify-between border-b py-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span className="t-small">
                      {LABEL(payment.kind)} · {LABEL(payment.status)}
                      {payment.paid_at
                        ? ` · ${new Date(payment.paid_at).toLocaleDateString()}`
                        : ''}
                    </span>
                    <span className="t-body">
                      {formatMoney(payment.amount_minor, payment.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ---- manage ---- */}
        <aside className="lg:col-span-1">
          <div className="hairline p-5">
            <h2 className="t-h3 mb-4">Customer</h2>
            <p className="t-body">{booking.customer_name}</p>
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              <a href={`mailto:${booking.customer_email}`} className="link-underline">
                {booking.customer_email}
              </a>
            </p>
            {booking.customer_phone ? (
              <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                <a href={`tel:${booking.customer_phone}`} className="link-underline">
                  {booking.customer_phone}
                </a>
              </p>
            ) : null}

            <h3 className="t-h3 mt-6 mb-2">Date</h3>
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              {booking.event_date}
              {booking.is_premium ? ' · premium' : ''}
            </p>

            <h3 className="t-h3 mt-6 mb-2">Money</h3>
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              {formatMoney(booking.amount_paid_minor, booking.currency)} paid ·{' '}
              {formatMoney(Math.max(0, outstanding), booking.currency)} outstanding
              <br />
              Deposit due: {formatMoney(booking.deposit_required_minor, booking.currency)}
            </p>

            <div className="mt-6">
              <Field id="booking-status" label="Booking status">
                <select
                  id="booking-status"
                  className="field-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookingStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {LABEL(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                className="btn btn-primary mt-3"
                disabled={pending || status === booking.status}
                onClick={() => run(() => setBookingStatus(booking.id, status))}
              >
                Save status
              </button>
              <p className="t-small mt-2" style={{ color: 'var(--text-faint)' }}>
                Confirming holds the date. Only one live booking per date is allowed.
              </p>
            </div>

            <div className="mt-6">
              <Field
                id="booking-notes"
                label="Internal notes"
                hint="Never shown to the customer."
              >
                <textarea
                  id="booking-notes"
                  rows={4}
                  className="field-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
              <button
                className="btn btn-quiet mt-3"
                disabled={pending}
                onClick={() => run(() => saveAdminNotes(booking.id, notes))}
              >
                Save notes
              </button>
            </div>

            {jobId ? (
              <p className="t-small mt-6">
                <Link href={`/admin/jobs/${jobId}`} className="link-underline">
                  Open the client project →
                </Link>
              </p>
            ) : (
              <p className="t-small mt-6" style={{ color: 'var(--text-faint)' }}>
                A client project is created automatically once payment clears.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
