'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/admin/service-form';
import { saveBookingSettings } from '@/actions/availability';
import { formatMoney, percentOf, toMajorInput } from '@/lib/money';
import type { BookingSettings } from '@/lib/database.types';

export function BookingSettingsEditor({ settings }: { settings: BookingSettings }) {
  const [value, setValue] = useState({
    currency: settings.currency,
    deposit_percent: String(settings.deposit_percent),
    premium_fee_mode: settings.premium_fee_mode,
    // A fixed fee is money in minor units; a percentage is a plain number.
    premium_fee_value:
      settings.premium_fee_mode === 'fixed'
        ? toMajorInput(settings.premium_fee_value)
        : String(settings.premium_fee_value),
    premium_description: settings.premium_description,
    default_day_status: settings.default_day_status,
    min_notice_days: String(settings.min_notice_days),
    max_advance_days: String(settings.max_advance_days),
    bookings_paused_from: settings.bookings_paused_from ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const set = <K extends keyof typeof value>(key: K, v: (typeof value)[K]) =>
    setValue((c) => ({ ...c, [key]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveBookingSettings(value);
      setStatus(result);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) router.refresh();
    });
  }

  // Worked example on a round number, so the effect of the settings is
  // visible without doing the arithmetic in your head.
  const sample = 200000;
  const depositPct = Number(value.deposit_percent);
  const sampleDeposit = Number.isFinite(depositPct) ? percentOf(sample, depositPct) : 0;

  return (
    <form onSubmit={submit}>
      <p
        role="status"
        aria-live="polite"
        className="t-small mb-6"
        style={{ color: 'var(--text-muted)' }}
      >
        {status?.message ?? 'These rules drive every quote the booking form produces.'}
      </p>

      <section className="mb-12">
        <h2 className="t-h3 mb-5">Payment</h2>
        <div className="grid gap-5 md:grid-cols-3">
          <Field id="currency" label="Currency" error={errors.currency} hint="e.g. GHS">
            <input
              id="currency"
              className={`field-input ${errors.currency ? 'field-error' : ''}`}
              value={value.currency}
              onChange={(e) => set('currency', e.target.value.toUpperCase())}
            />
          </Field>

          <Field
            id="deposit"
            label="Deposit required (%)"
            error={errors.deposit_percent}
            hint="0 means full payment only."
          >
            <input
              id="deposit"
              inputMode="numeric"
              className={`field-input ${errors.deposit_percent ? 'field-error' : ''}`}
              value={value.deposit_percent}
              onChange={(e) => set('deposit_percent', e.target.value)}
            />
          </Field>

          <div className="field">
            <span className="field-label">
              On a {formatMoney(sample, value.currency)} booking
            </span>
            <p className="t-body">
              Deposit {formatMoney(sampleDeposit, value.currency)} · balance{' '}
              {formatMoney(sample - sampleDeposit, value.currency)}
            </p>
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="t-h3 mb-5">Premium dates</h2>
        <div className="grid gap-5 md:grid-cols-3">
          <Field id="premium-mode" label="Surcharge type">
            <select
              id="premium-mode"
              className="field-select"
              value={value.premium_fee_mode}
              onChange={(e) =>
                set('premium_fee_mode', e.target.value as 'fixed' | 'percent')
              }
            >
              <option value="fixed">Fixed amount</option>
              <option value="percent">Percentage of total</option>
            </select>
          </Field>

          <Field
            id="premium-value"
            label={
              value.premium_fee_mode === 'fixed'
                ? `Surcharge (${value.currency})`
                : 'Surcharge (%)'
            }
            error={errors.premium_fee_value}
            hint={value.premium_fee_mode === 'fixed' ? 'e.g. 500' : 'e.g. 25'}
          >
            <input
              id="premium-value"
              inputMode="decimal"
              className={`field-input ${errors.premium_fee_value ? 'field-error' : ''}`}
              value={value.premium_fee_value}
              onChange={(e) => set('premium_fee_value', e.target.value)}
            />
          </Field>

          <div className="field">
            <span className="field-label">Applies to</span>
            <p className="t-body" style={{ color: 'var(--text-muted)' }}>
              Only dates you mark <em>Premium only</em> on the Availability page. Marking a
              date unavailable never makes it bookable.
            </p>
          </div>
        </div>

        <div className="mt-5">
          <Field
            id="premium-description"
            label="What customers are told"
            error={errors.premium_description}
          >
            <textarea
              id="premium-description"
              rows={2}
              className={`field-textarea ${errors.premium_description ? 'field-error' : ''}`}
              value={value.premium_description}
              onChange={(e) => set('premium_description', e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="t-h3 mb-5">Booking window</h2>
        <div className="grid gap-5 md:grid-cols-4">
          <Field
            id="default-status"
            label="Unmanaged dates are"
            hint="The fallback for any date you have not set."
          >
            <select
              id="default-status"
              className="field-select"
              value={value.default_day_status}
              onChange={(e) =>
                set('default_day_status', e.target.value as 'available' | 'unavailable')
              }
            >
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </Field>

          <Field
            id="min-notice"
            label="Minimum notice (days)"
            error={errors.min_notice_days}
          >
            <input
              id="min-notice"
              inputMode="numeric"
              className={`field-input ${errors.min_notice_days ? 'field-error' : ''}`}
              value={value.min_notice_days}
              onChange={(e) => set('min_notice_days', e.target.value)}
            />
          </Field>

          <Field
            id="max-advance"
            label="Book up to (days ahead)"
            error={errors.max_advance_days}
          >
            <input
              id="max-advance"
              inputMode="numeric"
              className={`field-input ${errors.max_advance_days ? 'field-error' : ''}`}
              value={value.max_advance_days}
              onChange={(e) => set('max_advance_days', e.target.value)}
            />
          </Field>

          <Field
            id="paused-from"
            label="Pause bookings from"
            error={errors.bookings_paused_from}
            hint="Leave empty to accept bookings normally."
          >
            <input
              id="paused-from"
              type="date"
              className={`field-input ${errors.bookings_paused_from ? 'field-error' : ''}`}
              value={value.bookings_paused_from}
              onChange={(e) => set('bookings_paused_from', e.target.value)}
            />
          </Field>
        </div>
      </section>

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save settings'}
      </button>
    </form>
  );
}
