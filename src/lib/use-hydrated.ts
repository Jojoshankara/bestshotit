'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False during server render and the first client render, true afterwards.
 *
 * Uses useSyncExternalStore rather than a setState-in-effect so React schedules
 * the post-hydration render itself instead of cascading an extra one.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
