"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useAppStore } from "./useAppStore";

const subscribe = (cb: () => void) => useAppStore.persist.onFinishHydration(cb);
const getSnapshot = () => useAppStore.persist.hasHydrated();
const getServerSnapshot = () => false;

/**
 * Returns true once the persisted zustand store has rehydrated from
 * localStorage. Uses `useSyncExternalStore` so no React state is set inside an
 * effect. Seeds first-run demo data once hydration completes.
 */
export function useHydrated(): boolean {
  const hydrated = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (hydrated) useAppStore.getState().seedIfEmpty();
  }, [hydrated]);

  return hydrated;
}
