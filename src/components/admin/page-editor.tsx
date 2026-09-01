'use client';

import { useState, useTransition } from 'react';
import { SaveBar } from '@/components/admin/save-bar';
import { FormErrorSummary } from '@/components/admin/form-error-summary';
import { useDirtyForm } from '@/components/admin/use-dirty-form';
import { savePageSections } from '@/actions/pages';
import type { PageSection, SectionContent } from '@/lib/database.types';

type Slug = 'home' | 'about' | 'contact';

type EditableSection = {
  id: string;
  section_type: string;
  content: SectionContent;
  sort_order: number;
  is_visible: boolean;
};

const SECTION_LABELS: Record<string, string> = {
  intro: 'Introduction',
  selected_work: 'Selected work',
  about_preview: 'About preview',
  services: 'Disciplines / services',
  contact_cta: 'Contact call to action',
  about_body: 'About body',
  contact_body: 'Contact body',
};

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function PageEditor({
  slug,
  sections: initialSections,
}: {
  slug: Slug;
  sections: PageSection[];
}) {
  const { value, setValue, dirty, commit } = useDirtyForm<EditableSection[]>(
    initialSections.map((section) => ({
      id: section.id,
      section_type: section.section_type,
      content: section.content ?? {},
      sort_order: section.sort_order,
      is_visible: section.is_visible,
    })),
  );

  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function updateContent(index: number, key: string, next: unknown) {
    setValue((current) =>
      current.map((section, i) =>
        i === index
          ? { ...section, content: { ...section.content, [key]: next } }
          : section,
      ),
    );
  }

  function toggleVisible(index: number, visible: boolean) {
    setValue((current) =>
      current.map((section, i) =>
        i === index ? { ...section, is_visible: visible } : section,
      ),
    );
  }

  function move(index: number, delta: number) {
    setValue((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((section, i) => ({ ...section, sort_order: i }));
    });
  }

  function updateItem(
    sectionIndex: number,
    itemIndex: number,
    key: 'title' | 'body',
    next: string,
  ) {
    setValue((current) =>
      current.map((section, i) => {
        if (i !== sectionIndex) return section;
        const items = Array.isArray(section.content.items)
          ? [...section.content.items]
          : [];
        items[itemIndex] = { ...items[itemIndex], [key]: next };
        return { ...section, content: { ...section.content, items } };
      }),
    );
  }

  function addItem(sectionIndex: number) {
    setValue((current) =>
      current.map((section, i) => {
        if (i !== sectionIndex) return section;
        const items = Array.isArray(section.content.items)
          ? [...section.content.items]
          : [];
        items.push({ title: '', body: '' });
        return { ...section, content: { ...section.content, items } };
      }),
    );
  }

  function removeItem(sectionIndex: number, itemIndex: number) {
    setValue((current) =>
      current.map((section, i) => {
        if (i !== sectionIndex) return section;
        const items = Array.isArray(section.content.items)
          ? [...section.content.items]
          : [];
        return {
          ...section,
          content: { ...section.content, items: items.filter((_, j) => j !== itemIndex) },
        };
      }),
    );
  }

  function save() {
    if (saving) return;
    setStatus(null);
    setErrors({});

    startSaving(async () => {
      const result = await savePageSections({
        page_slug: slug,
        sections: value.map((section, index) => ({ ...section, sort_order: index })),
      });

      if (result.ok) {
        commit();
        setStatus({ ok: true, message: result.message });
      } else {
        setErrors(result.fieldErrors ?? {});
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  if (value.length === 0) {
    return (
      <p className="t-body measure">
        This page has no sections in the database. Run{' '}
        <code>supabase/migrations/0003_seed.sql</code> to create them.
      </p>
    );
  }

  return (
    <div>
      <FormErrorSummary errors={errors} />

      <ul className="flex flex-col gap-8">
        {value.map((section, index) => {
          const items = Array.isArray(section.content.items) ? section.content.items : [];

          return (
            <li
              key={section.id}
              className="border p-6"
              style={{
                borderColor: 'var(--border)',
                opacity: section.is_visible ? 1 : 0.6,
              }}
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <h3 className="t-h3">
                  {SECTION_LABELS[section.section_type] ?? section.section_type}
                </h3>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={section.is_visible}
                      onChange={(event) => toggleVisible(index, event.target.checked)}
                    />
                    <span className="t-small">Visible</span>
                  </label>

                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move ${SECTION_LABELS[section.section_type] ?? section.section_type} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => move(index, 1)}
                    disabled={index === value.length - 1}
                    aria-label={`Move ${SECTION_LABELS[section.section_type] ?? section.section_type} down`}
                  >
                    ↓
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-5">
                {'eyebrow' in section.content ? (
                  <div className="field">
                    <label className="field-label" htmlFor={`eyebrow-${section.id}`}>
                      Eyebrow
                    </label>
                    <input
                      id={`eyebrow-${section.id}`}
                      className="field-input"
                      value={str(section.content.eyebrow)}
                      onChange={(event) =>
                        updateContent(index, 'eyebrow', event.target.value)
                      }
                    />
                  </div>
                ) : null}

                <div className="field">
                  <label className="field-label" htmlFor={`heading-${section.id}`}>
                    Heading
                  </label>
                  <input
                    id={`heading-${section.id}`}
                    className="field-input"
                    value={str(section.content.heading)}
                    onChange={(event) =>
                      updateContent(index, 'heading', event.target.value)
                    }
                  />
                </div>

                {'body' in section.content ? (
                  <div className="field">
                    <label className="field-label" htmlFor={`body-${section.id}`}>
                      Body
                    </label>
                    <textarea
                      id={`body-${section.id}`}
                      className="field-textarea"
                      rows={5}
                      value={str(section.content.body)}
                      onChange={(event) => updateContent(index, 'body', event.target.value)}
                    />
                    <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
                      Blank lines start a new paragraph. Plain text only.
                    </p>
                  </div>
                ) : null}

                {'link_label' in section.content ? (
                  <div className="field">
                    <label className="field-label" htmlFor={`link-${section.id}`}>
                      Link label
                    </label>
                    <input
                      id={`link-${section.id}`}
                      className="field-input"
                      value={str(section.content.link_label)}
                      onChange={(event) =>
                        updateContent(index, 'link_label', event.target.value)
                      }
                    />
                  </div>
                ) : null}

                {section.section_type === 'selected_work' ? (
                  <div className="field max-w-[12rem]">
                    <label className="field-label" htmlFor={`limit-${section.id}`}>
                      Number of featured projects
                    </label>
                    <input
                      id={`limit-${section.id}`}
                      type="number"
                      min={1}
                      max={12}
                      className="field-input"
                      value={
                        typeof section.content.limit === 'number'
                          ? section.content.limit
                          : 4
                      }
                      onChange={(event) =>
                        updateContent(index, 'limit', Number(event.target.value))
                      }
                    />
                    <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
                      Which projects appear is set per project, under Projects.
                    </p>
                  </div>
                ) : null}

                {section.section_type === 'services' ? (
                  <div>
                    <p className="field-label">Items</p>
                    <ul className="flex flex-col gap-4">
                      {items.map((item, itemIndex) => (
                        <li
                          key={itemIndex}
                          className="border p-4"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="field">
                            <label
                              className="field-label"
                              htmlFor={`item-title-${section.id}-${itemIndex}`}
                            >
                              Title
                            </label>
                            <input
                              id={`item-title-${section.id}-${itemIndex}`}
                              className="field-input"
                              value={item.title ?? ''}
                              onChange={(event) =>
                                updateItem(index, itemIndex, 'title', event.target.value)
                              }
                            />
                          </div>
                          <div className="field mt-3">
                            <label
                              className="field-label"
                              htmlFor={`item-body-${section.id}-${itemIndex}`}
                            >
                              Description
                            </label>
                            <textarea
                              id={`item-body-${section.id}-${itemIndex}`}
                              className="field-textarea"
                              rows={2}
                              value={item.body ?? ''}
                              onChange={(event) =>
                                updateItem(index, itemIndex, 'body', event.target.value)
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="btn btn-quiet mt-3"
                            onClick={() => removeItem(index, itemIndex)}
                          >
                            Remove item
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="btn btn-quiet mt-3"
                      onClick={() => addItem(index)}
                    >
                      Add item
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <SaveBar dirty={dirty} saving={saving} status={status} onSave={save} />
    </div>
  );
}
