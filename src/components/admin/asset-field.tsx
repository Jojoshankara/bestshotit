'use client';

import { useEffect, useState } from 'react';
import { MediaPicker, AssetThumb } from '@/components/admin/media-picker';
import { MediaUploader } from '@/components/admin/media-uploader';
import { createClient } from '@/lib/supabase/browser';
import { ACCEPT_ATTRIBUTE, IMAGE_MIME_TYPES } from '@/lib/media';
import type { MediaAsset, MediaKind } from '@/lib/database.types';

/**
 * A single asset slot: preview, "Upload File / Media", "Choose from Media
 * Library" and Clear. Used for the hero, its poster, logos and project covers.
 */
export function AssetField({
  label,
  hint,
  value,
  initialAsset = null,
  onChange,
  kind = 'all',
  imagesOnly = false,
}: {
  label: string;
  hint?: string;
  value: string | null;
  initialAsset?: MediaAsset | null;
  onChange: (assetId: string | null, asset: MediaAsset | null) => void;
  kind?: MediaKind | 'all';
  imagesOnly?: boolean;
}) {
  const [fetched, setFetched] = useState<MediaAsset | null>(initialAsset);
  const [pickerOpen, setPickerOpen] = useState(false);

  // The preview is derived from the current id rather than mirrored into state,
  // so clearing or externally changing the id can never leave a stale thumbnail.
  const asset =
    value === null
      ? null
      : fetched?.id === value
        ? fetched
        : initialAsset?.id === value
          ? initialAsset
          : null;

  // Only runs when an id arrives that we have not resolved yet.
  useEffect(() => {
    if (!value || asset) return;

    let cancelled = false;
    void (async () => {
      const supabase = createClient();
      if (!supabase) return;
      const { data } = await supabase
        .from('media_assets')
        .select('*')
        .eq('id', value)
        .maybeSingle<MediaAsset>();
      if (!cancelled && data) setFetched(data);
    })();

    return () => {
      cancelled = true;
    };
  }, [value, asset]);

  function apply(next: MediaAsset | null) {
    setFetched(next);
    onChange(next?.id ?? null, next);
  }

  return (
    <div>
      <p className="field-label">{label}</p>
      {hint ? (
        <p className="t-small mb-3" style={{ color: 'var(--text-faint)' }}>
          {hint}
        </p>
      ) : null}

      <div className="flex flex-wrap items-start gap-5">
        <div
          className="media-frame w-32 shrink-0 border"
          style={{ aspectRatio: '1', borderColor: 'var(--border)' }}
        >
          {asset ? (
            <AssetThumb asset={asset} />
          ) : (
            <div className="media-empty absolute inset-0">
              <span className="t-meta">Empty</span>
            </div>
          )}
        </div>

        <div className="flex min-w-[14rem] flex-1 flex-col gap-3">
          {asset ? (
            <p className="t-small truncate" style={{ color: 'var(--text-muted)' }}>
              {asset.original_filename}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <MediaUploader
              multiple={false}
              label="Upload File / Media"
              accept={imagesOnly ? IMAGE_MIME_TYPES.join(',') : ACCEPT_ATTRIBUTE}
              onUploaded={(uploaded) => {
                if (uploaded[0]) apply(uploaded[0]);
              }}
            />

            <button type="button" className="btn" onClick={() => setPickerOpen(true)}>
              Choose from Media Library
            </button>

            {asset ? (
              <button type="button" className="btn btn-quiet" onClick={() => apply(null)}>
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        kind={imagesOnly ? 'image' : kind}
        onSelect={(assets) => {
          if (assets[0]) apply(assets[0]);
        }}
      />
    </div>
  );
}
