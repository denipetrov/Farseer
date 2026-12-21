/**
 * React Query's timers on the server, made so they never keep the process alive.
 *
 * The shared cache (`api/sharedQueryCache.ts`) keeps each answer for hours, and React Query
 * holds a timer per answer to drop it afterwards. Node does not exit while a timer is pending,
 * so on SIGTERM the server closed but the process stayed until Kubernetes killed it at the end
 * of the grace period (30 s on every rollout; measured 2026-12-21). These timers do the same
 * work but no longer hold the process. Set before the first QueryClient is made
 * (`server.tsx`).
 */
import { timeoutManager, type TimeoutProvider } from '@tanstack/react-query';

type Timer = ReturnType<typeof setTimeout>;

/** Node's timers have `unref`; the cast keeps the browser's typings, which lack it */
const unref = (timer: Timer): Timer => {
  (timer as unknown as { unref?: () => unknown }).unref?.();
  return timer;
};

const provider: TimeoutProvider<Timer> = {
  setTimeout: (callback, delay) => unref(setTimeout(callback, delay)),
  clearTimeout: (timer) => clearTimeout(timer),
  setInterval: (callback, delay) => unref(setInterval(callback, delay)),
  clearInterval: (timer) => clearInterval(timer),
};

export function unrefQueryTimers(): void {
  timeoutManager.setTimeoutProvider(provider);
}
