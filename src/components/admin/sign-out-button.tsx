'use client';

import { useTransition } from 'react';
import { signOut } from '@/actions/auth';

export function SignOutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      className="btn btn-quiet"
      disabled={pending}
      onClick={() => startTransition(async () => void (await signOut()))}
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
