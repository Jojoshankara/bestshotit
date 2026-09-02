/**
 * Rules for customer-supplied reference material.
 *
 * Separate from lib/media.ts: that governs portfolio assets going into the
 * public bucket, uploaded by an admin. These files are uploaded by anonymous
 * visitors into the private client-files bucket, so the limits are tighter and
 * the accepted types wider (a mood board is often a PDF).
 */

export const INSPIRATION_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/heic',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
];

export const INSPIRATION_ACCEPT = INSPIRATION_MIME_TYPES.join(',');

/** Matches the bucket's own file_size_limit in 0005, so the server agrees. */
export const MAX_INSPIRATION_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_INSPIRATION_FILES = 10;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateInspiration(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!INSPIRATION_MIME_TYPES.includes(file.type)) {
    return {
      ok: false,
      error: `${file.type || 'That file type'} is not supported. Images, video and PDF only.`,
    };
  }
  if (file.size === 0) return { ok: false, error: 'That file is empty.' };
  if (file.size > MAX_INSPIRATION_BYTES) {
    return {
      ok: false,
      error: `${formatBytes(file.size)} is over the ${formatBytes(MAX_INSPIRATION_BYTES)} limit.`,
    };
  }
  return { ok: true };
}

/** Strips anything that could confuse a storage path. */
export function safeName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(-80);
  return cleaned || 'file';
}

/**
 * Files land under consultations/<batch>/… — the one prefix the storage policy
 * in 0005 lets an anonymous visitor write to.
 */
export function inspirationPath(batchId: string, filename: string): string {
  return `consultations/${batchId}/${Date.now()}-${safeName(filename)}`;
}
