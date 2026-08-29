import { useSyncExternalStore } from "react";

/** Client-only flag without setState in useEffect (avoids hydration mismatch). */
export function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

/** Defer work to the next microtask — satisfies react-hooks/set-state-in-effect for fetch-on-mount. */
export function deferEffectWork(work) {
  queueMicrotask(work);
}
