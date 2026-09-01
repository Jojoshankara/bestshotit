'use client';

import { useRef, useState } from 'react';
import { createMediaRecord, discardUploadedObject } from '@/actions/media';
import { uploadToStorage, probeDimensions } from '@/lib/upload-client';
import { ACCEPT_ATTRIBUTE, formatBytes, validateUpload } from '@/lib/media';
import type { MediaAsset } from '@/lib/database.types';

type Job = {
  id: string;
  name: string;
  size: number;
  percent: number;
  state: 'uploading' | 'recording' | 'done' | 'error' | 'cancelled';
  error?: string;
  abort?: () => void;
};

/**
 * "Upload File / Media" — opens the device file picker, transfers straight to
 * storage with a real progress bar, then records the asset in the database.
 *
 * If the database write fails the uploaded object is deleted again, so the
 * bucket never fills with files the library does not know about.
 */
export function MediaUploader({
  onUploaded,
  multiple = true,
  label = 'Upload File / Media',
  accept = ACCEPT_ATTRIBUTE,
  className = '',
}: {
  onUploaded: (assets: MediaAsset[]) => void;
  multiple?: boolean;
  label?: string;
  accept?: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);

  function patch(id: string, changes: Partial<Job>) {
    setJobs((current) =>
      current.map((job) => (job.id === id ? { ...job, ...changes } : job)),
    );
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const created: MediaAsset[] = [];
    setBusy(true);

    for (const file of files) {
      const id = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;

      const validation = validateUpload(file);
      if (!validation.ok) {
        setJobs((current) => [
          ...current,
          {
            id,
            name: file.name,
            size: file.size,
            percent: 0,
            state: 'error',
            error: validation.error,
          },
        ]);
        continue;
      }

      setJobs((current) => [
        ...current,
        { id, name: file.name, size: file.size, percent: 0, state: 'uploading' },
      ]);

      const handle = uploadToStorage(file, (percent) => patch(id, { percent }));
      patch(id, { abort: handle.abort });

      let storagePath: string | null = null;

      try {
        const dimensions = await probeDimensions(file);
        const result = await handle.promise;
        storagePath = result.storagePath;

        patch(id, { state: 'recording', percent: 100 });

        const record = await createMediaRecord({
          storage_path: result.storagePath,
          original_filename: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          width: dimensions.width,
          height: dimensions.height,
          alt_text: '',
        });

        if (record.ok && record.data) {
          created.push(record.data);
          patch(id, { state: 'done' });
        } else {
          patch(id, { state: 'error', error: record.message });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Upload failed.';
        const cancelled = message.toLowerCase().includes('cancel');

        if (storagePath) await discardUploadedObject(storagePath);
        patch(id, {
          state: cancelled ? 'cancelled' : 'error',
          error: cancelled ? undefined : message,
        });
      }
    }

    setBusy(false);
    if (inputRef.current) inputRef.current.value = '';
    if (created.length > 0) onUploaded(created);

    // Clear finished rows after a beat; keep failures on screen.
    setTimeout(() => {
      setJobs((current) => current.filter((job) => job.state === 'error'));
    }, 2500);
  }

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => void handleFiles(event.target.files)}
      />

      <button
        type="button"
        className="btn"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
      >
        {busy ? 'Uploading…' : label}
      </button>

      {jobs.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-3" aria-live="polite">
          {jobs.map((job) => (
            <li
              key={job.id}
              className="border px-3 py-2"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className="t-small truncate">{job.name}</span>
                <span className="t-meta shrink-0">
                  {job.state === 'uploading'
                    ? `${job.percent}%`
                    : job.state === 'recording'
                      ? 'Finishing…'
                      : job.state === 'done'
                        ? 'Done'
                        : job.state === 'cancelled'
                          ? 'Cancelled'
                          : 'Failed'}
                </span>
              </div>

              {job.state === 'uploading' || job.state === 'recording' ? (
                <div
                  className="mt-2 h-[3px] w-full overflow-hidden"
                  style={{ background: 'var(--surface-sunken)' }}
                  role="progressbar"
                  aria-valuenow={job.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Uploading ${job.name}`}
                >
                  <div
                    className="h-full transition-[width] duration-200"
                    style={{ width: `${job.percent}%`, background: 'var(--text)' }}
                  />
                </div>
              ) : null}

              <div className="mt-1 flex items-center justify-between gap-4">
                <span className="t-meta">{formatBytes(job.size)}</span>
                {job.state === 'uploading' && job.abort ? (
                  <button type="button" className="t-meta underline" onClick={job.abort}>
                    Cancel
                  </button>
                ) : null}
              </div>

              {job.error ? <p className="field-message mt-1">{job.error}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
