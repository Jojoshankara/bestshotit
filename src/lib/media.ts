import { MEDIA_BUCKET, SUPABASE_URL } from '@/lib/env';
import type { MediaAsset, MediaKind } from '@/lib/database.types';

export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
] as const;

export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;

export const ACCEPTED_MIME_TYPES: readonly string[] = [
  ...IMAGE_MIME_TYPES,
  ...VIDEO_MIME_TYPES,
];

export const ACCEPT_ATTRIBUTE = ACCEPTED_MIME_TYPES.join(',');

/** Per-kind ceilings, checked in the browser *and* again on the server. */
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export function kindFromMime(mime: string): MediaKind {
  if (mime === 'image/gif') return 'animation';
  if (mime.startsWith('video/')) return 'video';
  return 'image';
}

export function maxBytesForMime(mime: string): number {
  return mime.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Validates a file against the accepted list. The extension is checked against
 * the declared MIME type so a renamed `.mp4.exe` cannot slip through on the
 * browser's word alone. The server repeats this check.
 */
export function validateUpload(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
    return { ok: false, error: `${file.type || 'This file type'} is not supported.` };
  }

  const expected = EXTENSION_BY_MIME[file.type];
  const actual = file.name.split('.').pop()?.toLowerCase() ?? '';
  const aliases: Record<string, string[]> = { jpg: ['jpg', 'jpeg'], mov: ['mov', 'qt'] };
  const allowed = aliases[expected] ?? [expected];
  if (!allowed.includes(actual)) {
    return {
      ok: false,
      error: `File extension ".${actual}" does not match its type (${file.type}).`,
    };
  }

  const max = maxBytesForMime(file.type);
  if (file.size > max) {
    return {
      ok: false,
      error: `File is ${formatBytes(file.size)}. The limit for this type is ${formatBytes(max)}.`,
    };
  }

  if (file.size === 0) return { ok: false, error: 'File is empty.' };

  return { ok: true };
}

/** Strips anything that could confuse a storage path or a Content-Disposition. */
export function sanitizeFilename(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-]+/, '')
    .slice(0, 120)
    .toLowerCase();
}

/** Collision-safe: date-partitioned prefix plus a random id. */
export function buildStoragePath(filename: string, mime: string): string {
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const ext = EXTENSION_BY_MIME[mime] ?? 'bin';
  const base = sanitizeFilename(filename.replace(/\.[^.]+$/, '')).slice(0, 60) || 'asset';
  const unique =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${yyyy}/${mm}/${base}-${unique}.${ext}`;
}

export function publicUrl(
  asset: Pick<MediaAsset, 'storage_bucket' | 'storage_path'> | null,
): string | null {
  if (!asset || !SUPABASE_URL) return null;
  const bucket = asset.storage_bucket || MEDIA_BUCKET;
  const path = asset.storage_path.split('/').map(encodeURIComponent).join('/');
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

export function isVideo(asset: Pick<MediaAsset, 'mime_type'> | null): boolean {
  return !!asset && asset.mime_type.startsWith('video/');
}

export function aspectRatioOf(
  asset: Pick<MediaAsset, 'width' | 'height' | 'aspect_ratio'> | null,
): number {
  if (!asset) return 4 / 5;
  if (asset.aspect_ratio && asset.aspect_ratio > 0) return Number(asset.aspect_ratio);
  if (asset.width && asset.height) return asset.width / asset.height;
  return 4 / 5;
}
