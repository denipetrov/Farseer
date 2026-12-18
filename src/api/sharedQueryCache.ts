/**
 * The server's answers shared between requests (page caching, step 1: data). Server only.
 *
 * Each request renders with its own QueryClient (no visitor's data may reach another's page),
 * but the data the server fetches is the same for everyone: personal queries are never
 * fetched there (`meta.ssr: false`, `useQuery.ts`) and every query's key holds what its
 * answer depends on (language, region, name...). So the server keeps each answer for the
 * query's own `staleTime` (at most `maxAgeMs`) and hands it to every request that asks:
 *
 * - one fetch for many requests: concurrent ones share it (React Query's single flight);
 * - Soulseeker sees a page's queries once per `staleTime`, not once per visitor, which keeps
 *   the renderer client under its rate limit;
 * - a request that stops waiting (`SERVER_WAIT_MS`) leaves the fetch running, so the answer is
 *   there for the next one;
 * - failures are not kept: the next request asks again;
 * - the answers' size is capped (`budgetChars`, their JSON length): over it, the least
 *   recently used go first.
 */
import { QueryClient, type QueryKey } from '@tanstack/react-query';

export interface SharedAnswer<T = unknown> {
  data: T;
  /** When it was fetched (epoch ms): the request's cache gets it, so the browser knows its age */
  updatedAt: number;
}

/** What `fetch` needs of a query: its defaulted options (`QueryClient.defaultQueryOptions`) */
export interface SharedQueryOptions {
  queryKey: QueryKey;
  queryHash: string;
  queryFn?: unknown;
  staleTime?: unknown;
  queryKeyHashFn?: unknown;
}

export interface SharedQueryCache {
  fetch<T>(options: SharedQueryOptions): Promise<SharedAnswer<T>>;
  /** For tests and checks */
  stats(): { entries: number; chars: number; hits: number; misses: number };
}

/** A query's time to keep, from its `staleTime`: a function or none counts as the default */
function keepFor(staleTime: unknown, maxAgeMs: number): number {
  if (staleTime === 'static' || staleTime === Infinity) return maxAgeMs;
  return typeof staleTime === 'number' ? Math.min(Math.max(staleTime, 0), maxAgeMs) : 60_000;
}

export function createSharedQueryCache({
  budgetChars = 40_000_000,
  maxAgeMs = 60 * 60_000,
}: { budgetChars?: number; maxAgeMs?: number } = {}): SharedQueryCache {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const cache = client.getQueryCache();
  /** Each kept answer's size, by query hash; a Map keeps insertion order, used as recency */
  const sizes = new Map<string, number>();
  let chars = 0;
  let hits = 0;
  let misses = 0;

  const touch = (hash: string) => {
    const size = sizes.get(hash);
    if (size === undefined) return;
    sizes.delete(hash);
    sizes.set(hash, size);
  };

  const forget = (hash: string) => {
    chars -= sizes.get(hash) ?? 0;
    sizes.delete(hash);
  };

  cache.subscribe((event) => {
    const hash = event.query.queryHash;
    if (event.type === 'removed') return forget(hash);
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    forget(hash);
    const size = JSON.stringify(event.query.state.data)?.length ?? 0;
    sizes.set(hash, size);
    chars += size;
    // Over budget: the least recently used go, never the one just stored
    for (const [oldest] of sizes) {
      if (chars <= budgetChars || oldest === hash) break;
      const query = cache.get(oldest);
      if (query) cache.remove(query);
      else forget(oldest);
    }
  });

  return {
    async fetch<T>(options: SharedQueryOptions): Promise<SharedAnswer<T>> {
      const keep = keepFor(options.staleTime, maxAgeMs);
      const before = cache.get(options.queryHash)?.state;
      const fresh =
        before?.status === 'success' &&
        !before.isInvalidated &&
        Date.now() - before.dataUpdatedAt < keep;
      if (fresh) hits++;
      else misses++;
      touch(options.queryHash);
      const data = await client.fetchQuery({
        queryKey: options.queryKey,
        queryFn: options.queryFn as () => Promise<T>,
        queryKeyHashFn: options.queryKeyHashFn as ((key: QueryKey) => string) | undefined,
        staleTime: keep,
        // Dropped once stale: a stale answer is never used, and keeping it costs memory
        gcTime: keep,
      });
      const updatedAt = cache.get(options.queryHash)?.state.dataUpdatedAt ?? Date.now();
      return { data, updatedAt };
    },
    stats: () => ({ entries: sizes.size, chars, hits, misses }),
  };
}

let shared: SharedQueryCache | undefined;

/** The server process's cache (created on first use) */
export function sharedQueryCache(): SharedQueryCache {
  return (shared ??= createSharedQueryCache());
}
