'use client';

import { useState, useTransition } from 'react';
import { AssetField } from '@/components/admin/asset-field';
import { SaveBar } from '@/components/admin/save-bar';
import { FormErrorSummary } from '@/components/admin/form-error-summary';
import { useDirtyForm } from '@/components/admin/use-dirty-form';
import { saveSiteSettings } from '@/actions/settings';
import type {
  MediaAsset,
  NavItem,
  SiteSettings,
  SocialLink,
  Theme,
} from '@/lib/database.types';

type Form = {
  site_name: string;
  wordmark: string;
  logo_light_asset_id: string | null;
  logo_dark_asset_id: string | null;
  default_theme: Theme;
  nav_items: NavItem[];
  social_links: SocialLink[];
  contact_email: string;
  contact_phone: string;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  contact_form_enabled: boolean;
};

export function SiteSettingsEditor({
  settings,
  logoLight,
  logoDark,
}: {
  settings: SiteSettings;
  logoLight: MediaAsset | null;
  logoDark: MediaAsset | null;
}) {
  const { value, setValue, dirty, commit } = useDirtyForm<Form>({
    site_name: settings.site_name,
    wordmark: settings.wordmark,
    logo_light_asset_id: settings.logo_light_asset_id,
    logo_dark_asset_id: settings.logo_dark_asset_id,
    default_theme: settings.default_theme,
    nav_items: settings.nav_items,
    social_links: settings.social_links,
    contact_email: settings.contact_email ?? '',
    contact_phone: settings.contact_phone ?? '',
    footer_text: settings.footer_text,
    seo_title: settings.seo_title,
    seo_description: settings.seo_description,
    contact_form_enabled: settings.contact_form_enabled,
  });

  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function set<K extends keyof Form>(key: K, next: Form[K]) {
    setValue((current) => ({ ...current, [key]: next }));
  }

  function updateNav(index: number, changes: Partial<NavItem>) {
    setValue((current) => ({
      ...current,
      nav_items: current.nav_items.map((item, i) =>
        i === index ? { ...item, ...changes } : item,
      ),
    }));
  }

  function moveNav(index: number, delta: number) {
    setValue((current) => {
      const items = [...current.nav_items];
      const target = index + delta;
      if (target < 0 || target >= items.length) return current;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, nav_items: items };
    });
  }

  function updateSocial(index: number, changes: Partial<SocialLink>) {
    setValue((current) => ({
      ...current,
      social_links: current.social_links.map((item, i) =>
        i === index ? { ...item, ...changes } : item,
      ),
    }));
  }

  function save() {
    if (saving) return;
    setStatus(null);
    setErrors({});

    startSaving(async () => {
      const result = await saveSiteSettings({
        ...value,
        contact_email: value.contact_email,
        contact_phone: value.contact_phone,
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

  return (
    <div>
      <FormErrorSummary errors={errors} />

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <section>
          <h2 className="t-h3 mb-6">Brand</h2>

          <div className="flex flex-col gap-6">
            <div className="field">
              <label className="field-label" htmlFor="site-name">
                Site name
              </label>
              <input
                id="site-name"
                className={`field-input ${errors.site_name ? 'field-error' : ''}`}
                value={value.site_name}
                onChange={(event) => set('site_name', event.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="wordmark">
                Header wordmark
              </label>
              <input
                id="wordmark"
                className={`field-input ${errors.wordmark ? 'field-error' : ''}`}
                value={value.wordmark}
                onChange={(event) => set('wordmark', event.target.value)}
              />
              <p className="t-small mt-1" style={{ color: 'var(--text-faint)' }}>
                Used when no logo image is set.
              </p>
            </div>

            <AssetField
              label="Logo — light backgrounds"
              value={value.logo_light_asset_id}
              initialAsset={logoLight}
              imagesOnly
              onChange={(id) => set('logo_light_asset_id', id)}
            />

            <AssetField
              label="Logo — dark backgrounds"
              value={value.logo_dark_asset_id}
              initialAsset={logoDark}
              imagesOnly
              onChange={(id) => set('logo_dark_asset_id', id)}
            />

            <fieldset className="field">
              <legend className="field-label">Default theme for new visitors</legend>
              <div className="flex gap-5">
                {(['light', 'dark', 'system'] as const).map((theme) => (
                  <label key={theme} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="default_theme"
                      checked={value.default_theme === theme}
                      onChange={() => set('default_theme', theme)}
                    />
                    <span className="t-small capitalize">{theme}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <section>
          <h2 className="t-h3 mb-6">Navigation</h2>

          <ul className="flex flex-col gap-4">
            {value.nav_items.map((item, index) => (
              <li
                key={`${item.href}-${index}`}
                className="border p-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="field">
                    <label className="field-label" htmlFor={`nav-label-${index}`}>
                      Label
                    </label>
                    <input
                      id={`nav-label-${index}`}
                      className="field-input"
                      value={item.label}
                      onChange={(event) => updateNav(index, { label: event.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor={`nav-href-${index}`}>
                      Link
                    </label>
                    <input
                      id={`nav-href-${index}`}
                      className="field-input"
                      value={item.href}
                      onChange={(event) => updateNav(index, { href: event.target.value })}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(event) =>
                        updateNav(index, { visible: event.target.checked })
                      }
                    />
                    <span className="t-small">Visible</span>
                  </label>

                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => moveNav(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${item.label} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => moveNav(index, 1)}
                      disabled={index === value.nav_items.length - 1}
                      aria-label={`Move ${item.label} down`}
                    >
                      ↓
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="t-h3 mb-6">Contact & social</h2>

          <div className="flex flex-col gap-6">
            <div className="field">
              <label className="field-label" htmlFor="contact-email-setting">
                Contact email
              </label>
              <input
                id="contact-email-setting"
                type="email"
                className={`field-input ${errors.contact_email ? 'field-error' : ''}`}
                value={value.contact_email}
                onChange={(event) => set('contact_email', event.target.value)}
              />
              {errors.contact_email ? (
                <p className="field-message">{errors.contact_email}</p>
              ) : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="contact-phone-setting">
                Contact phone
              </label>
              <input
                id="contact-phone-setting"
                className="field-input"
                value={value.contact_phone}
                onChange={(event) => set('contact_phone', event.target.value)}
              />
            </div>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={value.contact_form_enabled}
                onChange={(event) => set('contact_form_enabled', event.target.checked)}
              />
              <span className="t-small">Show the contact form</span>
            </label>

            <div>
              <p className="field-label">Social links</p>
              <ul className="flex flex-col gap-3">
                {value.social_links.map((link, index) => (
                  <li
                    key={index}
                    className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
                  >
                    <input
                      className="field-input"
                      aria-label={`Social link ${index + 1} label`}
                      value={link.label}
                      onChange={(event) =>
                        updateSocial(index, { label: event.target.value })
                      }
                    />
                    <input
                      className="field-input"
                      aria-label={`Social link ${index + 1} URL`}
                      value={link.href}
                      onChange={(event) =>
                        updateSocial(index, { href: event.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() =>
                        set(
                          'social_links',
                          value.social_links.filter((_, i) => i !== index),
                        )
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className="btn btn-quiet mt-3"
                onClick={() =>
                  set('social_links', [...value.social_links, { label: '', href: '' }])
                }
              >
                Add social link
              </button>
            </div>
          </div>
        </section>

        <section>
          <h2 className="t-h3 mb-6">Footer & SEO</h2>

          <div className="flex flex-col gap-6">
            <div className="field">
              <label className="field-label" htmlFor="footer-text">
                Footer text
              </label>
              <input
                id="footer-text"
                className="field-input"
                value={value.footer_text}
                onChange={(event) => set('footer_text', event.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="seo-title">
                Default SEO title
              </label>
              <input
                id="seo-title"
                className={`field-input ${errors.seo_title ? 'field-error' : ''}`}
                value={value.seo_title}
                onChange={(event) => set('seo_title', event.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="seo-description">
                Default SEO description
              </label>
              <textarea
                id="seo-description"
                className="field-textarea"
                rows={3}
                value={value.seo_description}
                onChange={(event) => set('seo_description', event.target.value)}
              />
            </div>
          </div>
        </section>
      </div>

      <SaveBar dirty={dirty} saving={saving} status={status} onSave={save} />
    </div>
  );
}
