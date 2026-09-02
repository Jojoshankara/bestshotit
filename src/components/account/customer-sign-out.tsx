'use client';

import { useTransition } from 'react';
import { signOutCustomer } from '@/actions/customer-auth';

export function CustomerSignOut() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-quiet"
      disabled={pending}
      onClick={() => startTransition(() => signOutCustomer())}
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
