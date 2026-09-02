'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import {
  ServiceForm,
  serviceToDraft,
  addonToDraft,
  Field,
  type AddonDraft,
  type ServiceDraft,
} from '@/components/admin/service-form';
import {
  deleteAddon,
  deleteService,
  reorderServices,
  saveAddon,
  saveService,
} from '@/actions/services';
import { formatMoney } from '@/lib/money';
import type { Service, ServiceAddon } from '@/lib/database.types';

export function ServicesEditor({
  services: initialServices,
  addons: initialAddons,
  currency,
}: {
  services: Service[];
  addons: ServiceAddon[];
  currency: string;
}) {
  const [services, setServices] = useState(initialServices);
  const [editing, setEditing] = useState<ServiceDraft | null>(null);
  const [addonDraft, setAddonDraft] = useState<AddonDraft | null>(null);
  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [deletingAddon, setDeletingAddon] = useState<ServiceAddon | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submitService(draft: ServiceDraft) {
    startTransition(async () => {
      const result = await saveService(draft);
      setStatus(result);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) {
        setEditing(null);
        router.refresh();
      }
    });
  }

  function submitAddon(draft: AddonDraft) {
    startTransition(async () => {
      const result = await saveAddon({
        ...draft,
        // An empty select means "applies to any service".
        service_id: draft.service_id === '' ? '' : draft.service_id,
      });
      setStatus(result);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      if (result.ok) {
        setAddonDraft(null);
        router.refresh();
      }
    });
  }

  function move(index: number, delta: number) {
    setServices((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setOrderDirty(true);
    setStatus(null);
  }

  function saveOrder() {
    startTransition(async () => {
      const result = await reorderServices(services.map((s) => s.id));
      setStatus(result);
      if (result.ok) {
        setOrderDirty(false);
        router.refresh();
      }
    });
  }

  function removeService(service: Service) {
    startTransition(async () => {
      const result = await deleteService(service.id);
      setStatus(result);
      if (result.ok) {
        setServices((c) => c.filter((s) => s.id !== service.id));
        setDeletingService(null);
        router.refresh();
      }
    });
  }

  function removeAddon(addon: ServiceAddon) {
    startTransition(async () => {
      const result = await deleteAddon(addon.id);
      setStatus(result);
      if (result.ok) {
        setDeletingAddon(null);
        router.refresh();
      }
    });
  }

  return (
    <div>
      <p
        role="status"
        aria-live="polite"
        className="t-small mb-6"
        style={{ color: 'var(--text-muted)' }}
      >
        {status?.message ?? `${services.length} services · ${initialAddons.length} add-ons`}
      </p>

      {/* ---------------- services ---------------- */}
      <section className="mb-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-h3">Services</h2>
          <div className="flex items-center gap-3">
            {orderDirty ? (
              <button className="btn btn-quiet" onClick={saveOrder} disabled={pending}>
                Save order
              </button>
            ) : null}
            <button
              className="btn"
              onClick={() => {
                setErrors({});
                setEditing(serviceToDraft());
              }}
              disabled={pending}
            >
              New service
            </button>
          </div>
        </div>

        {editing && !editing.id ? (
          <div className="hairline mb-6">
            <ServiceForm
              draft={editing}
              currency={currency}
              pending={pending}
              errors={errors}
              onSubmit={submitService}
              onCancel={() => setEditing(null)}
            />
          </div>
        ) : null}

        {services.length === 0 ? (
          <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
            No services yet. Create one and it will appear on the booking form.
          </p>
        ) : (
          <ul className="hairline">
            {services.map((service, index) => (
              <li
                key={service.id}
                className="border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="t-body">
                      {service.name}
                      {service.is_active ? null : (
                        <span className="t-small" style={{ color: 'var(--text-faint)' }}>
                          {' '}
                          · hidden
                        </span>
                      )}
                    </p>
                    <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                      {service.category} ·{' '}
                      {formatMoney(service.price_minor, service.currency)}
                      {service.duration_minutes ? ` · ${service.duration_minutes} min` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      className="btn btn-quiet"
                      onClick={() => move(index, -1)}
                      disabled={pending || index === 0}
                      aria-label={`Move ${service.name} up`}
                    >
                      ↑
                    </button>
                    <button
                      className="btn btn-quiet"
                      onClick={() => move(index, 1)}
                      disabled={pending || index === services.length - 1}
                      aria-label={`Move ${service.name} down`}
                    >
                      ↓
                    </button>
                    <button
                      className="btn btn-quiet"
                      onClick={() => {
                        setErrors({});
                        setEditing(serviceToDraft(service));
                      }}
                      disabled={pending}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-quiet"
                      onClick={() => setDeletingService(service)}
                      disabled={pending}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {editing?.id === service.id ? (
                  <ServiceForm
                    draft={editing}
                    currency={currency}
                    pending={pending}
                    errors={errors}
                    onSubmit={submitService}
                    onCancel={() => setEditing(null)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- add-ons ---------------- */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="t-h3">Add-ons</h2>
          <button
            className="btn"
            onClick={() => {
              setErrors({});
              setAddonDraft(addonToDraft());
            }}
            disabled={pending}
          >
            New add-on
          </button>
        </div>

        {addonDraft ? (
          <form
            className="hairline grid gap-5 py-6 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              submitAddon(addonDraft);
            }}
          >
            <Field id="addon-name" label="Name" error={errors.name}>
              <input
                id="addon-name"
                className={`field-input ${errors.name ? 'field-error' : ''}`}
                value={addonDraft.name}
                onChange={(e) => setAddonDraft({ ...addonDraft, name: e.target.value })}
              />
            </Field>

            <Field
              id="addon-price"
              label={`Price (${currency})`}
              error={errors.price}
              hint="e.g. 300"
            >
              <input
                id="addon-price"
                inputMode="decimal"
                className={`field-input ${errors.price ? 'field-error' : ''}`}
                value={addonDraft.price}
                onChange={(e) => setAddonDraft({ ...addonDraft, price: e.target.value })}
              />
            </Field>

            <Field
              id="addon-service"
              label="Applies to"
              hint="Leave as “Any service” to offer it everywhere."
            >
              <select
                id="addon-service"
                className="field-select"
                value={addonDraft.service_id}
                onChange={(e) =>
                  setAddonDraft({ ...addonDraft, service_id: e.target.value })
                }
              >
                <option value="">Any service</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="field">
              <span className="field-label">Visible to customers</span>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={addonDraft.is_active}
                  onChange={(e) =>
                    setAddonDraft({ ...addonDraft, is_active: e.target.checked })
                  }
                />
                <span className="t-small">
                  {addonDraft.is_active ? 'Active' : 'Hidden'}
                </span>
              </label>
            </div>

            <div className="md:col-span-2">
              <Field id="addon-description" label="Description" error={errors.description}>
                <textarea
                  id="addon-description"
                  className="field-textarea"
                  rows={2}
                  value={addonDraft.description}
                  onChange={(e) =>
                    setAddonDraft({ ...addonDraft, description: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="flex items-center gap-3 md:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? 'Saving…' : addonDraft.id ? 'Save add-on' : 'Create add-on'}
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setAddonDraft(null)}
                disabled={pending}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {initialAddons.length === 0 ? (
          <p className="t-body measure" style={{ color: 'var(--text-muted)' }}>
            No add-ons yet.
          </p>
        ) : (
          <ul className="hairline">
            {initialAddons.map((addon) => {
              const scope = addon.service_id
                ? (services.find((s) => s.id === addon.service_id)?.name ??
                  'Unknown service')
                : 'Any service';
              return (
                <li
                  key={addon.id}
                  className="flex flex-wrap items-center justify-between gap-4 border-b py-4"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0">
                    <p className="t-body">
                      {addon.name}
                      {addon.is_active ? null : (
                        <span className="t-small" style={{ color: 'var(--text-faint)' }}>
                          {' '}
                          · hidden
                        </span>
                      )}
                    </p>
                    <p className="t-small" style={{ color: 'var(--text-muted)' }}>
                      {scope} · {formatMoney(addon.price_minor, currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="btn btn-quiet"
                      onClick={() => {
                        setErrors({});
                        setAddonDraft(addonToDraft(addon));
                      }}
                      disabled={pending}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-quiet"
                      onClick={() => setDeletingAddon(addon)}
                      disabled={pending}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deletingService !== null}
        title={`Delete “${deletingService?.name}”?`}
        description="Existing bookings keep the name and price they were sold at, so their totals will not change."
        confirmLabel="Delete service"
        destructive
        onCancel={() => setDeletingService(null)}
        onConfirm={() => {
          if (deletingService) removeService(deletingService);
        }}
      />

      <ConfirmDialog
        open={deletingAddon !== null}
        title={`Delete “${deletingAddon?.name}”?`}
        description="Existing bookings keep the name and price they were sold at."
        confirmLabel="Delete add-on"
        destructive
        onCancel={() => setDeletingAddon(null)}
        onConfirm={() => {
          if (deletingAddon) removeAddon(deletingAddon);
        }}
      />
    </div>
  );
}
