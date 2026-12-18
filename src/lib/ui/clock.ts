/**
 * The time and time zone a page is drawn with. The server and the browser's first render must
 * draw the same (hydration), so until the page has hydrated both use the server's: the time
 * it rendered the page, and the zone it rendered in (the root loader's, `__root.tsx`). After
 * that, the browser's own: the time now and its local zone.
 *
 * Pass them on: `relativeTime(iso, lang, now)`, `date.toLocaleString(lang, { timeZone })`,
 * `isRunningIn(entry, region, new Date(now))`. Never read the clock or the local zone in render.
 */
import { useHydrated, useLoaderData } from '@tanstack/react-router';

/** The server renders in UTC: it cannot know the visitor's zone (yet) */
export const SERVER_TIME_ZONE = 'UTC';

/**
 * The live clock, for the hooks below only: to the minute, so what is worked out from it
 * (`useMemo` on `now`) holds between renders. Pages show nothing finer.
 */
const liveNow = () => Math.floor(Date.now() / 60_000) * 60_000;

/** Epoch ms to draw with: the server's render time while hydrating, then now */
export function useNow(): number {
  const renderedAt = useLoaderData({ from: '__root__', select: (data) => data.renderedAt });
  return useHydrated() ? liveNow() : renderedAt;
}

/** The zone to format dates in: the server's while hydrating, then undefined (the local one) */
export function useTimeZone(): string | undefined {
  const timeZone = useLoaderData({ from: '__root__', select: (data) => data.timeZone });
  return useHydrated() ? undefined : timeZone;
}
