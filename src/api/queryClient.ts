import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './errors';

/** The longest `Retry-After` worth a loading state; past it, the page shows its error */
const MAX_WAIT_S = 15;

/**
 * A new cache with the app's defaults. One per router: in the browser one per visit, on the
 * server one per request, so no visitor's data reaches another's page (`router.tsx`).
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        // On the server no collection timer: it would keep the request's whole cache in
        // memory after the response (see `SERVER_GC_TIME` in `useQuery.ts`)
        gcTime: import.meta.env.SSR ? Infinity : 10 * 60_000,
        refetchOnWindowFocus: false,
        // 401s are already renewed and retried once by the API client, and other 4xx
        // will not change on a retry. 429 and 503 are retried once when they say how
        // long to wait (Retry-After) and it is short; network failures and other 5xx twice.
        retry: (failureCount, error) => {
          if (!(error instanceof ApiError)) return failureCount < 2;
          if (error.status === 429 || error.status === 503)
            return failureCount < 1 && (error.retryAfterSeconds ?? Infinity) <= MAX_WAIT_S;
          return error.status >= 500 && failureCount < 2;
        },
        retryDelay: (failureCount, error) =>
          error instanceof ApiError && error.retryAfterSeconds !== undefined
            ? Math.min(error.retryAfterSeconds, MAX_WAIT_S) * 1000
            : Math.min(1000 * 2 ** failureCount, 30_000),
      },
    },
  });
