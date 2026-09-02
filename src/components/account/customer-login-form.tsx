'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { signInCustomer } from '@/actions/customer-auth';
import { Field } from '@/components/admin/service-form';

export function CustomerLoginForm({ next }: { next?: string }) {
  const [value, setValue] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      // A successful sign-in redirects, so nothing returns here.
      const result = await signInCustomer({ ...value, next });
      if (result && !result.ok) {
        setMessage(result.message);
        setErrors(result.fieldErrors ?? {});
      }
    });
  }

  return (
    <form onSubmit={submit} className="measure">
      {message ? (
        <p role="alert" className="t-body mb-6">
          {message}
        </p>
      ) : null}

      <div className="flex flex-col gap-5">
        <Field id="cust-email" label="Email" error={errors.email}>
          <input
            id="cust-email"
            type="email"
            autoComplete="email"
            className={`field-input ${errors.email ? 'field-error' : ''}`}
            value={value.email}
            onChange={(e) => setValue({ ...value, email: e.target.value })}
          />
        </Field>

        <Field id="cust-password" label="Password" error={errors.password}>
          <input
            id="cust-password"
            type="password"
            autoComplete="current-password"
            className={`field-input ${errors.password ? 'field-error' : ''}`}
            value={value.password}
            onChange={(e) => setValue({ ...value, password: e.target.value })}
          />
        </Field>

        <div>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </div>
    </form>
  );
}
