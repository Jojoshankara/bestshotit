'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Dialog } from '@/components/admin/dialog';
import { MediaUploader } from '@/components/admin/media-uploader';
import { createClient } from '@/lib/supabase/browser';
import { formatBytes, publicUrl } from '@/lib/media';
import type { MediaAsset, MediaKind } from '@/lib/database.types';

const PAGE_SIZE = 24;

const FILTERS: { value: MediaKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'image', label: 'Images' },
  { value: 'animation', label: 'Animation' },
  { value: 'video', label: 'Video' },
];

export function AssetThumb({ asset }: { asset: MediaAsset }) {
  const url = publicUrl(asset);
  if (!url) return <div className="media-empty absolute inset-0" />;

  if (asset.mime_type.startsWith('video/')) {
    return (
      <video
        className="absolute inset-0 h-full w-full object-cover"
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
      >
        <source src={`${url}#t=0.1`} type={asset.mime_type} />
      </video>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading="lazy"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

/**
 * "Choose from Media Library" — browses assets already uploaded. Supports
 * single and multiple selection so the same component serves the hero picker
 * and the project collection builder.
 */
export function MediaPicker({
  open,
  onClose,
  onSelect,
  multiple = false,
  kind = 'all',
  title = 'Choose from Media Library',
  excludeIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (assets: MediaAsset[]) => void;
  multiple?: boolean;
  kind?: MediaKind | 'all';
  title?: string;
  excludeIds?: string[];
}) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [filter, setFilter] = useState<MediaKind | 'all'>(kind);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, startLoading] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const load = useCallback(
    async (nextPage: number, replace: boolean) => {
      const supabase = createClient();
      if (!supabase) {
        setError('Supabase is not connected, so there is no library to browse.');
        return;
      }

      let query = supabase
        .from('media_assets')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (filter !== 'all') query = query.eq('kind', filter);
      if (search.trim()) {
        const term = search.trim().replace(/[,()*]/g, ' ');
        query = query.or(`original_filename.ilike.%${term}%,alt_text.ilike.%${term}%`);
      }

      const from = nextPage * PAGE_SIZE;
      const {
        data,
        error: queryError,
        count,
      } = await query.range(from, from + PAGE_SIZE - 1);

      if (queryError) {
        setError('The media library could not be loaded.');
        return;
      }

      setError(null);
      const rows = (data ?? []) as MediaAsset[];
      setTotal(count ?? rows.length);
      setAssets((current) => (replace ? rows : [...current, ...rows]));
    },
    [filter, search],
  );

  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setPage(0);
      setSelected([]);
    }
  }

  useEffect(() => {
    if (!open) return;
    startLoading(async () => {
      await load(0, true);
    });
  }, [open, load]);

  const visible = assets.filter((asset) => !excludeIds.includes(asset.id));
  const hasMore = assets.length < total;

  function toggle(asset: MediaAsset) {
    if (!multiple) {
      onSelect([asset]);
      onClose();
      return;
    }
    setSelected((current) =>
      current.includes(asset.id)
        ? current.filter((id) => id !== asset.id)
        : [...current, asset.id],
    );
  }

  function confirmSelection() {
    const chosen = selected
      .map((id) => assets.find((asset) => asset.id === id))
      .filter((asset): asset is MediaAsset => Boolean(asset));
    onSelect(chosen);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={
        multiple ? 'Select one or more assets, then add them.' : 'Select an asset to use.'
      }
      wide
      footer={
        multiple ? (
          <>
            <span className="t-small mr-auto" style={{ color: 'var(--text-muted)' }}>
              {selected.length} selected
            </span>
            <button type="button" className="btn btn-quiet" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={confirmSelection}
              disabled={selected.length === 0}
            >
              Add selected
            </button>
          </>
        ) : undefined
      }
    >
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-[12rem] flex-1">
          <label className="field-label" htmlFor="picker-search">
            Search
          </label>
          <input
            id="picker-search"
            className="field-input"
            placeholder="Filename or alt text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="picker-filter">
            Type
          </label>
          <select
            id="picker-filter"
            className="field-select"
            value={filter}
            onChange={(event) => setFilter(event.target.value as MediaKind | 'all')}
          >
            {FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <MediaUploader
          label="Upload new"
          onUploaded={(uploaded) => {
            setAssets((current) => [...uploaded, ...current]);
            setTotal((current) => current + uploaded.length);
          }}
        />
      </div>

      {error ? <p className="field-message mb-4">{error}</p> : null}

      {visible.length === 0 && !loading ? (
        <p className="t-small" style={{ color: 'var(--text-muted)' }}>
          {search || filter !== 'all'
            ? 'Nothing matches that search.'
            : 'The media library is empty. Upload a file to get started.'}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {visible.map((asset) => {
            const isSelected = selected.includes(asset.id);
            return (
              <li key={asset.id}>
                <button
                  type="button"
                  onClick={() => toggle(asset)}
                  aria-pressed={multiple ? isSelected : undefined}
                  className="group block w-full text-left"
                >
                  <span
                    className="media-frame block w-full border"
                    style={{
                      aspectRatio: '1',
                      borderColor: isSelected ? 'var(--text)' : 'var(--border)',
                      borderWidth: isSelected ? 2 : 1,
                    }}
                  >
                    <AssetThumb asset={asset} />
                  </span>
                  <span className="t-meta mt-1.5 block truncate">
                    {asset.original_filename}
                  </span>
                  <span className="t-meta block" style={{ opacity: 0.7 }}>
                    {formatBytes(asset.size_bytes)}
                    {asset.alt_text ? '' : ' · no alt text'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore ? (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            className="btn btn-quiet"
            disabled={loading}
            onClick={() => {
              const next = page + 1;
              setPage(next);
              startLoading(async () => {
                await load(next, false);
              });
            }}
          >
            {loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      ) : null}
    </Dialog>
  );
}
