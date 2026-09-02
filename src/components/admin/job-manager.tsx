'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { Field } from '@/components/admin/service-form';
import {
  addJobPreview,
  addJobUpdate,
  deleteJobUpdate,
  deletePreview,
  publishAllPreviews,
  setDeliveryUrl,
  setJobStatus,
  setPreviewPublished,
} from '@/actions/jobs';
import { uploadPreview } from '@/lib/upload-preview';
import { INSPIRATION_ACCEPT } from '@/lib/inspiration';
import { formatMoney } from '@/lib/money';
import type { AdminJobDetail } from '@/lib/queries/jobs';
import type { JobStatus } from '@/lib/database.types';

const STATUSES: JobStatus[] = [
  'consultation',
  'booking_pending',
  'booking_confirmed',
  'payment_pending',
  'payment_completed',
  'scheduled',
  'shoot_completed',
  'editing',
  'review',
  'revisions',
  'finalizing',
  'completed',
  'delivered',
  'cancelled',
];

const LABEL = (s: string) => s.replace(/_/g, ' ');

export function JobManager({ detail }: { detail: AdminJobDetail }) {
  const {
    job,
    booking,
    consultation,
    consultationFiles,
    services,
    addons,
    previews,
    updates,
  } = detail;

  const [status, setStatus] = useState<JobStatus>(job.status);
  const [delivery, setDelivery] = useState(job.delivery_url ?? '');
  const [updateBody, setUpdateBody] = useState('');
  const [updateVisible, setUpdateVisible] = useState(true);
  const [uploading, setUploading] = useState<Record<string, number>>({});
  const [deletingPreview, setDeletingPreview] = useState<string | null>(null);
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

  function handleFiles(list: FileList | null) {
    if (!list) return;
    for (const file of Array.from(list)) {
      const key = `${file.name}-${Date.now()}`;
      setUploading((u) => ({ ...u, [key]: 0 }));

      uploadPreview(file, job.id, (percent) =>
        setUploading((u) => ({ ...u, [key]: percent })),
      )
        .promise.then(async ({ storagePath }) => {
          await addJobPreview(job.id, {
            storage_path: storagePath,
            original_filename: file.name,
            mime_type: file.type,
            size_bytes: file.size,
          });
          setUploading((u) => {
            const next = { ...u };
            delete next[key];
            return next;
          });
          router.refresh();
        })
        .catch((err: Error) => {
          setMessage(err.message);
          setUploading((u) => {
            const next = { ...u };
            delete next[key];
            return next;
          });
        });
    }
  }

  const unpublished = previews.filter((p) => !p.is_published).length;

  return (
    <div>
      <p
        role="status"
        aria-live="polite"
        className="t-small mb-8"
        style={{ color: 'var(--text-muted)' }}
      >
        {message ?? `Booking ${booking.reference} · ${booking.event_date}`}
      </p>

      <div className="grid gap-12 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {/* ---- status ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Status</h2>
            <div className="flex flex-wrap items-end gap-4">
              <Field id="job-status" label="Project stage">
                <select
                  id="job-status"
                  className="field-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as JobStatus)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {LABEL(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                className="btn btn-primary"
                disabled={pending || status === job.status}
                onClick={() => run(() => setJobStatus(job.id, status))}
              >
                Save status
              </button>
            </div>
          </section>

          {/* ---- previews ---- */}
          <section className="mb-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="t-h3">Previews</h2>
              {unpublished > 0 ? (
                <button
                  className="btn btn-quiet"
                  disabled={pending}
                  onClick={() => run(() => publishAllPreviews(job.id))}
                >
                  Publish all ({unpublished})
                </button>
              ) : null}
            </div>

            <p className="t-small measure mb-4" style={{ color: 'var(--text-muted)' }}>
              Uploads start hidden. The customer sees only what you publish.
            </p>

            <input
              type="file"
              multiple
              accept={INSPIRATION_ACCEPT}
              disabled={pending}
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {Object.entries(uploading).map(([key, percent]) => (
              <p key={key} className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                Uploading {percent}%
              </p>
            ))}

            {previews.length > 0 ? (
              <ul className="mt-5 grid gap-3 sm:grid-cols-3">
                {previews.map((preview) => (
                  <li key={preview.id} className="hairline p-2">
                    {preview.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={preview.signedUrl}
                        alt=""
                        className="w-full object-cover"
                        style={{ aspectRatio: '4 / 5' }}
                      />
                    ) : (
                      <div className="media-empty" style={{ aspectRatio: '4 / 5' }} />
                    )}
                    <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                      {preview.is_published ? 'Published' : 'Hidden'}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        className="btn btn-quiet"
                        disabled={pending}
                        onClick={() =>
                          run(() => setPreviewPublished(preview.id, !preview.is_published))
                        }
                      >
                        {preview.is_published ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        className="btn btn-quiet"
                        disabled={pending}
                        onClick={() => setDeletingPreview(preview.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* ---- updates ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Updates</h2>

            <Field id="job-update" label="New update">
              <textarea
                id="job-update"
                rows={3}
                className="field-textarea"
                value={updateBody}
                onChange={(e) => setUpdateBody(e.target.value)}
                placeholder="Your photos are currently being edited."
              />
            </Field>

            <label className="mt-3 flex items-center gap-3">
              <input
                type="checkbox"
                checked={updateVisible}
                onChange={(e) => setUpdateVisible(e.target.checked)}
              />
              <span className="t-small">
                {updateVisible ? 'Visible to the customer' : 'Internal note only'}
              </span>
            </label>

            <button
              className="btn btn-primary mt-4"
              disabled={pending || updateBody.trim().length < 2}
              onClick={() =>
                run(async () => {
                  const result = await addJobUpdate(job.id, updateBody, updateVisible);
                  if (result.ok) setUpdateBody('');
                  return result;
                })
              }
            >
              Post update
            </button>

            {updates.length > 0 ? (
              <ul className="hairline mt-6">
                {updates.map((update) => (
                  <li
                    key={update.id}
                    className="flex items-start justify-between gap-4 border-b py-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <p className="t-body">{update.body}</p>
                      <p className="t-small" style={{ color: 'var(--text-faint)' }}>
                        {update.is_visible ? 'Visible' : 'Internal'} ·{' '}
                        {new Date(update.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      className="btn btn-quiet"
                      disabled={pending}
                      onClick={() => run(() => deleteJobUpdate(update.id))}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {/* ---- delivery ---- */}
          <section className="mb-12">
            <h2 className="t-h3 mb-4">Final delivery</h2>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-64 flex-1">
                <Field
                  id="delivery-url"
                  label="Google Drive link"
                  hint="Leave empty until the finished files are ready."
                >
                  <input
                    id="delivery-url"
                    className="field-input"
                    value={delivery}
                    onChange={(e) => setDelivery(e.target.value)}
                    placeholder="https://drive.google.com/…"
                  />
                </Field>
              </div>
              <button
                className="btn btn-primary"
                disabled={pending}
                onClick={() => run(() => setDeliveryUrl(job.id, delivery))}
              >
                Save link
              </button>
            </div>
          </section>
        </div>

        {/* ---- sidebar: the customer's own words ---- */}
        <aside className="lg:col-span-1">
          <div className="hairline p-5">
            <h2 className="t-h3 mb-4">Customer</h2>
            <p className="t-body">{booking.customer_name}</p>
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              {booking.customer_email}
            </p>
            {booking.customer_phone ? (
              <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                {booking.customer_phone}
              </p>
            ) : null}

            <h3 className="t-h3 mt-6 mb-2">Booking</h3>
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              {formatMoney(booking.amount_paid_minor, booking.currency)} paid of{' '}
              {formatMoney(booking.total_minor, booking.currency)} · {LABEL(booking.status)}
            </p>
            <ul className="mt-2">
              {[...services, ...addons].map((line) => (
                <li
                  key={line.id}
                  className="t-small"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {line.name_snapshot} — {formatMoney(line.price_minor, booking.currency)}
                </li>
              ))}
            </ul>

            {consultation ? (
              <>
                <h3 className="t-h3 mt-6 mb-2">Their concept</h3>
                {/* Kept verbatim (§20) — never summarised or rewritten. */}
                <p
                  className="t-small whitespace-pre-wrap"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {consultation.concept}
                </p>
              </>
            ) : null}

            {consultationFiles.length > 0 ? (
              <>
                <h3 className="t-h3 mt-6 mb-2">Inspiration</h3>
                <ul className="grid grid-cols-3 gap-2">
                  {consultationFiles.map((file) =>
                    file.signedUrl ? (
                      <li key={file.id}>
                        <a href={file.signedUrl} target="_blank" rel="noopener noreferrer">
                          {file.mime_type.startsWith('image/') ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={file.signedUrl}
                              alt={file.original_filename}
                              className="w-full object-cover"
                              style={{ aspectRatio: '1 / 1' }}
                            />
                          ) : (
                            <span className="t-small">{file.original_filename}</span>
                          )}
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </>
            ) : null}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deletingPreview !== null}
        title="Delete this preview?"
        description="It is removed from storage as well. The customer will no longer see it."
        confirmLabel="Delete preview"
        destructive
        onCancel={() => setDeletingPreview(null)}
        onConfirm={() => {
          const id = deletingPreview;
          if (id) {
            setDeletingPreview(null);
            run(() => deletePreview(id));
          }
        }}
      />
    </div>
  );
}
