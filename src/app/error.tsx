'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The digest is enough to find the real stack in the server logs; visitors
    // never see it.
    console.error('Unhandled error', error.digest);
  }, [error]);

  return (
    <main id="main" className="flex min-h-[70vh] flex-1 items-center">
      <div className="page">
        <p className="t-meta">Something went wrong</p>
        <h1 className="t-h1 mt-5 max-w-[18ch]">This page couldn&rsquo;t be loaded.</h1>
        <p className="t-body mt-5 max-w-[44ch]">
          The problem has been logged. Try again in a moment.
        </p>
        <button type="button" onClick={reset} className="btn mt-9">
          Try again
        </button>
      </div>
    </main>
  );
}
