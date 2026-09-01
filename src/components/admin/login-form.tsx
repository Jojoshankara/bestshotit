'use client';

import { useState, useTransition } from 'react';
import { signIn } from '@/actions/auth';
import { isSupabaseConfigured } from '@/lib/env';

export function LoginForm({ next }: { next?: string }) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const payload = {
      email: String(data.get('email') ?? ''),
      password: String(data.get('password') ?? ''),
      next,
    };

    setMessage(null);
    setErrors({});

    startTransition(async () => {
      const result = await signIn(payload);
      // A successful sign-in redirects and never returns.
      if (result && !result.ok) {
        setErrors(result.fieldErrors ?? {});
        setMessage(result.message);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className={`field-input ${errors.email ? 'field-error' : ''}`}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'email-error' : undefined}
        />
        {errors.email ? (
          <p id="email-error" className="field-message">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="field mt-5">
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`field-input ${errors.password ? 'field-error' : ''}`}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'password-error' : undefined}
        />
        {errors.password ? (
          <p id="password-error" className="field-message">
            {errors.password}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        className="btn btn-primary mt-7 w-full"
        disabled={pending || !configured}
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>

      <p role="alert" aria-live="assertive" className="field-message mt-4 min-h-[1.25rem]">
        {message ?? ''}
      </p>
    </form>
  );
}
