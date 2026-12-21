/**
 * Pages of a thing that may not exist (a character, a guild, a run): when the API answers
 * 404, the server answers 404 too and the page is `noindex`, while it still shows its own
 * "not found" view. Otherwise search engines index every misspelt address as a page
 * ("soft 404s" in Search Console).
 *
 * A route's loader calls `lookupMissing` and its head reads `loaderData.missing`: the router
 * carries it to the browser, so the head it draws there matches the server's. In the browser
 * the loader answers at once (client navigation is unchanged: the page shows its own loading
 * and not-found states).
 */
import { createServerOnlyFn } from '@tanstack/react-start';
import { setResponseStatus } from '@tanstack/react-start/server';
import type { FetchQueryOptions, QueryClient, QueryKey } from '@tanstack/react-query';
import { ApiError } from '@/api/errors';
import { loadQuery, SERVER_WAIT_MS } from '@/api/useQuery';

export interface MissingCheck {
  /** The API answered 404 for the page's thing */
  missing: boolean;
}

/** The server's answer becomes a 404; server only, so the browser never imports it */
const answer404 = createServerOnlyFn(() => setResponseStatus(404));

export async function lookupMissing<T, TKey extends QueryKey>(
  queryClient: QueryClient,
  options: FetchQueryOptions<T, Error, T, TKey>,
): Promise<MissingCheck> {
  if (!import.meta.env.SSR) return { missing: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<'late'>((done) => {
    timer = setTimeout(() => done('late'), SERVER_WAIT_MS);
  });
  try {
    // The answer goes into the request's cache: the page renders from it
    await Promise.race([loadQuery(queryClient, options), late]);
    return { missing: false };
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) return { missing: false };
    answer404();
    return { missing: true };
  } finally {
    clearTimeout(timer);
  }
}
