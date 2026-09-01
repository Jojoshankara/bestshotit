'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AssetField } from '@/components/admin/asset-field';
import { SaveBar } from '@/components/admin/save-bar';
import { FormErrorSummary } from '@/components/admin/form-error-summary';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { useDirtyForm } from '@/components/admin/use-dirty-form';
import { createProject, updateProject } from '@/actions/projects';
import { slugify } from '@/lib/validation';
import type { MediaAsset, ProjectDetail, PublishStatus } from '@/lib/database.types';

type Form = {
  title: string;
  slug: string;
  short_description: string;
  description: string;
  category: string;
  client: string;
  project_year: string;
  credits: string;
  location: string;
  cover_asset_id: string | null;
  is_featured: boolean;
  featured_order: number;
  status: PublishStatus;
  seo_title: string;
  seo_description: string;
};

function toForm(project: ProjectDetail | null): Form {
  return {
    title: project?.title ?? '',
    slug: project?.slug ?? '',
    short_description: project?.short_description ?? '',
    description: project?.description ?? '',
    category: project?.category ?? '',
    client: project?.client ?? '',
    project_year: project?.project_year?.toString() ?? '',
    credits: project?.credits ?? '',
    location: project?.location ?? '',
    cover_asset_id: project?.cover_asset_id ?? null,
    is_featured: project?.is_featured ?? false,
    featured_order: project?.featured_order ?? 0,
    status: project?.status ?? 'draft',
    seo_title: project?.seo_title ?? '',
    seo_description: project?.seo_description ?? '',
  };
}

export function ProjectEditor({
  project,
  cover,
}: {
  project: ProjectDetail | null;
  cover: MediaAsset | null;
}) {
  const isNew = project === null;
  const originalSlug = project?.slug ?? '';
  const wasPublished = project?.status === 'published';

  const { value, setValue, dirty, commit } = useDirtyForm<Form>(toForm(project));
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [confirmSlugChange, setConfirmSlugChange] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const router = useRouter();

  function set<K extends keyof Form>(key: K, next: Form[K]) {
    setValue((current) => ({ ...current, [key]: next }));
  }

  function onTitleChange(next: string) {
    setValue((current) => ({
      ...current,
      title: next,
      slug: slugTouched ? current.slug : slugify(next),
    }));
  }

  function persist(acknowledge: boolean) {
    setStatus(null);
    setErrors({});

    startSaving(async () => {
      const payload = { ...value };

      if (isNew) {
        const result = await createProject(payload, {
          acknowledgePublishWarnings: acknowledge,
        });

        if (result.ok && result.data) {
          commit();
          router.push(`/admin/projects/${result.data.id}`);
          return;
        }

        if (!result.ok) {
          setErrors(result.fieldErrors ?? {});
          setStatus({ ok: false, message: result.message });
          if (!acknowledge && value.status === 'published' && !value.cover_asset_id) {
            setConfirmPublish(true);
          }
        }
        return;
      }

      const result = await updateProject(project.id, payload, {
        acknowledgePublishWarnings: acknowledge,
      });

      if (result.ok) {
        commit();
        setStatus({ ok: true, message: result.message });
        setConfirmPublish(false);
        setConfirmSlugChange(false);
        router.refresh();
      } else {
        setErrors(result.fieldErrors ?? {});
        setStatus({ ok: false, message: result.message });
        if (!acknowledge && value.status === 'published' && !value.cover_asset_id) {
          setConfirmPublish(true);
        }
      }
    });
  }

  function save() {
    if (saving) return;

    // Changing a published slug breaks existing links — make it a decision.
    if (!isNew && wasPublished && value.slug !== originalSlug) {
      setConfirmSlugChange(true);
      return;
    }

    persist(false);
  }

  return (
    <div>
      <FormErrorSummary errors={errors} />

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-6">
          <div className="field">
            <label className="field-label" htmlFor="project-title">
              Title
            </label>
            <input
              id="project-title"
              className={`field-input ${errors.title ? 'field-error' : ''}`}
              value={value.title}
              onChange={(event) => onTitleChange(event.target.value)}
            />
            {errors.title ? <p className="field-message">{errors.title}</p> : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-slug">
              Slug
            </label>
            <input
              id="project-slug"
              className={`field-input ${errors.slug ? 'field-error' : ''}`}
              value={value.slug}
              onChange={(event) => {
                setSlugTouched(true);
                set('slug', event.target.value);
              }}
              aria-describedby="project-slug-hint"
            />
            <p
              id="project-slug-hint"
              className="t-small mt-1"
              style={{ color: 'var(--text-faint)' }}
            >
              Public address: /projects/{value.slug || '…'}
            </p>
            {errors.slug ? <p className="field-message">{errors.slug}</p> : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-short">
              Short description
            </label>
            <textarea
              id="project-short"
              className="field-textarea"
              rows={2}
              value={value.short_description}
              onChange={(event) => set('short_description', event.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-description">
              Description
            </label>
            <textarea
              id="project-description"
              className="field-textarea"
              rows={8}
              value={value.description}
              onChange={(event) => set('description', event.target.value)}
            />
            <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
              Blank lines start a new paragraph. Plain text only.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {(
              [
                ['category', 'Category'],
                ['client', 'Client'],
                ['project_year', 'Year'],
                ['location', 'Location'],
              ] as const
            ).map(([key, label]) => (
              <div className="field" key={key}>
                <label className="field-label" htmlFor={`project-${key}`}>
                  {label}
                </label>
                <input
                  id={`project-${key}`}
                  className={`field-input ${errors[key] ? 'field-error' : ''}`}
                  inputMode={key === 'project_year' ? 'numeric' : undefined}
                  value={value[key]}
                  onChange={(event) => set(key, event.target.value)}
                />
                {errors[key] ? <p className="field-message">{errors[key]}</p> : null}
              </div>
            ))}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-credits">
              Credits
            </label>
            <textarea
              id="project-credits"
              className="field-textarea"
              rows={3}
              value={value.credits}
              onChange={(event) => set('credits', event.target.value)}
            />
          </div>
        </div>

        <aside className="flex flex-col gap-8">
          <AssetField
            label="Cover"
            hint="Shown on the projects index and used for link previews."
            value={value.cover_asset_id}
            initialAsset={cover}
            onChange={(id) => set('cover_asset_id', id)}
          />

          <fieldset className="field">
            <legend className="field-label">Status</legend>
            <div className="flex flex-col gap-2">
              {(['draft', 'published'] as const).map((option) => (
                <label key={option} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="status"
                    checked={value.status === option}
                    onChange={() => set('status', option)}
                  />
                  <span className="t-small capitalize">{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={value.is_featured}
                onChange={(event) => set('is_featured', event.target.checked)}
              />
              <span className="t-small">Feature on the homepage</span>
            </label>

            {value.is_featured ? (
              <div className="field mt-4 max-w-[10rem]">
                <label className="field-label" htmlFor="featured-order">
                  Featured order
                </label>
                <input
                  id="featured-order"
                  type="number"
                  min={0}
                  className="field-input"
                  value={value.featured_order}
                  onChange={(event) => set('featured_order', Number(event.target.value))}
                />
                <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
                  Lower numbers appear first.
                </p>
              </div>
            ) : null}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-seo-title">
              SEO title
            </label>
            <input
              id="project-seo-title"
              className="field-input"
              value={value.seo_title}
              onChange={(event) => set('seo_title', event.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="project-seo-description">
              SEO description
            </label>
            <textarea
              id="project-seo-description"
              className="field-textarea"
              rows={3}
              value={value.seo_description}
              onChange={(event) => set('seo_description', event.target.value)}
            />
          </div>
        </aside>
      </div>

      <SaveBar
        dirty={dirty || isNew}
        saving={saving}
        status={status}
        onSave={save}
        saveLabel={isNew ? 'Create project' : 'Save Changes'}
      />

      <ConfirmDialog
        open={confirmSlugChange}
        title="Change the published URL?"
        description={`Visitors and search engines currently reach this project at /projects/${originalSlug}. After saving, that address will return a 404 and the project will live at /projects/${value.slug}.`}
        confirmLabel="Change the URL"
        onCancel={() => setConfirmSlugChange(false)}
        onConfirm={() => persist(false)}
      />

      <ConfirmDialog
        open={confirmPublish}
        title="Publish without a cover?"
        description="This project has no cover image, so it will show an empty tile on the projects index."
        confirmLabel="Publish anyway"
        onCancel={() => setConfirmPublish(false)}
        onConfirm={() => persist(true)}
      />
    </div>
  );
}
