import { useCallback, useSyncExternalStore } from 'react';

/**
 * Whether a media query matches, live. False on the server and while hydrating (the window is
 * unknown there), so layout belongs in CSS; this is for what CSS cannot do (what a click does).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
