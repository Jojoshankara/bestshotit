'use client';

import { useRef, useState, useTransition } from 'react';
import { submitContactForm } from '@/actions/contact';

type Errors = Record<string, string>;

export function ContactForm() {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      message: String(data.get('message') ?? ''),
      website: String(data.get('website') ?? ''),
    };

    setStatus(null);
    setErrors({});

    startTransition(async () => {
      const result = await submitContactForm(payload);
      if (result.ok) {
        setStatus({ ok: true, message: result.message });
        formRef.current?.reset();
      } else {
        setErrors(result.fieldErrors ?? {});
        setStatus({ ok: false, message: result.message });
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="max-w-[42rem]">
      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute h-px w-px overflow-hidden opacity-0">
        <label htmlFor="website">Leave this field empty</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="field">
          <label className="field-label" htmlFor="contact-name">
            Name
          </label>
          <input
            id="contact-name"
            name="name"
            className={`field-input ${errors.name ? 'field-error' : ''}`}
            required
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
          />
          {errors.name ? (
            <p id="contact-name-error" className="field-message">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="contact-email">
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            className={`field-input ${errors.email ? 'field-error' : ''}`}
            required
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
          />
          {errors.email ? (
            <p id="contact-email-error" className="field-message">
              {errors.email}
            </p>
          ) : null}
        </div>
      </div>

      <div className="field mt-6">
        <label className="field-label" htmlFor="contact-message">
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          className={`field-textarea ${errors.message ? 'field-error' : ''}`}
          required
          rows={6}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : undefined}
        />
        {errors.message ? (
          <p id="contact-message-error" className="field-message">
            {errors.message}
          </p>
        ) : null}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Sending…' : 'Send message'}
        </button>

        <p
          role="status"
          aria-live="polite"
          className="t-small"
          style={{ color: status?.ok === false ? '#a8332a' : 'var(--text-muted)' }}
        >
          {status?.message ?? ''}
        </p>
      </div>
    </form>
  );
}
