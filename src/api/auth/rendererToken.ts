/**
 * The server renderer's access token (SSR): Farseer's own OAuth client, `client_credentials`,
 * one token for the whole server process, never a visitor's.
 *
 * - Pages are rendered as an anonymous visitor would see them: what is personal (the account,
 *   favorites, the viewer's LFG standing) is read by the browser, with the visitor's token.
 * - The client and its secret come from the server's environment (`server/env.ts`) and are sent
 *   with HTTP Basic, as OAuth's `client_secret_basic` says.
 * - Renewals are single-flight: concurrent renders share one token request.
 */
import { ApiError } from '../errors';
import type { TokenManager } from './tokenManager';

export interface RendererTokenOptions {
  /** e.g. http://soulseeker.soulseeker.svc:3001/oidc/token */
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  /** The scope the renderer asks for */
  scope?: string;
  fetch?: typeof fetch;
  now?: () => number;
  /** Renew this long before expiry, so a token never expires in flight */
  expiryMarginMs?: number;
}

interface Token {
  accessToken: string;
  expiresAt: number;
}

export function createRendererTokenManager(options: RendererTokenOptions): TokenManager {
  const {
    tokenUrl,
    clientId,
    clientSecret,
    scope = 'api:read',
    fetch: fetchFn = (...args) => globalThis.fetch(...args),
    now = Date.now,
    expiryMarginMs = 30_000,
  } = options;

  let current: Token | null = null;
  let inflight: Promise<Token> | null = null;

  const isFresh = (t: Token | null): t is Token => !!t && t.expiresAt - expiryMarginMs > now();

  async function request(): Promise<Token> {
    const basic = btoa(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`);
    const res = await fetchFn(tokenUrl, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({ grant_type: 'client_credentials', scope }),
    });
    if (!res.ok) throw await ApiError.fromResponse(res);
    const body = (await res.json()) as { access_token: string; expires_in: number };
    return { accessToken: body.access_token, expiresAt: now() + body.expires_in * 1000 };
  }

  function renew(): Promise<Token> {
    inflight ??= request()
      .then((token) => (current = token))
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  return {
    async getAccessToken() {
      if (isFresh(current)) return current.accessToken;
      return (await renew()).accessToken;
    },
    async handleUnauthorized(rejected) {
      if (isFresh(current) && current.accessToken !== rejected) return current.accessToken;
      current = null;
      return (await renew()).accessToken;
    },
    clear() {
      current = null;
    },
    exchangeCode() {
      return Promise.reject(new Error('The renderer never logs in'));
    },
    async logout() {
      current = null;
    },
    // Never a visitor: the pages it renders are an anonymous visitor's
    subject: () => null,
    subscribe: () => () => undefined,
  };
}
