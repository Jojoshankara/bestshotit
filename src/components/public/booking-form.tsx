'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { Field } from '@/components/admin/service-form';
import { createBooking } from '@/actions/booking';
import { startPayment } from '@/actions/payment';
import { buildQuote, amountDueNow } from '@/lib/booking-totals';
import { formatMoney } from '@/lib/money';
import {
  monthLabel,
  parseIso,
  firstWeekdayIndex,
  addMonths,
  type YearMonth,
} from '@/lib/calendar';
import {
  INSPIRATION_ACCEPT,
  MAX_INSPIRATION_FILES,
  formatBytes,
  validateInspiration,
} from '@/lib/inspiration';
import { uploadInspiration } from '@/lib/upload-inspiration';
import type { BookingPageData } from '@/lib/queries/booking';

type StagedFile = {
  key: string;
  file: File;
  previewUrl: string | null;
  progress: number;
  storagePath: string | null;
  error: string | null;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STEPS = ['Services', 'Date', 'Details', 'Review'] as const;

export function BookingForm({ data }: { data: BookingPageData }) {
  const { services, addons, settings, days } = data;

  const [step, setStep] = useState(0);
  const [selectedServices, setSelectedServices] = useState<Record<string, number>>({});
  const [selectedAddons, setSelectedAddons] = useState<Record<string, number>>({});
  const [eventDate, setEventDate] = useState<string | null>(null);
  const [details, setDetails] = useState({ name: '', email: '', phone: '', concept: '' });
  const [paymentChoice, setPaymentChoice] = useState<'full' | 'deposit'>('deposit');
  const [staged, setStaged] = useState<StagedFile[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{ reference: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // One folder per visit, so a customer's files stay together in storage.
  // Created on first use inside an event handler, never during render: an id
  // generated in the render phase can change on a re-render and scatter one
  // customer's files across folders.
  const batchId = useRef<string | null>(null);
  function getBatchId(): string {
    if (batchId.current === null) {
      batchId.current =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `b${Date.now().toString(36)}`;
    }
    return batchId.current;
  }

  const dayMap = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const firstIso = days[0]?.iso;
  const startMonth = firstIso
    ? parseIso(firstIso)
    : parseIso(new Date().toISOString().slice(0, 10));
  const [cursor, setCursor] = useState<YearMonth>({
    year: startMonth.year,
    month: startMonth.month,
  });

  const chosen = eventDate ? dayMap.get(eventDate) : null;

  const quote = useMemo(
    () =>
      buildQuote({
        selection: { services: selectedServices, addons: selectedAddons },
        services,
        addons,
        settings,
        day: eventDate
          ? {
              iso: eventDate,
              isPremium: chosen?.status === 'premium_only',
              override:
                chosen?.premiumFeeMinor != null
                  ? ({ premium_fee_minor: chosen.premiumFeeMinor } as never)
                  : null,
            }
          : null,
      }),
    [selectedServices, selectedAddons, services, addons, settings, eventDate, chosen],
  );

  /* ---------------------------- uploads ---------------------------- */

  function addFiles(list: FileList | null) {
    if (!list) return;
    const room = MAX_INSPIRATION_FILES - staged.length;
    const incoming = Array.from(list).slice(0, Math.max(0, room));

    for (const file of incoming) {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      const validation = validateInspiration(file);

      const entry: StagedFile = {
        key,
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        progress: 0,
        storagePath: null,
        error: validation.ok ? null : validation.error,
      };
      setStaged((current) => [...current, entry]);
      if (!validation.ok) continue;

      const handle = uploadInspiration(file, getBatchId(), (percent) => {
        setStaged((current) =>
          current.map((s) => (s.key === key ? { ...s, progress: percent } : s)),
        );
      });

      handle.promise
        .then(({ storagePath }) =>
          setStaged((current) =>
            current.map((s) => (s.key === key ? { ...s, storagePath, progress: 100 } : s)),
          ),
        )
        .catch((err: Error) =>
          setStaged((current) =>
            current.map((s) => (s.key === key ? { ...s, error: err.message } : s)),
          ),
        );
    }
  }

  function removeFile(key: string) {
    setStaged((current) => {
      const target = current.find((s) => s.key === key);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return current.filter((s) => s.key !== key);
    });
  }

  const uploading = staged.some((s) => !s.storagePath && !s.error);

  /* ---------------------------- submit ---------------------------- */

  function submit() {
    startTransition(async () => {
      const result = await createBooking({
        ...details,
        event_date: eventDate ?? '',
        services: selectedServices,
        addons: selectedAddons,
        payment_choice: paymentChoice,
        website: '',
        files: staged
          .filter((s) => s.storagePath)
          .map((s) => ({
            storage_path: s.storagePath as string,
            original_filename: s.file.name,
            mime_type: s.file.type,
            size_bytes: s.file.size,
          })),
      });

      setMessage(result.message);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (!result.ok || !result.data) return;

      setConfirmed({ reference: result.data.reference });

      // Straight to checkout. If this fails the booking still exists, so the
      // customer is told to use their reference rather than losing the request.
      const checkout = await startPayment(result.data.bookingId, paymentChoice);
      if (checkout.ok && checkout.data) {
        window.location.href = checkout.data.authorizationUrl;
      } else {
        setMessage(checkout.message);
      }
    });
  }

  if (confirmed) {
    return (
      <div className="measure">
        <h2 className="t-h2 mb-4">Request received</h2>
        <p className="t-body mb-4">
          Your reference is <strong>{confirmed.reference}</strong>. Keep it for your
          records.
        </p>
        <p className="t-body" style={{ color: 'var(--text-muted)' }}>
          Taking you to checkout now. Your date is held only once payment clears — if the
          checkout does not open, contact us with the reference above.
        </p>
      </div>
    );
  }

  const canLeaveServices = quote.services.length > 0;
  const canLeaveDate = Boolean(eventDate);
  const canSubmit =
    canLeaveServices &&
    canLeaveDate &&
    details.name.trim() !== '' &&
    details.email.trim() !== '' &&
    details.phone.trim() !== '' &&
    details.concept.trim().length >= 10 &&
    !uploading;

  return (
    <div className="grid gap-12 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {/* ---- step indicator ---- */}
        <ol className="mb-10 flex flex-wrap gap-x-6 gap-y-2">
          {STEPS.map((label, i) => (
            <li
              key={label}
              className="t-small"
              style={{ color: i === step ? 'var(--text)' : 'var(--text-faint)' }}
            >
              {i + 1}. {label}
            </li>
          ))}
        </ol>

        {message ? (
          <p role="status" aria-live="polite" className="t-body mb-6">
            {message}
          </p>
        ) : null}

        {/* ---- 1. services ---- */}
        {step === 0 ? (
          <section>
            <h2 className="t-h3 mb-5">Choose your services</h2>
            {services.length === 0 ? (
              <p className="t-body" style={{ color: 'var(--text-muted)' }}>
                No services are published yet. Please get in touch directly.
              </p>
            ) : (
              <ul className="hairline mb-8">
                {services.map((service) => {
                  const qty = selectedServices[service.id] ?? 0;
                  return (
                    <li
                      key={service.id}
                      className="border-b py-4"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <label className="flex items-start gap-4">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={qty > 0}
                          onChange={(e) =>
                            setSelectedServices((c) => ({
                              ...c,
                              [service.id]: e.target.checked ? 1 : 0,
                            }))
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="t-body block">{service.name}</span>
                          {service.description ? (
                            <span
                              className="t-small block"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {service.description}
                            </span>
                          ) : null}
                          <span
                            className="t-small block"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {formatMoney(service.price_minor, settings.currency)}
                            {service.duration_minutes
                              ? ` · ${service.duration_minutes} min`
                              : ''}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            {addons.length > 0 ? (
              <>
                <h2 className="t-h3 mb-5">Add-ons</h2>
                <ul className="hairline">
                  {addons
                    .filter(
                      (a) => !a.service_id || (selectedServices[a.service_id] ?? 0) > 0,
                    )
                    .map((addon) => (
                      <li
                        key={addon.id}
                        className="border-b py-4"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <label className="flex items-start gap-4">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={(selectedAddons[addon.id] ?? 0) > 0}
                            onChange={(e) =>
                              setSelectedAddons((c) => ({
                                ...c,
                                [addon.id]: e.target.checked ? 1 : 0,
                              }))
                            }
                          />
                          <span className="min-w-0 flex-1">
                            <span className="t-body block">{addon.name}</span>
                            {addon.description ? (
                              <span
                                className="t-small block"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {addon.description}
                              </span>
                            ) : null}
                            <span
                              className="t-small block"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {formatMoney(addon.price_minor, settings.currency)}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                </ul>
              </>
            ) : null}
          </section>
        ) : null}

        {/* ---- 2. date ---- */}
        {step === 1 ? (
          <section>
            <h2 className="t-h3 mb-5">Choose a date</h2>

            <div className="mb-4 flex items-center justify-between gap-4">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setCursor((c) => addMonths(c, -1))}
              >
                ← Previous
              </button>
              <span className="t-body">{monthLabel(cursor)}</span>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setCursor((c) => addMonths(c, 1))}
              >
                Next →
              </button>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-1">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="t-small py-1 text-center"
                  style={{ color: 'var(--text-faint)' }}
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array<null>(firstWeekdayIndex(cursor.year, cursor.month))
                .fill(null)
                .map((_, i) => (
                  <div key={`pad-${i}`} />
                ))}
              {days
                .filter((d) => {
                  const p = parseIso(d.iso);
                  return p.year === cursor.year && p.month === cursor.month;
                })
                .map((d) => {
                  const selectable =
                    d.status === 'available' || d.status === 'premium_only';
                  const isChosen = d.iso === eventDate;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      disabled={!selectable}
                      onClick={() => setEventDate(d.iso)}
                      aria-label={`${d.iso}${d.status === 'premium_only' ? ' — premium date' : ''}`}
                      className="hairline min-h-14 p-2 text-left"
                      style={{
                        opacity: selectable ? 1 : 0.35,
                        cursor: selectable ? 'pointer' : 'not-allowed',
                        borderColor: isChosen ? 'var(--text)' : 'var(--border)',
                        borderWidth: isChosen ? 2 : 1,
                        borderStyle: 'solid',
                      }}
                    >
                      <span className="t-small block">{parseIso(d.iso).day}</span>
                      {d.status === 'premium_only' ? (
                        <span
                          className="t-small block"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          ★ premium
                        </span>
                      ) : null}
                    </button>
                  );
                })}
            </div>

            {errors.event_date ? (
              <p className="field-message mt-3">{errors.event_date}</p>
            ) : null}

            {chosen?.status === 'premium_only' ? (
              <p className="t-body measure mt-6" style={{ color: 'var(--text-muted)' }}>
                {settings.premium_description} A surcharge of{' '}
                {formatMoney(quote.premiumFeeMinor, settings.currency)} applies to this
                date.
              </p>
            ) : null}
          </section>
        ) : null}

        {/* ---- 3. details ---- */}
        {step === 2 ? (
          <section>
            <h2 className="t-h3 mb-5">Your details</h2>

            <div className="grid gap-5 md:grid-cols-2">
              <Field id="bk-name" label="Name" error={errors.name}>
                <input
                  id="bk-name"
                  className={`field-input ${errors.name ? 'field-error' : ''}`}
                  value={details.name}
                  onChange={(e) => setDetails({ ...details, name: e.target.value })}
                />
              </Field>

              <Field id="bk-phone" label="Phone" error={errors.phone}>
                <input
                  id="bk-phone"
                  type="tel"
                  className={`field-input ${errors.phone ? 'field-error' : ''}`}
                  value={details.phone}
                  onChange={(e) => setDetails({ ...details, phone: e.target.value })}
                />
              </Field>

              <div className="md:col-span-2">
                <Field
                  id="bk-email"
                  label="Email"
                  error={errors.email}
                  hint="Please use an email address you have access to. An account will be created with it so you can track your project, receive updates, and access your finished work."
                >
                  <input
                    id="bk-email"
                    type="email"
                    className={`field-input ${errors.email ? 'field-error' : ''}`}
                    value={details.email}
                    onChange={(e) => setDetails({ ...details, email: e.target.value })}
                  />
                </Field>
              </div>

              <div className="md:col-span-2">
                <Field id="bk-concept" label="Your concept" error={errors.concept}>
                  <textarea
                    id="bk-concept"
                    rows={5}
                    className={`field-textarea ${errors.concept ? 'field-error' : ''}`}
                    value={details.concept}
                    onChange={(e) => setDetails({ ...details, concept: e.target.value })}
                  />
                </Field>
              </div>
            </div>

            <h3 className="t-h3 mt-10 mb-3">Inspiration</h3>
            <p className="t-body measure mb-4" style={{ color: 'var(--text-muted)' }}>
              Optional. Images, video or PDF, up to {MAX_INSPIRATION_FILES} files.
            </p>

            <input
              type="file"
              multiple
              accept={INSPIRATION_ACCEPT}
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
              disabled={staged.length >= MAX_INSPIRATION_FILES}
            />

            {staged.length > 0 ? (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {staged.map((s) => (
                  <li key={s.key} className="hairline flex items-center gap-3 p-3">
                    {s.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.previewUrl}
                        alt=""
                        className="h-12 w-12 shrink-0 object-cover"
                      />
                    ) : (
                      <span
                        className="t-small shrink-0"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        FILE
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="t-small block truncate">{s.file.name}</span>
                      <span
                        className="t-small block"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {s.error
                          ? s.error
                          : s.storagePath
                            ? `Uploaded · ${formatBytes(s.file.size)}`
                            : `Uploading ${s.progress}%`}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => removeFile(s.key)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {/* ---- 4. review ---- */}
        {step === 3 ? (
          <section>
            <h2 className="t-h3 mb-5">Review</h2>

            <dl className="hairline mb-8">
              <div
                className="flex justify-between border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="t-small">Date</dt>
                <dd className="t-body">{eventDate}</dd>
              </div>
              <div
                className="flex justify-between border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="t-small">Name</dt>
                <dd className="t-body">{details.name}</dd>
              </div>
              <div
                className="flex justify-between border-b py-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <dt className="t-small">Email</dt>
                <dd className="t-body">{details.email}</dd>
              </div>
            </dl>

            <h3 className="t-h3 mb-4">Payment</h3>
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="payment"
                  checked={paymentChoice === 'deposit'}
                  onChange={() => setPaymentChoice('deposit')}
                  disabled={quote.depositRequiredMinor === 0}
                />
                <span className="t-body">
                  Pay a {settings.deposit_percent}% deposit now —{' '}
                  {formatMoney(quote.depositRequiredMinor, settings.currency)}
                </span>
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="payment"
                  checked={paymentChoice === 'full'}
                  onChange={() => setPaymentChoice('full')}
                />
                <span className="t-body">
                  Pay in full — {formatMoney(quote.totalMinor, settings.currency)}
                </span>
              </label>
            </div>

            <p className="t-small measure mt-6" style={{ color: 'var(--text-faint)' }}>
              Submitting sends your request. The date is held only once payment clears.
            </p>
          </section>
        ) : null}

        {/* ---- navigation ---- */}
        <div className="mt-10 flex items-center gap-3">
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setStep((s) => s - 1)}
            >
              Back
            </button>
          ) : null}

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={(step === 0 && !canLeaveServices) || (step === 1 && !canLeaveDate)}
              onClick={() => setStep((s) => s + 1)}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canSubmit || pending}
              onClick={submit}
            >
              {pending ? 'Sending…' : 'Send booking request'}
            </button>
          )}
        </div>

        {uploading && step === 3 ? (
          <p className="t-small mt-3" style={{ color: 'var(--text-muted)' }}>
            Waiting for uploads to finish…
          </p>
        ) : null}
      </div>

      {/* ---- live summary ---- */}
      <aside className="lg:col-span-1">
        <div className="hairline p-5 lg:sticky lg:top-24">
          <h2 className="t-h3 mb-4">Your booking</h2>

          {quote.services.length === 0 ? (
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              Nothing selected yet.
            </p>
          ) : (
            <>
              <ul className="mb-4">
                {[...quote.services, ...quote.addons].map((line) => (
                  <li key={line.id} className="flex justify-between gap-4 py-1">
                    <span className="t-small">
                      {line.name}
                      {line.quantity > 1 ? ` × ${line.quantity}` : ''}
                    </span>
                    <span className="t-small">
                      {formatMoney(line.totalMinor, quote.currency)}
                    </span>
                  </li>
                ))}
                {quote.premiumFeeMinor > 0 ? (
                  <li className="flex justify-between gap-4 py-1">
                    <span className="t-small">Premium date</span>
                    <span className="t-small">
                      {formatMoney(quote.premiumFeeMinor, quote.currency)}
                    </span>
                  </li>
                ) : null}
              </ul>

              <div
                className="flex justify-between gap-4 border-t pt-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="t-body">Total</span>
                <span className="t-body">
                  {formatMoney(quote.totalMinor, quote.currency)}
                </span>
              </div>

              {quote.depositRequiredMinor > 0 ? (
                <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                  Due now if paying a deposit:{' '}
                  {formatMoney(amountDueNow(quote, 'deposit'), quote.currency)}
                </p>
              ) : null}
            </>
          )}

          {eventDate ? (
            <p className="t-small mt-4" style={{ color: 'var(--text-muted)' }}>
              Date: {eventDate}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
