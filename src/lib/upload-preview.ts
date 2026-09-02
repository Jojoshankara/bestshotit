'use client';

import { createClient } from '@/lib/supabase/browser';
import { SUPABASE_URL } from '@/lib/env';
import { safeName, validateInspiration } from '@/lib/inspiration';

/**
 * Uploads a preview image into the private client-files bucket as the
 * signed-in admin.
 *
 * Unlike the customer's inspiration upload this uses the admin's own access
 * token, which the "client files admin all" policy requires — an anonymous
 * token can write only under consultations/.
 */
export function uploadPreview(
  file: File,
  jobId: string,
  onProgress: (percent: number) => void,
): { promise: Promise<{ storagePath: string }>; abort: () => void } {
  const controller = { xhr: null as XMLHttpRequest | null, aborted: false };

  const promise = (async () => {
    const validation = validateInspiration(file);
    if (!validation.ok) throw new Error(validation.error);

    const supabase = createClient();
    if (!supabase) throw new Error('Supabase is not configured.');

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Your session has expired. Sign in again.');

    const storagePath = `jobs/${jobId}/${Date.now()}-${safeName(file.name)}`;

    return new Promise<{ storagePath: string }>((resolve, reject) => {
      if (controller.aborted) {
        reject(new Error('Upload cancelled.'));
        return;
      }

      const xhr = new XMLHttpRequest();
      controller.xhr = xhr;
      xhr.open(
        'POST',
        `${SUPABASE_URL}/storage/v1/object/client-files/${storagePath}`,
        true,
      );
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.setRequestHeader('x-upsert', 'false');
      if (file.type) xhr.setRequestHeader('content-type', file.type);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable)
          onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve({ storagePath })
          : reject(new Error(`Upload failed (${xhr.status}).`));
      xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
      xhr.onabort = () => reject(new Error('Upload cancelled.'));
      xhr.send(file);
    });
  })();

  return {
    promise,
    abort: () => {
      controller.aborted = true;
      controller.xhr?.abort();
    },
  };
}
