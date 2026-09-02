'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Field } from '@/components/admin/service-form';
import { deleteBlock, saveBlock, setDayStatus } from '@/actions/availability';
import { resolveDayStatus } from '@/lib/availability-rules';
import {
  addMonths,
  firstWeekdayIndex,
  monthDays,
  monthLabel,
  parseIso,
  todayIso,
  type YearMonth,
} from '@/lib/calendar';
import { formatMoney, toMajorInput } from '@/lib/money';
import type {
  AvailabilityBlock,
  AvailabilityDay,
  AvailabilityStatus,
  BookingSettings,
} from '@/lib/database.types';

const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  available: 'Available',
  booked: 'Booked',
  not_working: 'Not working',
  unavailable: 'Unavailable',
  break: 'Break',
  premium_only: 'Premium only',
};

/** Editable statuses. `booked` is derived from real bookings, never set here. */
const EDITABLE: AvailabilityStatus[] = [
  'available',
  'not_working',
  'unavailable',
  'break',
  'premium_only',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A dot per status, so the grid reads without colour alone. */
function statusMark(status: AvailabilityStatus): string {
  switch (status) {
    case 'available':
      return '·';
    case 'booked':
      return '●';
    case 'premium_only':
      return '★';
    case 'break':
      return '◐';
    default:
      return '×';
  }
}

export function AvailabilityCalendar({
  settings,
  days: initialDays,
  blocks: initialBlocks,
  bookedDates,
}: {
  settings: BookingSettings;
  days: AvailabilityDay[];
  blocks: AvailabilityBlock[];
  bookedDates: string[];
}) {
  const today = todayIso();
  const start = parseIso(today);
  const [cursor, setCursor] = useState<YearMonth>({ year: start.year, month: start.month });
  const [selected, setSelected] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<AvailabilityStatus>('available');
  const [draftNote, setDraftNote] = useState('');
  const [draftFee, setDraftFee] = useState('');
  const [blockDraft, setBlockDraft] = useState<{
    starts_on: string;
    ends_on: string;
    status: 'not_working' | 'unavailable' | 'break';
    reason: string;
  } | null>(null);
  const [deleting, setDeleting] = useState<AvailabilityBlock | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const context = useMemo(
    () => ({
      settings,
      days: new Map(initialDays.map((d) => [d.day, d])),
      blocks: initialBlocks,
      booked: new Set(bookedDates),
    }),
    [settings, initialDays, initialBlocks, bookedDates],
  );

  const grid = useMemo(() => {
    const lead = firstWeekdayIndex(cursor.year, cursor.month);
    return [...Array<null>(lead).fill(null), ...monthDays(cursor)];
  }, [cursor]);

  function openDay(day: string) {
    const existing = context.days.get(day);
    const resolved = resolveDayStatus(day, context);
    setSelected(day);
    setErrors({});
    setStatus(null);
    // `booked` is not an editable state; offer 'available' as the starting point.
    setDraftStatus(resolved === 'booked' ? 'available' : resolved);
    setDraftNote(existing?.note ?? '');
    setDraftFee(
      existing?.premium_fee_minor != null ? toMajorInput(existing.premium_fee_minor) : '',
    );
  }

  function submitDay() {
    if (!selected) return;
    startTransition(async () => {
      const result = await setDayStatus({
        day: selected,
        status: draftStatus,
        note: draftNote,
        premium_fee: draftFee,
      });
      setStatus(result);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) {
        setSelected(null);
        router.refresh();
      }
    });
  }

  function submitBlock() {
    if (!blockDraft) return;
    startTransition(async () => {
      const result = await saveBlock(blockDraft);
      setStatus(result);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) {
        setBlockDraft(null);
        router.refresh();
      }
    });
  }

  function removeBlock(block: AvailabilityBlock) {
    startTransition(async () => {
      const result = await deleteBlock(block.id);
      setStatus(result);
      if (result.ok) {
        setDeleting(null);
        router.refresh();
      }
    });
  }

  return (
    <div>
      <p
        role="status"
        aria-live="polite"
        className="t-small mb-6"
        style={{ color: 'var(--text-muted)' }}
      >
        {status?.message ?? 'Select a date to change its status.'}
      </p>

      <div className="mb-4 flex items-center justify-between gap-4">
        <button
          className="btn btn-quiet"
          onClick={() => setCursor((c) => addMonths(c, -1))}
          disabled={pending}
        >
          ← Previous
        </button>
        <h2 className="t-h3">{monthLabel(cursor)}</h2>
        <button
          className="btn btn-quiet"
          onClick={() => setCursor((c) => addMonths(c, 1))}
          disabled={pending}
        >
          Next →
        </button>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="t-small py-2 text-center"
            style={{ color: 'var(--text-faint)' }}
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {grid.map((day, i) => {
          if (day === null) return <div key={`pad-${i}`} />;
          const resolved = resolveDayStatus(day, context);
          const isPast = day < today;
          const isSelected = day === selected;
          return (
            <button
              key={day}
              onClick={() => openDay(day)}
              disabled={pending}
              aria-label={`${day} — ${STATUS_LABEL[resolved]}`}
              aria-pressed={isSelected}
              className="hairline flex min-h-16 flex-col items-start gap-1 p-2 text-left"
              style={{
                opacity: isPast ? 0.45 : 1,
                borderColor: isSelected ? 'var(--text)' : 'var(--border)',
                borderWidth: isSelected ? 2 : 1,
                borderStyle: 'solid',
              }}
            >
              <span className="t-small">{parseIso(day).day}</span>
              <span className="t-small" style={{ color: 'var(--text-muted)' }}>
                {statusMark(resolved)} {STATUS_LABEL[resolved]}
              </span>
            </button>
          );
        })}
      </div>

      {selected ? (
        <div className="hairline mt-6 p-5">
          <h3 className="t-h3 mb-4">{selected}</h3>

          {resolveDayStatus(selected, context) === 'booked' ? (
            <p className="t-body measure mb-4" style={{ color: 'var(--text-muted)' }}>
              This date is held by a confirmed booking. Cancel or move that booking to free
              it — it cannot be reassigned from here.
            </p>
          ) : null}

          <div className="grid gap-5 md:grid-cols-3">
            <Field id="day-status" label="Status">
              <select
                id="day-status"
                className="field-select"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as AvailabilityStatus)}
              >
                {EDITABLE.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              id="day-fee"
              label={`Premium fee (${settings.currency})`}
              error={errors.premium_fee}
              hint="Optional. Overrides the default for this date only."
            >
              <input
                id="day-fee"
                inputMode="decimal"
                className={`field-input ${errors.premium_fee ? 'field-error' : ''}`}
                value={draftFee}
                onChange={(e) => setDraftFee(e.target.value)}
                disabled={draftStatus !== 'premium_only'}
              />
            </Field>

            <Field id="day-note" label="Note" error={errors.note} hint="Internal only.">
              <input
                id="day-note"
                className="field-input"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
              />
            </Field>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button className="btn btn-primary" onClick={submitDay} disabled={pending}>
              {pending ? 'Saving…' : 'Save date'}
            </button>
            <button
              className="btn btn-quiet"
              onClick={() => setSelected(null)}
              disabled={pending}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {/* ---------------- ranges ---------------- */}
      <section className="mt-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-h3">Blocked ranges</h2>
          <button
            className="btn"
            disabled={pending}
            onClick={() => {
              setErrors({});
              setBlockDraft({
                starts_on: today,
                ends_on: '',
                status: 'not_working',
                reason: '',
              });
            }}
          >
            Block a range
          </button>
        </div>

        {blockDraft ? (
          <div className="hairline mb-6 grid gap-5 p-5 md:grid-cols-4">
            <Field id="block-start" label="From" error={errors.starts_on}>
              <input
                id="block-start"
                type="date"
                className={`field-input ${errors.starts_on ? 'field-error' : ''}`}
                value={blockDraft.starts_on}
                onChange={(e) =>
                  setBlockDraft({ ...blockDraft, starts_on: e.target.value })
                }
              />
            </Field>

            <Field
              id="block-end"
              label="To"
              error={errors.ends_on}
              hint="Leave empty for “until further notice”."
            >
              <input
                id="block-end"
                type="date"
                className={`field-input ${errors.ends_on ? 'field-error' : ''}`}
                value={blockDraft.ends_on}
                onChange={(e) => setBlockDraft({ ...blockDraft, ends_on: e.target.value })}
              />
            </Field>

            <Field id="block-status" label="Status">
              <select
                id="block-status"
                className="field-select"
                value={blockDraft.status}
                onChange={(e) =>
                  setBlockDraft({
                    ...blockDraft,
                    status: e.target.value as 'not_working' | 'unavailable' | 'break',
                  })
                }
              >
                <option value="not_working">Not working</option>
                <option value="unavailable">Unavailable</option>
                <option value="break">Break</option>
              </select>
            </Field>

            <Field id="block-reason" label="Reason" hint="Internal only.">
              <input
                id="block-reason"
                className="field-input"
                value={blockDraft.reason}
                onChange={(e) => setBlockDraft({ ...blockDraft, reason: e.target.value })}
              />
            </Field>

            <div className="flex items-center gap-3 md:col-span-4">
              <button className="btn btn-primary" onClick={submitBlock} disabled={pending}>
                {pending ? 'Saving…' : 'Block range'}
              </button>
              <button
                className="btn btn-quiet"
                onClick={() => setBlockDraft(null)}
                disabled={pending}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {initialBlocks.length === 0 ? (
          <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
            No blocked ranges. Individual dates set above are not listed here.
          </p>
        ) : (
          <ul className="hairline">
            {initialBlocks.map((block) => (
              <li
                key={block.id}
                className="flex flex-wrap items-center justify-between gap-4 border-b py-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <p className="t-body">
                    {block.starts_on} → {block.ends_on ?? 'until further notice'}
                  </p>
                  <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                    {STATUS_LABEL[block.status]}
                    {block.reason ? ` · ${block.reason}` : ''}
                  </p>
                </div>
                <button
                  className="btn btn-quiet"
                  onClick={() => setDeleting(block)}
                  disabled={pending}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {settings.bookings_paused_from ? (
          <p className="t-small mt-6" style={{ color: 'var(--text-muted)' }}>
            Bookings are paused from {settings.bookings_paused_from} onwards. Change that
            under Pricing &amp; rules.
          </p>
        ) : null}

        <p className="t-small mt-6" style={{ color: 'var(--text-faint)' }}>
          Default for unmanaged dates: {STATUS_LABEL[settings.default_day_status]} · Premium
          fee:{' '}
          {settings.premium_fee_mode === 'percent'
            ? `${settings.premium_fee_value}%`
            : formatMoney(settings.premium_fee_value, settings.currency)}
        </p>
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title="Remove this blocked range?"
        description="Dates it covered fall back to their individual status or the default."
        confirmLabel="Remove range"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) removeBlock(deleting);
        }}
      />
    </div>
  );
}
