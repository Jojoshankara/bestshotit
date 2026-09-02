'use client';

import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env';
import { inspirationPath, validateInspiration } from '@/lib/inspiration';

export type InspirationUpload = {
  promise: Promise<{ storagePath: string }>;
  abort: () => void;
};

/**
 * Uploads one reference file to the private client-files bucket as an
 * anonymous visitor.
 *
 * Uses the anon key, which is public by design — the storage policy in 0005 is
 * what constrains this, allowing INSERT only under the consultations/ prefix
 * and granting no read access at all. XHR rather than supabase-js because a
 * real progress bar matters for a 50 MB video on a phone connection.
 */
export function uploadInspiration(
  file: File,
  batchId: string,
  onProgress: (percent: number) => void,
): InspirationUpload {
  const controller = { xhr: null as XMLHttpRequest | null, aborted: false };

  const promise = new Promise<{ storagePath: string }>((resolve, reject) => {
    const validation = validateInspiration(file);
    if (!validation.ok) {
      reject(new Error(validation.error));
      return;
    }
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      reject(new Error('Uploads are unavailable right now.'));
      return;
    }
    if (controller.aborted) {
      reject(new Error('Upload cancelled.'));
      return;
    }

    const storagePath = inspirationPath(batchId, file.name);
    const xhr = new XMLHttpRequest();
    controller.xhr = xhr;

    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/client-files/${storagePath}`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${SUPABASE_ANON_KEY}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('x-upsert', 'false');
    if (file.type) xhr.setRequestHeader('content-type', file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve({ storagePath });
      } else {
        reject(new Error(`Upload failed (${xhr.status}). Please try again.`));
      }
    };

    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    xhr.send(file);
  });

  return {
    promise,
    abort: () => {
      controller.aborted = true;
      controller.xhr?.abort();
    },
  };
}
