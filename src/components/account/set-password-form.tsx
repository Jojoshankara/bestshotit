'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
import { Field } from '@/components/admin/service-form';

/**
 * Completes account setup from the one-time link.
 *
 * The link carries a recovery session that the Supabase browser client picks
 * up from the URL. No password ever travels in an email — the customer sets
 * one here, and Supabase hashes it. The link is single-use and expires, so a
 * stale one lands on the "link no longer valid" state rather than a form that
 * silently fails.
 */
export function SetPasswordForm() {
  const [ready, setReady] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // The client exchanges the code in the URL for a session on load; give it
    // a moment, then confirm we actually have one. Every state change happens
    // inside this callback rather than synchronously in the effect body, which
    // would re-render before the browser has had a chance to paint.
    const timer = setTimeout(async () => {
      const supabase = createClient();
      if (!supabase) {
        setReady('invalid');
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setReady(session ? 'ready' : 'invalid');
    }, 600);

    return () => clearTimeout(timer);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    router.push('/account');
    router.refresh();
  }

  if (ready === 'checking') {
    return <p className="t-body">Checking your link…</p>;
  }

  if (ready === 'invalid') {
    return (
      <div className="measure">
        <p className="t-body mb-4">
          That link is no longer valid. Setup links are single-use and expire.
        </p>
        <p className="t-body" style={{ color: 'var(--text-muted)' }}>
          Ask us to send a new one, or sign in if you have already set a password.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="measure">
      {error ? (
        <p role="alert" className="t-body mb-6">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-5">
        <Field id="new-password" label="Choose a password" hint="At least 8 characters.">
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            className="field-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <Field id="confirm-password" label="Confirm password">
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            className="field-input"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>

        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Set password'}
          </button>
        </div>
      </div>
    </form>
  );
}
