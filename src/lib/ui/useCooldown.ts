import { useHydrated } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

/** Whole seconds until `readyAt` (ms since the epoch), never below 0 */
export const secondsLeft = (readyAt: number, now: number): number =>
  Math.max(0, Math.ceil((readyAt - now) / 1000));

/**
 * The seconds left until `readyAt`, kept current (a tick a second while it counts down,
 * none after): for a button that waits between uses (the PvP character's Refresh).
 *
 * 0 while hydrating: the server's clock and the browser's would count different seconds
 * (a hydration mismatch); the count shows right after.
 */
export function useCooldown(readyAt: number): number {
  const hydrated = useHydrated();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (secondsLeft(readyAt, Date.now()) <= 0) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= readyAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [readyAt]);
  return hydrated ? secondsLeft(readyAt, now) : 0;
}
