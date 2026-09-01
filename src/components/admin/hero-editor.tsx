'use client';

import { useState, useTransition } from 'react';
import { AssetField } from '@/components/admin/asset-field';
import { SaveBar } from '@/components/admin/save-bar';
import { FormErrorSummary } from '@/components/admin/form-error-summary';
import { useDirtyForm } from '@/components/admin/use-dirty-form';
import { saveHeroSettings } from '@/actions/settings';
import { publicUrl } from '@/lib/media';
import type { HeroSettingsWithAssets } from '@/lib/queries/settings';
import type { MediaAsset } from '@/lib/database.types';

type Form = {
  enabled: boolean;
  title: string;
  cta_label: string;
  hero_asset_id: string | null;
  poster_asset_id: string | null;
  overlay_opacity: number;
  focal_x: number;
  focal_y: number;
  display_mode: 'once_per_session' | 'every_load';
  transition_duration: number;
};

function toForm(hero: HeroSettingsWithAssets): Form {
  return {
    enabled: hero.enabled,
    title: hero.title,
    cta_label: hero.cta_label,
    hero_asset_id: hero.hero_asset_id,
    poster_asset_id: hero.poster_asset_id,
    overlay_opacity: Number(hero.overlay_opacity),
    focal_x: Number(hero.focal_x),
    focal_y: Number(hero.focal_y),
    display_mode: hero.display_mode,
    transition_duration: hero.transition_duration,
  };
}

export function HeroEditor({ hero }: { hero: HeroSettingsWithAssets }) {
  const { value, setValue, dirty, commit } = useDirtyForm<Form>(toForm(hero));
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [heroAsset, setHeroAsset] = useState<MediaAsset | null>(hero.hero_asset);
  const [posterAsset, setPosterAsset] = useState<MediaAsset | null>(hero.poster_asset);

  function set<K extends keyof Form>(key: K, next: Form[K]) {
    setValue((current) => ({ ...current, [key]: next }));
  }

  function save() {
    if (saving) return;
    setStatus(null);
    setErrors({});

    startSaving(async () => {
      const result = await saveHeroSettings(value);
      if (result.ok) {
        // Only now is the form considered clean.
        commit();
        setStatus({ ok: true, message: result.message });
      } else {
        setErrors(result.fieldErrors ?? {});
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  const heroUrl = publicUrl(heroAsset);
  const posterUrl = publicUrl(posterAsset);
  const previewUrl =
    posterUrl ?? (heroAsset?.mime_type.startsWith('image/') ? heroUrl : null);
  const videoWithoutPoster =
    Boolean(heroAsset?.mime_type.startsWith('video/')) && !posterAsset;

  return (
    <div>
      <FormErrorSummary errors={errors} />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="flex flex-col gap-8">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={value.enabled}
              onChange={(event) => set('enabled', event.target.checked)}
              className="mt-1"
            />
            <span>
              <span className="t-h3 block">Show the entrance hero</span>
              <span className="t-small block" style={{ color: 'var(--text-muted)' }}>
                When off, visitors land directly on the homepage content.
              </span>
            </span>
          </label>

          <div className="field">
            <label className="field-label" htmlFor="hero-title">
              Hero title
            </label>
            <input
              id="hero-title"
              className={`field-input ${errors.title ? 'field-error' : ''}`}
              value={value.title}
              onChange={(event) => set('title', event.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="hero-cta">
              Call-to-action label
            </label>
            <input
              id="hero-cta"
              className={`field-input ${errors.cta_label ? 'field-error' : ''}`}
              value={value.cta_label}
              onChange={(event) => set('cta_label', event.target.value)}
            />
            <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
              Activating it reveals the landing page beneath the hero.
            </p>
          </div>

          <AssetField
            label="Hero media"
            hint="An MP4 or WebM video, or a still/animated image. Video plays muted and looping."
            value={value.hero_asset_id}
            initialAsset={hero.hero_asset}
            onChange={(id, asset) => {
              set('hero_asset_id', id);
              setHeroAsset(asset);
            }}
          />

          <AssetField
            label="Video poster"
            hint="Shown while video loads, and instead of video for reduced-motion visitors."
            value={value.poster_asset_id}
            initialAsset={hero.poster_asset}
            imagesOnly
            onChange={(id, asset) => {
              set('poster_asset_id', id);
              setPosterAsset(asset);
            }}
          />

          {videoWithoutPoster ? (
            <p className="t-small" style={{ color: '#a8332a' }}>
              This hero uses video with no poster. Visitors on slow connections, and anyone
              using reduced motion, will see a flat background instead.
            </p>
          ) : null}

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="hero-overlay">
                Overlay opacity — {value.overlay_opacity.toFixed(2)}
              </label>
              <input
                id="hero-overlay"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={value.overlay_opacity}
                onChange={(event) => set('overlay_opacity', Number(event.target.value))}
                className="w-full"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="hero-duration">
                Transition duration (ms)
              </label>
              <input
                id="hero-duration"
                type="number"
                min={300}
                max={1200}
                step={50}
                className={`field-input ${errors.transition_duration ? 'field-error' : ''}`}
                value={value.transition_duration}
                onChange={(event) => set('transition_duration', Number(event.target.value))}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="hero-focal-x">
                Focal point X — {value.focal_x}%
              </label>
              <input
                id="hero-focal-x"
                type="range"
                min={0}
                max={100}
                value={value.focal_x}
                onChange={(event) => set('focal_x', Number(event.target.value))}
                className="w-full"
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="hero-focal-y">
                Focal point Y — {value.focal_y}%
              </label>
              <input
                id="hero-focal-y"
                type="range"
                min={0}
                max={100}
                value={value.focal_y}
                onChange={(event) => set('focal_y', Number(event.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <fieldset className="field">
            <legend className="field-label">Display behaviour</legend>
            <div className="flex flex-col gap-2">
              {(
                [
                  ['once_per_session', 'Once per browser session'],
                  ['every_load', 'Every time the homepage loads'],
                ] as const
              ).map(([mode, label]) => (
                <label key={mode} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="display_mode"
                    value={mode}
                    checked={value.display_mode === mode}
                    onChange={() => set('display_mode', mode)}
                  />
                  <span className="t-small">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {/* Live preview */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="field-label">Preview</p>
          <div
            className="media-frame flex items-center justify-center border"
            style={{
              aspectRatio: '9 / 16',
              borderColor: 'var(--border)',
              maxHeight: '32rem',
            }}
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: `${value.focal_x}% ${value.focal_y}%` }}
              />
            ) : heroUrl && heroAsset?.mime_type.startsWith('video/') ? (
              <video
                key={heroUrl}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ objectPosition: `${value.focal_x}% ${value.focal_y}%` }}
                autoPlay
                muted
                loop
                playsInline
              >
                <source src={heroUrl} type={heroAsset.mime_type} />
              </video>
            ) : (
              <div className="media-empty absolute inset-0">
                <span className="t-meta">No hero media</span>
              </div>
            )}

            <div
              className="absolute inset-0"
              style={{ background: `rgb(var(--overlay) / ${value.overlay_opacity})` }}
            />

            <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
              <p
                className="t-h2"
                style={{ color: '#fff', fontFamily: 'var(--font-serif)' }}
              >
                {value.title || 'Hero title'}
              </p>
              <span
                className="mt-5 inline-block border px-5 py-2 text-[0.6875rem] tracking-[0.14em] uppercase"
                style={{ borderColor: 'rgb(255 255 255 / 0.55)', color: '#fff' }}
              >
                {value.cta_label || 'CTA'}
              </span>
            </div>
          </div>

          {!value.enabled ? (
            <p className="t-small mt-3" style={{ color: 'var(--text-faint)' }}>
              The hero is currently switched off and will not appear on the site.
            </p>
          ) : null}
        </div>
      </div>

      <SaveBar dirty={dirty} saving={saving} status={status} onSave={save} />
    </div>
  );
}
