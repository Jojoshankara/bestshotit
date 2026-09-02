'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import {
  deleteSubmission,
  markAllSubmissionsRead,
  setSubmissionRead,
} from '@/actions/contact';
import type { ContactSubmission } from '@/lib/database.types';

function formatReceived(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EnquiriesList({
  submissions: initial,
  unread: initialUnread,
}: {
  submissions: ContactSubmission[];
  unread: number;
}) {
  const [submissions, setSubmissions] = useState(initial);
  const [unread, setUnread] = useState(initialUnread);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ContactSubmission | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  /** Opening an enquiry marks it read — the same gesture, one round trip. */
  function toggleOpen(submission: ContactSubmission) {
    const nowOpen = openId !== submission.id;
    setOpenId(nowOpen ? submission.id : null);
    if (nowOpen && !submission.is_read) markRead(submission, true);
  }

  function markRead(submission: ContactSubmission, isRead: boolean) {
    startTransition(async () => {
      const result = await setSubmissionRead(submission.id, isRead);
      if (!result.ok) {
        setStatus(result);
        return;
      }
      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? { ...item, is_read: isRead } : item,
        ),
      );
      setUnread((count) => Math.max(0, count + (isRead ? -1 : 1)));
      router.refresh();
    });
  }

  function markAll() {
    startTransition(async () => {
      const result = await markAllSubmissionsRead();
      setStatus(result);
      if (result.ok) {
        setSubmissions((current) => current.map((item) => ({ ...item, is_read: true })));
        setUnread(0);
        router.refresh();
      }
    });
  }

  function confirmDelete(submission: ContactSubmission) {
    startTransition(async () => {
      const result = await deleteSubmission(submission.id);
      setStatus(result);
      if (result.ok) {
        setSubmissions((current) => current.filter((item) => item.id !== submission.id));
        if (!submission.is_read) setUnread((count) => Math.max(0, count - 1));
        setDeleting(null);
        router.refresh();
      }
    });
  }

  if (submissions.length === 0) {
    return (
      <div className="measure">
        <p className="t-body" style={{ color: 'var(--text-muted)' }}>
          No enquiries yet. Messages sent through the contact form arrive here.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p
          role="status"
          aria-live="polite"
          className="t-small"
          style={{ color: status && !status.ok ? 'var(--text)' : 'var(--text-muted)' }}
        >
          {status
            ? status.message
            : `${submissions.length} ${submissions.length === 1 ? 'enquiry' : 'enquiries'}${
                unread > 0 ? ` · ${unread} unread` : ''
              }`}
        </p>

        {unread > 0 ? (
          <button
            type="button"
            onClick={markAll}
            disabled={pending}
            className="btn btn-quiet"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      <ul className="border-t" style={{ borderColor: 'var(--border)' }}>
        {submissions.map((submission) => {
          const open = openId === submission.id;
          return (
            <li
              key={submission.id}
              className="border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={() => toggleOpen(submission)}
                aria-expanded={open}
                className="flex w-full items-baseline justify-between gap-6 py-4 text-left"
              >
                <span className="min-w-0">
                  <span
                    className="t-body block truncate"
                    style={{ fontWeight: submission.is_read ? 400 : 600 }}
                  >
                    {submission.is_read ? null : (
                      <span aria-hidden="true" style={{ color: 'var(--text)' }}>
                        ●{' '}
                      </span>
                    )}
                    {submission.name}
                    <span className="sr-only">{submission.is_read ? '' : ' (unread)'}</span>
                  </span>
                  <span
                    className="t-small block truncate"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {submission.email}
                  </span>
                </span>

                <span className="t-small shrink-0" style={{ color: 'var(--text-faint)' }}>
                  {formatReceived(submission.created_at)}
                </span>
              </button>

              {open ? (
                <div className="pb-6">
                  <p
                    className="measure t-body whitespace-pre-wrap"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {submission.message}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <a
                      href={`mailto:${submission.email}?subject=${encodeURIComponent(
                        'Re: your enquiry',
                      )}`}
                      className="btn btn-quiet"
                    >
                      Reply
                    </a>
                    <button
                      type="button"
                      onClick={() => markRead(submission, !submission.is_read)}
                      disabled={pending}
                      className="btn btn-quiet"
                    >
                      {submission.is_read ? 'Mark unread' : 'Mark read'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(submission)}
                      disabled={pending}
                      className="btn btn-quiet"
                    >
                      Delete
                    </button>
                  </div>

                  {submission.source_ip || submission.user_agent ? (
                    <p className="t-small mt-4" style={{ color: 'var(--text-faint)' }}>
                      {submission.source_ip ? `IP ${submission.source_ip}` : null}
                      {submission.source_ip && submission.user_agent ? ' · ' : null}
                      {submission.user_agent}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete the enquiry from ${deleting?.name ?? ''}?`}
        description="This permanently removes the message. Reply first if you still need it."
        confirmLabel="Delete enquiry"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) confirmDelete(deleting);
        }}
      />
    </div>
  );
}
