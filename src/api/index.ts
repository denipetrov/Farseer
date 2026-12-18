/**
 * The app's Soulseeker client and token manager, wired from runtime config.
 *
 * - In the browser: the visitor's own token (anonymous, or theirs after a login), kept in
 *   localStorage and shared by the tabs (`auth/tokenManager.ts`).
 * - On the server (SSR): the renderer's token, one for the process (`auth/rendererToken.ts`),
 *   and Soulseeker as the server reaches it (`SOULSEEKER_INTERNAL_URL`, else the public one).
 *   Without the renderer's credentials it takes an anonymous token, as a browser does, in
 *   development only.
 */
import { config } from '@/config';
import { serverEnv } from '@/server/env';
import { createRendererTokenManager } from './auth/rendererToken';
import { createTokenManager, type TokenManager } from './auth/tokenManager';
import { createApiClient } from './client';

/** The browser's client id at Soulseeker (a public client: no secret) */
const WEB_CLIENT_ID = 'soulseeker-web';

/** Soulseeker's public address: the API and its authorization server (`/oidc`) */
export const apiBaseUrl = import.meta.env.SSR
  ? config.soulseekerApiUrl
  : config.soulseekerApiUrl || window.location.origin;

function browserAuth(): TokenManager {
  const storage = (() => {
    try {
      return window.localStorage;
    } catch {
      return null; // blocked (privacy mode): tokens live in memory
    }
  })();
  return createTokenManager({
    tokenUrl: new URL('/oidc/token', apiBaseUrl).toString(),
    revocationUrl: new URL('/oidc/token/revocation', apiBaseUrl).toString(),
    clientId: WEB_CLIENT_ID,
    storage,
    locks: typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks : null,
  });
}

function serverBaseUrl(): string {
  const url = serverEnv('SOULSEEKER_INTERNAL_URL') ?? config.soulseekerApiUrl;
  if (!url) {
    throw new Error(
      'Soulseeker address missing: set SOULSEEKER_INTERNAL_URL or FARSEER_SOULSEEKER_API_URL ' +
        '(VITE_SOULSEEKER_API_URL in development)',
    );
  }
  return url;
}

function serverAuth(baseUrl: string): TokenManager {
  const tokenUrl = new URL('/oidc/token', baseUrl).toString();
  const clientId = serverEnv('RENDERER_CLIENT_ID');
  const clientSecret = serverEnv('RENDERER_CLIENT_SECRET');
  if (clientId && clientSecret) {
    return createRendererTokenManager({ tokenUrl, clientId, clientSecret });
  }
  if (!import.meta.env.DEV) return missingRendererClient();
  // Development only: an anonymous token, kept in memory for the whole process. Soulseeker
  // gives tokens only to its allowed browser origins, so the dev server names the local
  // site's (`DEV_SITE_ORIGIN`). Deployed, the renderer has its own client instead.
  return createTokenManager({
    tokenUrl,
    clientId: WEB_CLIENT_ID,
    fetch: (input, init) =>
      globalThis.fetch(input, {
        ...init,
        headers: { ...(init?.headers as Record<string, string>), Origin: DEV_SITE_ORIGIN },
      }),
  });
}

/** The local site, an origin local Soulseeker allows (its CORS_ORIGINS) */
const DEV_SITE_ORIGIN = 'http://localhost:5173';

/** Deployed without the renderer's credentials: every read fails, saying why */
function missingRendererClient(): TokenManager {
  const fail = () =>
    Promise.reject(
      new Error('The renderer has no Soulseeker client: set RENDERER_CLIENT_ID and _SECRET'),
    );
  return {
    getAccessToken: fail,
    handleUnauthorized: fail,
    clear: () => undefined,
    exchangeCode: fail,
    logout: async () => undefined,
    subject: () => null,
    subscribe: () => () => undefined,
  };
}

const requestBaseUrl = import.meta.env.SSR ? serverBaseUrl() : apiBaseUrl;

export const auth = import.meta.env.SSR ? serverAuth(requestBaseUrl) : browserAuth();

export const api = createApiClient({ baseUrl: requestBaseUrl, auth });

export { ApiError } from './errors';
export type { QueryParams } from './client';
