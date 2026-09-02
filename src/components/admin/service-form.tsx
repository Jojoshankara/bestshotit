'use client';

import { useState, type FormEvent } from 'react';
import type { Service, ServiceAddon } from '@/lib/database.types';
import { toMajorInput } from '@/lib/money';

export type ServiceDraft = {
  id?: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  price: string;
  duration_minutes: string;
  cover_asset_id: string;
  is_active: boolean;
};

export type AddonDraft = {
  id?: string;
  service_id: string;
  name: string;
  description: string;
  price: string;
  is_active: boolean;
};

export function serviceToDraft(service?: Service): ServiceDraft {
  return {
    id: service?.id,
    name: service?.name ?? '',
    slug: service?.slug ?? '',
    category: service?.category ?? 'photography',
    description: service?.description ?? '',
    price: service ? toMajorInput(service.price_minor) : '',
    duration_minutes: service?.duration_minutes ? String(service.duration_minutes) : '',
    cover_asset_id: service?.cover_asset_id ?? '',
    is_active: service?.is_active ?? true,
  };
}

export function addonToDraft(addon?: ServiceAddon): AddonDraft {
  return {
    id: addon?.id,
    service_id: addon?.service_id ?? '',
    name: addon?.name ?? '',
    description: addon?.description ?? '',
    price: addon ? toMajorInput(addon.price_minor) : '',
    is_active: addon?.is_active ?? true,
  };
}

/** Mirrors the slug rule in serviceSchema so the field can self-fill. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="field-message">{error}</p>
      ) : hint ? (
        <p className="field-message">{hint}</p>
      ) : null}
    </div>
  );
}

export function ServiceForm({
  draft: initial,
  currency,
  pending,
  errors,
  onSubmit,
  onCancel,
}: {
  draft: ServiceDraft;
  currency: string;
  pending: boolean;
  errors: Record<string, string>;
  onSubmit: (draft: ServiceDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const set = <K extends keyof ServiceDraft>(key: K, value: ServiceDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(draft);
  }

  return (
    <form onSubmit={submit} className="grid gap-5 py-6 md:grid-cols-2">
      <Field id="svc-name" label="Name" error={errors.name}>
        <input
          id="svc-name"
          className={`field-input ${errors.name ? 'field-error' : ''}`}
          value={draft.name}
          onChange={(e) => {
            const name = e.target.value;
            setDraft((d) => ({
              ...d,
              name,
              // Only auto-fill the slug while it is untouched or still tracking
              // the name, so an existing service's URL never shifts silently.
              slug:
                !d.id && (d.slug === '' || d.slug === slugify(d.name))
                  ? slugify(name)
                  : d.slug,
            }));
          }}
        />
      </Field>

      <Field
        id="svc-slug"
        label="Slug"
        error={errors.slug}
        hint="Lowercase letters, numbers and hyphens."
      >
        <input
          id="svc-slug"
          className={`field-input ${errors.slug ? 'field-error' : ''}`}
          value={draft.slug}
          onChange={(e) => set('slug', e.target.value)}
        />
      </Field>

      <Field
        id="svc-category"
        label="Category"
        error={errors.category}
        hint="e.g. photography, videography"
      >
        <input
          id="svc-category"
          className={`field-input ${errors.category ? 'field-error' : ''}`}
          value={draft.category}
          onChange={(e) => set('category', e.target.value)}
        />
      </Field>

      <Field
        id="svc-price"
        label={`Price (${currency})`}
        error={errors.price}
        hint="e.g. 1500 or 1500.50"
      >
        <input
          id="svc-price"
          inputMode="decimal"
          className={`field-input ${errors.price ? 'field-error' : ''}`}
          value={draft.price}
          onChange={(e) => set('price', e.target.value)}
        />
      </Field>

      <Field
        id="svc-duration"
        label="Duration (minutes)"
        error={errors.duration_minutes}
        hint="Optional."
      >
        <input
          id="svc-duration"
          inputMode="numeric"
          className={`field-input ${errors.duration_minutes ? 'field-error' : ''}`}
          value={draft.duration_minutes}
          onChange={(e) => set('duration_minutes', e.target.value)}
        />
      </Field>

      <div className="field">
        <span className="field-label">Visible to customers</span>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.is_active}
            onChange={(e) => set('is_active', e.target.checked)}
          />
          <span className="t-small">{draft.is_active ? 'Active' : 'Hidden'}</span>
        </label>
      </div>

      <div className="md:col-span-2">
        <Field id="svc-description" label="Description" error={errors.description}>
          <textarea
            id="svc-description"
            className={`field-textarea ${errors.description ? 'field-error' : ''}`}
            rows={3}
            value={draft.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
      </div>

      <div className="flex items-center gap-3 md:col-span-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : draft.id ? 'Save service' : 'Create service'}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={onCancel}
          disabled={pending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
