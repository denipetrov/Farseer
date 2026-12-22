/**
 * The app's `useQuery` and `useQueries`: React Query's, plus waiting for the data on the server.
 *
 * React Query's hooks never fetch while the server renders, so a page would be sent with its
 * loading states. These suspend there instead, until the query has an answer (or
 * `SERVER_WAIT_MS` has passed), so the page is rendered with its data. The SSR query
 * integration (`router.tsx`) sends the answers with the page, and the browser's first render
 * reads them from its cache: the same output, and no second fetch. In the browser the hooks
 * are React Query's own.
 *
 * - Bots get the whole page at once; people get it streamed (TanStack's stream handler).
 * - A query the server must not fetch says `meta: { ssr: false }`: what is personal or
 *   depends on the viewer (the server renders as an anonymous visitor), what is large and
 *   not part of the page's content (the talent trees, Wowhead tooltips, 3D assets).
 * - A disabled query (`enabled: false`) is not waited for, so neither is anything that waits
 *   for the account (logged out on the server).
 * - A failure on the server is not retried there: the page renders its error state, and the
 *   browser tries again on mount (React Query's `retryOnMount`).
 * - The answers come from the server's shared cache (`sharedQueryCache.ts`): fetched once
 *   per `staleTime` for every visitor, and given to the request with the time they were
 *   fetched, so the browser refetches them when they are stale.
 *
 * Always import `useQuery` / `useQueries` from here (ESLint enforces it).
 */
import {
  skipToken,
  useQueries as useReactQueries,
  useQuery as useReactQuery,
  useQueryClient,
  type FetchQueryOptions,
  type QueryClient,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { use } from 'react';
import { sharedQueryCache } from './sharedQueryCache';

/** The longest the server waits for one query before rendering it as loading */
export const SERVER_WAIT_MS = 4000;

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: {
      /** false: never fetched while the server renders (see `api/useQuery.ts`) */
      ssr?: boolean;
    };
  }
}

/**
 * A request's own queries on the server are never collected by timer. React Query holds a
 * timer per query for its `gcTime` (24 hours on some), and a pending timer keeps the whole
 * request's QueryClient, every answer the page fetched, in memory until it fires: a crawler
 * reading thousands of pages filled the 384 MB heap within the hour (2026-12-22, OOM). With
 * no timer the request's cache goes with the request. The shared cache keeps its own times.
 */
const SERVER_GC_TIME = Infinity;

/** A query's options as the server's request cache must take them (see `SERVER_GC_TIME`) */
const forServer = <T extends { gcTime?: number }>(options: T): T => ({
  ...options,
  gcTime: SERVER_GC_TIME,
});

/** Per request (one QueryClient each): the server's wait for each query, by its hash */
const waits = new WeakMap<QueryClient, Map<string, Promise<void>>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any query's options
type AnyQueryOptions = UseQueryOptions<any, any, any, QueryKey>;

/**
 * A query fetched on the server into the request's cache, through the shared cache: the
 * request's own query takes the shared answer (or its failure, for the error state), then
 * the shared answer's age.
 */
function fetchShared<T>(
  queryClient: QueryClient,
  defaulted: ReturnType<QueryClient['defaultQueryOptions']>,
): Promise<T> {
  let updatedAt: number | undefined;
  return queryClient
    .fetchQuery({
      ...defaulted,
      gcTime: SERVER_GC_TIME,
      retry: false,
      queryFn: async () => {
        const answer = await sharedQueryCache().fetch<T>(defaulted);
        updatedAt = answer.updatedAt;
        return answer.data;
      },
    })
    .then((data) => {
      if (updatedAt !== undefined)
        queryClient.setQueryData(defaulted.queryKey, data, { updatedAt });
      return data as T;
    });
}

/**
 * For route loaders, in place of `queryClient.fetchQuery` / `ensureQueryData`: in the
 * browser exactly those; on the server through the shared cache, as `useQuery` is. With
 * `ensure`, an answer already in the cache is used even when stale.
 */
export function loadQuery<TData, TKey extends QueryKey>(
  queryClient: QueryClient,
  options: FetchQueryOptions<TData, Error, TData, TKey>,
  { ensure = false }: { ensure?: boolean } = {},
): Promise<TData> {
  if (!import.meta.env.SSR) {
    return ensure ? queryClient.ensureQueryData(options) : queryClient.fetchQuery(options);
  }
  const defaulted = queryClient.defaultQueryOptions(options as AnyQueryOptions);
  const state = queryClient.getQueryState<TData>(defaulted.queryKey);
  if (state?.status === 'success') return Promise.resolve(state.data as TData);
  return fetchShared<TData>(queryClient, defaulted);
}

/**
 * The server's wait for one query: started on the first render that asks, then the same
 * promise on every render after it (`use` needs it so, and returns at once once it has
 * settled, whether answered or late). Null when the server does not wait for it.
 */
function serverWait(queryClient: QueryClient, options: AnyQueryOptions): Promise<void> | null {
  if (options.meta?.ssr === false || options.queryFn === skipToken) return null;
  // `enabled` as a function needs the query itself: such a query is left to the browser
  if (options.enabled !== undefined && options.enabled !== true) return null;

  const defaulted = queryClient.defaultQueryOptions(options);
  let requestWaits = waits.get(queryClient);
  if (!requestWaits) waits.set(queryClient, (requestWaits = new Map()));
  let wait = requestWaits.get(defaulted.queryHash);
  if (wait) return wait;

  const status = queryClient.getQueryState(defaulted.queryKey)?.status;
  if (status === 'success' || status === 'error') return null;

  const fetched = fetchShared(queryClient, defaulted).then(
    () => undefined,
    () => undefined,
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Late: rendered as loading, and the request's query is dropped, so no answer arriving
  // later reaches the browser's cache before it hydrates that loading state (the browser
  // fetches it itself). The shared fetch goes on, for the next request.
  const late = new Promise<void>((done) => {
    timer = setTimeout(() => {
      void queryClient.cancelQueries({ queryKey: defaulted.queryKey, exact: true });
      done();
    }, SERVER_WAIT_MS);
  });
  wait = Promise.race([fetched, late]).finally(() => clearTimeout(timer));
  requestWaits.set(defaulted.queryHash, wait);
  return wait;
}

export const useQuery: typeof useReactQuery = ((options: AnyQueryOptions, client?: QueryClient) => {
  // `import.meta.env.SSR` is a build-time constant: the browser bundle has no hook call here
  if (import.meta.env.SSR) {
    const wait = serverWait(useQueryClient(client), options);
    if (wait) use(wait);
    return useReactQuery(forServer(options), client);
  }
  return useReactQuery(options, client);
}) as typeof useReactQuery;

export const useQueries: typeof useReactQueries = ((
  options: { queries: readonly AnyQueryOptions[] },
  client?: QueryClient,
) => {
  if (import.meta.env.SSR) {
    const queryClient = useQueryClient(client);
    // Every fetch starts before the first wait, so they run side by side
    const pending = options.queries.map((query) => serverWait(queryClient, query));
    for (const wait of pending) if (wait) use(wait);
    return useReactQueries(
      { ...options, queries: options.queries.map(forServer) } as Parameters<
        typeof useReactQueries
      >[0],
      client,
    );
  }
  return useReactQueries(options as Parameters<typeof useReactQueries>[0], client);
}) as typeof useReactQueries;
