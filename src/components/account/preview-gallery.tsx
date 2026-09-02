'use client';

import { useState } from 'react';

export type GalleryItem = {
  id: string;
  signedUrl: string | null;
  caption: string | null;
};

/**
 * Published previews, with a lightbox for a closer look.
 *
 * A signed URL can expire while the page is open, so a failed image reports
 * that plainly rather than showing a broken frame.
 */
export function PreviewGallery({ items }: { items: GalleryItem[] }) {
  const [open, setOpen] = useState<GalleryItem | null>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  if (items.length === 0) {
    return (
      <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
        No previews yet. They appear here as soon as your photos are ready to look at.
      </p>
    );
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            {item.signedUrl && !failed[item.id] ? (
              <button
                type="button"
                onClick={() => setOpen(item)}
                className="block w-full"
                aria-label={item.caption ?? 'View preview'}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.signedUrl}
                  alt={item.caption ?? ''}
                  loading="lazy"
                  className="h-full w-full object-cover"
                  style={{ aspectRatio: '4 / 5' }}
                  onError={() => setFailed((f) => ({ ...f, [item.id]: true }))}
                />
              </button>
            ) : (
              <div
                className="media-empty flex items-center justify-center"
                style={{ aspectRatio: '4 / 5' }}
              >
                <span className="t-small" style={{ color: 'var(--text-faint)' }}>
                  Preview unavailable — reload the page
                </span>
              </div>
            )}
            {item.caption ? (
              <p className="t-small mt-2" style={{ color: 'var(--text-muted)' }}>
                {item.caption}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {open?.signedUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={open.caption ?? 'Preview'}
          onClick={() => setOpen(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ background: 'rgba(0,0,0,0.85)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={open.signedUrl}
            alt={open.caption ?? ''}
            className="max-h-full max-w-full object-contain"
          />
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="btn btn-quiet"
            style={{ position: 'absolute', top: '1rem', right: '1rem' }}
          >
            Close
          </button>
        </div>
      ) : null}
    </>
  );
}
