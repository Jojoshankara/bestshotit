'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Tracks a form's values against the last saved snapshot.
 *
 * Gives the editors three things they all need: a `dirty` flag for the save
 * bar, a browser beforeunload prompt, and an in-app guard for link clicks
 * (Next's client router does not fire beforeunload).
 */
export function useDirtyForm<T>(initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initial));

  const serialised = useMemo(() => JSON.stringify(value), [value]);
  const dirty = serialised !== savedSnapshot;

  /** Replace both the values and the baseline, e.g. after a server refetch. */
  const markSaved = useCallback((next: T) => {
    setValue(next);
    setSavedSnapshot(JSON.stringify(next));
  }, []);

  /** Commit the current values as the new baseline after a confirmed write. */
  const commit = useCallback(() => {
    setSavedSnapshot(serialised);
  }, [serialised]);

  useEffect(() => {
    if (!dirty) return;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }

    function onClick(event: MouseEvent) {
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('#') || anchor.getAttribute('target') === '_blank') return;
      if (!window.confirm('You have unsaved changes. Leave this page and discard them?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  return { value, setValue, dirty, commit, markSaved };
}
