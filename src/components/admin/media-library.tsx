'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Dialog } from '@/components/admin/dialog';
import { AssetThumb } from '@/components/admin/media-picker';
import { MediaUploader } from '@/components/admin/media-uploader';
import { deleteMediaAsset, fetchAssetUsage, updateMediaMetadata } from '@/actions/media';
import { createClient } from '@/lib/supabase/browser';
import { formatBytes, publicUrl } from '@/lib/media';
import type { AssetUsage } from '@/lib/queries/media';
import type { MediaAsset, MediaKind } from '@/lib/database.types';

const PAGE_SIZE = 24;

const FILTERS: { value: MediaKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'image', label: 'Images' },
  { value: 'animation', label: 'Animation' },
  { value: 'video', label: 'Video' },
];

export function MediaLibrary({ initialAssets }: { initialAssets: MediaAsset[] }) {
  const [assets, setAssets] = useState<MediaAsset[]>(initialAssets);
  const [filter, setFilter] = useState<MediaKind | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(initialAssets.length);
  const [loading, startLoading] = useTransition();
  const [listError, setListError] = useState<string | null>(null);
  const [active, setActive] = useState<MediaAsset | null>(null);

  const load = useCallback(
    async (nextPage: number, replace: boolean) => {
      const supabase = createClient();
      if (!supabase) return;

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
      const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);

      if (error) {
        setListError('The media library could not be loaded.');
        return;
      }

      setListError(null);
      const rows = (data ?? []) as MediaAsset[];
      setTotal(count ?? rows.length);
      setAssets((current) => (replace ? rows : [...current, ...rows]));
    },
    [filter, search],
  );

  // Re-query whenever the filter or search term settles.
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      startLoading(async () => {
        await load(0, true);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const hasMore = assets.length < total;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end gap-4">
        <div className="min-w-[14rem] flex-1">
          <label className="field-label" htmlFor="library-search">
            Search
          </label>
          <input
            id="library-search"
            className="field-input"
            placeholder="Filename or alt text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="library-filter">
            Type
          </label>
          <select
            id="library-filter"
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
          onUploaded={(uploaded) => {
            setAssets((current) => [...uploaded, ...current]);
            setTotal((current) => current + uploaded.length);
          }}
        />
      </div>

      {listError ? <p className="field-message mb-4">{listError}</p> : null}

      {assets.length === 0 && !loading ? (
        <p className="t-body measure">
          {search || filter !== 'all'
            ? 'Nothing matches that search.'
            : 'The media library is empty. Use “Upload File / Media” to add your first image or video.'}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {assets.map((asset) => (
            <li key={asset.id}>
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => setActive(asset)}
              >
                <span
                  className="media-frame block w-full border"
                  style={{ aspectRatio: '1', borderColor: 'var(--border)' }}
                >
                  <AssetThumb asset={asset} />
                </span>
                <span className="t-small mt-2 block truncate">
                  {asset.original_filename}
                </span>
                <span className="t-meta block">
                  {asset.kind} · {formatBytes(asset.size_bytes)}
                  {asset.alt_text ? '' : ' · no alt text'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {hasMore ? (
        <div className="mt-8 flex justify-center">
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

      {active ? (
        <AssetDetail
          asset={active}
          onClose={() => setActive(null)}
          onUpdated={(updated) => {
            setAssets((current) =>
              current.map((asset) => (asset.id === updated.id ? updated : asset)),
            );
            setActive(updated);
          }}
          onDeleted={(id) => {
            setAssets((current) => current.filter((asset) => asset.id !== id));
            setTotal((current) => Math.max(0, current - 1));
            setActive(null);
          }}
        />
      ) : null}
    </div>
  );
}

function AssetDetail({
  asset,
  onClose,
  onUpdated,
  onDeleted,
}: {
  asset: MediaAsset;
  onClose: () => void;
  onUpdated: (asset: MediaAsset) => void;
  onDeleted: (id: string) => void;
}) {
  const [altText, setAltText] = useState(asset.alt_text);
  const [caption, setCaption] = useState(asset.caption ?? '');
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [usage, setUsage] = useState<AssetUsage | null>(null);
  const [confirming, setConfirming] = useState(false);

  const url = publicUrl(asset);
  const dirty = altText !== asset.alt_text || caption !== (asset.caption ?? '');

  function save() {
    setStatus(null);
    startTransition(async () => {
      const result = await updateMediaMetadata({
        id: asset.id,
        alt_text: altText,
        caption,
      });
      if (result.ok) {
        onUpdated({ ...asset, alt_text: altText, caption: caption || null });
        setStatus({ ok: true, message: result.message });
      } else {
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  function beginDelete() {
    setStatus(null);
    startTransition(async () => {
      const result = await fetchAssetUsage(asset.id);
      if (result.ok && result.data) {
        setUsage(result.data);
        setConfirming(true);
      } else {
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  function confirmDelete() {
    startTransition(async () => {
      const result = await deleteMediaAsset(asset.id);
      if (result.ok) {
        onDeleted(asset.id);
      } else {
        setConfirming(false);
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  const usageEntries = usage
    ? [
        ...usage.projectCovers.map((p) => `Cover of “${p.title}”`),
        ...usage.projectCollections.map((p) => `In the “${p.title}” collection`),
        ...usage.heroFields,
        ...usage.logoFields,
        ...usage.sectionImages.map((s) => `Page section: ${s}`),
      ]
    : [];

  return (
    <Dialog
      open
      onClose={onClose}
      title={asset.original_filename}
      description={`${asset.kind} · ${formatBytes(asset.size_bytes)}${
        asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''
      }`}
      wide
      footer={
        <>
          <button
            type="button"
            className="btn btn-danger mr-auto"
            onClick={beginDelete}
            disabled={pending}
          >
            Delete
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={save}
            disabled={pending || !dirty}
          >
            {pending ? 'Saving…' : 'Save Changes'}
          </button>
        </>
      }
    >
      <div className="grid gap-8 md:grid-cols-2">
        <div
          className="media-frame border"
          style={{ aspectRatio: '1', borderColor: 'var(--border)' }}
        >
          <AssetThumb asset={asset} />
        </div>

        <div className="flex flex-col gap-5">
          <div className="field">
            <label className="field-label" htmlFor="asset-alt">
              Alt text
            </label>
            <textarea
              id="asset-alt"
              className="field-textarea"
              rows={3}
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
            />
            <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
              Describe the image for people who cannot see it. Leave empty only if the image
              is purely decorative.
            </p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="asset-caption">
              Caption
            </label>
            <input
              id="asset-caption"
              className="field-input"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
          </div>

          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="link-underline t-small"
            >
              Open original file
            </a>
          ) : null}

          <p
            role="status"
            aria-live="polite"
            className="t-small min-h-[1.25rem]"
            style={{ color: status?.ok === false ? '#a8332a' : 'var(--text-muted)' }}
          >
            {status?.message ?? ''}
          </p>
        </div>
      </div>

      {confirming ? (
        <Dialog
          open
          onClose={() => setConfirming(false)}
          title={usageEntries.length > 0 ? 'This asset is in use' : 'Delete this asset?'}
          description={
            usageEntries.length > 0
              ? 'Remove it from the places below before deleting it.'
              : 'This permanently removes the file from storage. It cannot be undone.'
          }
          footer={
            <>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
              {usageEntries.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={confirmDelete}
                  disabled={pending}
                >
                  {pending ? 'Deleting…' : 'Delete permanently'}
                </button>
              ) : null}
            </>
          }
        >
          {usageEntries.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {usageEntries.map((entry, index) => (
                <li key={index} className="t-small" style={{ color: 'var(--text-muted)' }}>
                  • {entry}
                </li>
              ))}
            </ul>
          ) : (
            <p className="t-small" style={{ color: 'var(--text-muted)' }}>
              Nothing currently references this asset.
            </p>
          )}
        </Dialog>
      ) : null}
    </Dialog>
  );
}
