/**
 * Soulseeker HTTP client. Every request carries a bearer token; a 401 renews
 * the token once and retries once.
 */
import { ApiError } from './errors';
import type { TokenManager } from './auth/tokenManager';

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export interface ApiClientOptions {
  baseUrl: string;
  auth: TokenManager;
  fetch?: typeof fetch;
}

export interface ApiClient {
  get<T>(path: string, params?: QueryParams, signal?: AbortSignal): Promise<T>;
  /** A JSON body: reads too long for a URL (the favorites), and writes (LFG) */
  post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T>;
  /** Replaces something with a JSON body (LFG: editing a listing) */
  put<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T>;
  /** Removes something (LFG: a listing, a request); Soulseeker answers 204 */
  delete(path: string, signal?: AbortSignal): Promise<void>;
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export function createApiClient({ baseUrl, auth, fetch: fetchFn }: ApiClientOptions): ApiClient {
  const doFetch = fetchFn ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args));

  const send = (url: URL, token: string, method: Method, signal?: AbortSignal, body?: string) =>
    doFetch(url, {
      signal,
      ...(method !== 'GET' && { method }),
      ...(body !== undefined && { body }),
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
    });

  async function request<T>(
    url: URL,
    method: Method,
    signal?: AbortSignal,
    body?: string,
  ): Promise<T> {
    let token = await auth.getAccessToken();
    let res = await send(url, token, method, signal, body);

    // Expired or revoked token: renew and retry once. A scope problem would
    // not be fixed by a new token, so it is not retried.
    if (
      res.status === 401 &&
      !res.headers.get('www-authenticate')?.includes('insufficient_scope')
    ) {
      token = await auth.handleUnauthorized(token);
      res = await send(url, token, method, signal, body);
    }

    if (!res.ok) throw await ApiError.fromResponse(res);
    // No Content (a removal): nothing to read
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    get<T>(path: string, params?: QueryParams, signal?: AbortSignal): Promise<T> {
      const url = new URL(path, baseUrl);
      for (const [key, value] of Object.entries(params ?? {})) {
        if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
      }
      return request<T>(url, 'GET', signal);
    },
    post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
      return request<T>(new URL(path, baseUrl), 'POST', signal, JSON.stringify(body));
    },
    put<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
      return request<T>(new URL(path, baseUrl), 'PUT', signal, JSON.stringify(body));
    },
    delete(path: string, signal?: AbortSignal): Promise<void> {
      return request<void>(new URL(path, baseUrl), 'DELETE', signal);
    },
  };
}
