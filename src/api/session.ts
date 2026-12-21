import { queryOptions } from '@tanstack/react-query';
import { api } from '.';

/** GET /session: who the current token says we are. */
export interface Session {
  subject: string;
  anonymous: boolean;
  scopes: string[];
  /** Logged in with Battle.net (`bnet:` subjects) */
  battletag?: string;
}

export const sessionQuery = queryOptions({
  queryKey: ['session'],
  // The visitor's account: the browser's alone (api/useQuery.ts)
  meta: { ssr: false },
  queryFn: ({ signal }) => api.get<Session>('/session', undefined, signal),
  staleTime: 5 * 60_000,
});
