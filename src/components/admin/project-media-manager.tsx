'use client';

import { useState, useTransition } from 'react';
import { MediaPicker, AssetThumb } from '@/components/admin/media-picker';
import { MediaUploader } from '@/components/admin/media-uploader';
import { SaveBar } from '@/components/admin/save-bar';
import { useDirtyForm } from '@/components/admin/use-dirty-form';
import { saveProjectMedia } from '@/actions/projects';
import type { MediaAsset, MediaDisplayMode, ProjectMediaItem } from '@/lib/database.types';

type Row = {
  media_asset_id: string;
  asset: MediaAsset;
  alt_text: string;
  caption: string;
  display_mode: MediaDisplayMode;
};

const DISPLAY_MODES: { value: MediaDisplayMode; label: string }[] = [
  { value: 'contained', label: 'Contained' },
  { value: 'wide', label: 'Wide' },
  { value: 'full_bleed', label: 'Full bleed' },
  { value: 'paired', label: 'Paired (two-up)' },
];

/**
 * Builds a project's collection: add from the library or by uploading, reorder
 * with keyboard-accessible controls, and set per-item alt text, caption and
 * display mode.
 *
 * Removing a row only detaches the asset — the file stays in the media library.
 */
export function ProjectMediaManager({
  projectId,
  items: initialItems,
}: {
  projectId: string;
  items: ProjectMediaItem[];
}) {
  const {
    value: rows,
    setValue: setRows,
    dirty,
    commit,
  } = useDirtyForm<Row[]>(
    initialItems.map((item) => ({
      media_asset_id: item.media_asset_id,
      asset: item.asset,
      alt_text: item.alt_text ?? '',
      caption: item.caption ?? '',
      display_mode: item.display_mode,
    })),
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  function addAssets(assets: MediaAsset[]) {
    setRows((current) => {
      const existing = new Set(current.map((row) => row.media_asset_id));
      const additions = assets
        .filter((asset) => !existing.has(asset.id))
        .map((asset) => ({
          media_asset_id: asset.id,
          asset,
          alt_text: '',
          caption: '',
          display_mode: 'contained' as MediaDisplayMode,
        }));
      return [...current, ...additions];
    });
    setStatus(null);
  }

  function update(index: number, changes: Partial<Row>) {
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, ...changes } : row)),
    );
  }

  function move(index: number, delta: number) {
    setRows((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function remove(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  function save() {
    if (saving) return;
    setStatus(null);

    startSaving(async () => {
      const result = await saveProjectMedia({
        project_id: projectId,
        items: rows.map((row, index) => ({
          media_asset_id: row.media_asset_id,
          sort_order: index,
          alt_text: row.alt_text,
          caption: row.caption,
          display_mode: row.display_mode,
        })),
      });

      if (result.ok) {
        commit();
        setStatus({ ok: true, message: result.message });
      } else {
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-3">
        <MediaUploader label="Upload File / Media" onUploaded={addAssets} />
        <button type="button" className="btn" onClick={() => setPickerOpen(true)}>
          Choose from Media Library
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="t-body measure">
          This collection is empty. Upload files or choose existing assets to build the
          project page.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((row, index) => (
            <li
              key={row.media_asset_id}
              className="grid gap-4 border p-4 md:grid-cols-[6rem_minmax(0,1fr)_auto]"
              style={{ borderColor: 'var(--border)' }}
            >
              <div
                className="media-frame border"
                style={{ aspectRatio: '1', borderColor: 'var(--border)' }}
              >
                <AssetThumb asset={row.asset} />
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <p className="t-meta truncate">
                  {index + 1}. {row.asset.original_filename}
                </p>

                <div className="field">
                  <label className="field-label" htmlFor={`alt-${row.media_asset_id}`}>
                    Alt text
                  </label>
                  <input
                    id={`alt-${row.media_asset_id}`}
                    className="field-input"
                    placeholder={row.asset.alt_text || 'Describe this image'}
                    value={row.alt_text}
                    onChange={(event) => update(index, { alt_text: event.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="field">
                    <label
                      className="field-label"
                      htmlFor={`caption-${row.media_asset_id}`}
                    >
                      Caption
                    </label>
                    <input
                      id={`caption-${row.media_asset_id}`}
                      className="field-input"
                      value={row.caption}
                      onChange={(event) => update(index, { caption: event.target.value })}
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor={`mode-${row.media_asset_id}`}>
                      Display
                    </label>
                    <select
                      id={`mode-${row.media_asset_id}`}
                      className="field-select"
                      value={row.display_mode}
                      onChange={(event) =>
                        update(index, {
                          display_mode: event.target.value as MediaDisplayMode,
                        })
                      }
                    >
                      {DISPLAY_MODES.map((mode) => (
                        <option key={mode.value} value={mode.value}>
                          {mode.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-row gap-2 md:flex-col">
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${row.asset.original_filename} earlier`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => move(index, 1)}
                  disabled={index === rows.length - 1}
                  aria-label={`Move ${row.asset.original_filename} later`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => remove(index)}
                  aria-label={`Remove ${row.asset.original_filename} from this collection`}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        multiple
        title="Add to this collection"
        excludeIds={rows.map((row) => row.media_asset_id)}
        onSelect={addAssets}
      />

      <SaveBar
        dirty={dirty}
        saving={saving}
        status={status}
        onSave={save}
        saveLabel="Save collection"
      />
    </div>
  );
}
