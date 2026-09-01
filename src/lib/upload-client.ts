'use client';

import { createClient } from '@/lib/supabase/browser';
import { MEDIA_BUCKET, SUPABASE_URL } from '@/lib/env';
import { buildStoragePath, validateUpload } from '@/lib/media';

export type UploadHandle = {
  promise: Promise<{ storagePath: string }>;
  abort: () => void;
};

/**
 * Uploads straight to Supabase Storage over XHR.
 *
 * supabase-js has no progress callback, and a real progress bar matters for
 * 100 MB video files — so this talks to the storage REST endpoint directly with
 * the signed-in user's access token. Storage RLS still applies: an anonymous or
 * non-admin token is rejected by the server.
 */
export function uploadToStorage(
  file: File,
  onProgress: (percent: number) => void,
): UploadHandle {
  const controller = { xhr: null as XMLHttpRequest | null, aborted: false };

  const promise = (async () => {
    const validation = validateUpload(file);
    if (!validation.ok) throw new Error(validation.error);

    const supabase = createClient();
    if (!supabase) throw new Error('Supabase is not configured.');

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      throw new Error('Your session has expired. Sign in again to upload.');
    }

    const storagePath = buildStoragePath(file.name, file.type);
    const endpoint = `${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${storagePath}`;

    return new Promise<{ storagePath: string }>((resolve, reject) => {
      if (controller.aborted) {
        reject(new Error('Upload cancelled.'));
        return;
      }

      const xhr = new XMLHttpRequest();
      controller.xhr = xhr;

      xhr.open('POST', endpoint, true);
      xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('cache-control', 'max-age=31536000');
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
        } else if (xhr.status === 403 || xhr.status === 401) {
          reject(new Error('Your account is not allowed to upload files.'));
        } else if (xhr.status === 413) {
          reject(new Error('The file is larger than the storage bucket allows.'));
        } else {
          reject(new Error(`Upload failed (${xhr.status}).`));
        }
      };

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

/** Reads intrinsic dimensions so the database can prevent layout shift later. */
export async function probeDimensions(
  file: File,
): Promise<{ width: number | null; height: number | null }> {
  const url = URL.createObjectURL(file);

  try {
    if (file.type.startsWith('video/')) {
      return await new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        video.onloadedmetadata = () =>
          resolve({ width: video.videoWidth || null, height: video.videoHeight || null });
        video.onerror = () => resolve({ width: null, height: null });
        video.src = url;
      });
    }

    return await new Promise((resolve) => {
      const image = new Image();
      image.onload = () =>
        resolve({ width: image.naturalWidth || null, height: image.naturalHeight || null });
      image.onerror = () => resolve({ width: null, height: null });
      image.src = url;
    });
  } finally {
    // Give the element a tick to read the blob before revoking.
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
