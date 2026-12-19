"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Media query that is `false` on the server and during hydration, so markup always matches. */
export function useMedia(query: string) {
  const subscribe = useCallback((notify: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", notify);
    return () => list.removeEventListener("change", notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
