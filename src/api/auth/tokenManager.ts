/**
 * Soulseeker access tokens: get, keep, renew.
 *
 * - Anonymous grant on first use; refresh grant when the access token is about
 *   to expire (it lives 600 s) or the API rejects it.
 * - Refresh tokens rotate on every use and a reused one revokes the session, so
 *   a refresh must never run twice with the same token:
 *     - within a tab, concurrent callers share one in-flight renewal;
 *     - across tabs, renewals take turns under a Web Lock, and a tab adopts a
 *       token another tab already stored instead of refreshing again.
 * - Tokens are persisted, so a reload does not spend a new anonymous grant
 *   (Soulseeker allows 10 issuances per IP per minute).
 * - A refresh answering 400 invalid_grant first looks for tokens another tab stored
 *   meanwhile (it used the same refresh token first: one use each); without them the
 *   session is dead and falls back to a new anonymous grant.
 * - Battle.net login (SKILLS.md, auth rule 8) swaps an authorization code for a
 *   user's tokens (`exchangeCode`), and logout revokes them (`logout`). Both
 *   take the same lock as a renewal, so they never race one.
 * - `subject()` is the token's `sub` (`anon:…` or `bnet:…`), and `subscribe`
 *   tells when it changes, in this tab or another.
 */
import { ApiError } from '../errors';

export interface TokenSet {
  accessToken: string;
  refreshToken: string | null;
  /** Epoch ms */
  expiresAt: number;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

export interface TokenManagerOptions {
  /** e.g. https://api.rankwarden.gg/oidc/token */
  tokenUrl: string;
  /** e.g. https://api.rankwarden.gg/oidc/token/revocation (logout); none = forget only */
  revocationUrl?: string;
  clientId: string;
  fetch?: typeof fetch;
  /** null = keep tokens in memory only */
  storage?: Storage | null;
  storageKey?: string;
  locks?: LockManager | null;
  now?: () => number;
  /** Renew this long before expiry, so a token never expires in flight */
  expiryMarginMs?: number;
}

export interface TokenManager {
  /** A valid access token, renewing first if needed. */
  getAccessToken(): Promise<string>;
  /** The API answered 401 to `rejected`: returns the token to retry with. */
  handleUnauthorized(rejected: string): Promise<string>;
  /** Forget the session locally. */
  clear(): void;
  /** Login: swap an authorization code (with its PKCE verifier) for the user's tokens. */
  exchangeCode(code: string, codeVerifier: string, redirectUri: string): Promise<void>;
  /** Logout: revoke the refresh token (best effort) and forget the session. */
  logout(): Promise<void>;
  /** The current token's subject: `anon:…`, `bnet:…`, or null (no token, or not a JWT). */
  subject(): string | null;
  /** Called whenever `subject()` changes; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

/** A JWT's `sub`, read without verifying: only for the UI, the API checks the token. */
export function tokenSubject(token: string | undefined | null): string | null {
  const payload = token?.split('.')[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

const ANONYMOUS_GRANT = 'urn:soulseeker:grant-type:anonymous';

export function createTokenManager(options: TokenManagerOptions): TokenManager {
  const {
    tokenUrl,
    revocationUrl,
    clientId,
    fetch: fetchFn = (...args) => globalThis.fetch(...args),
    storage = null,
    storageKey = 'farseer:auth',
    locks = null,
    now = Date.now,
    expiryMarginMs = 30_000,
  } = options;

  let current: TokenSet | null = load();
  let inflight: Promise<TokenSet> | null = null;
  const listeners = new Set<() => void>();
  let lastSubject = tokenSubject(current?.accessToken);

  function notify() {
    const subject = tokenSubject(current?.accessToken);
    if (subject === lastSubject) return;
    lastSubject = subject;
    for (const listener of listeners) listener();
  }

  // Another tab renewed, logged in or out: pick its tokens up so we never refresh
  // with a used one, and tell the UI if the user changed.
  if (storage && typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== storageKey) return;
      current = load();
      notify();
    });
  }

  function load(): TokenSet | null {
    // Without storage (memory only: privacy mode, the server) there is nothing to load yet
    if (!storage) return null;
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return null;
      const t = JSON.parse(raw) as Partial<TokenSet>;
      return typeof t.accessToken === 'string' && typeof t.expiresAt === 'number'
        ? {
            accessToken: t.accessToken,
            refreshToken: t.refreshToken ?? null,
            expiresAt: t.expiresAt,
          }
        : null;
    } catch {
      return null;
    }
  }

  function save(tokens: TokenSet | null): TokenSet | null {
    current = tokens;
    try {
      if (tokens) storage?.setItem(storageKey, JSON.stringify(tokens));
      else storage?.removeItem(storageKey);
    } catch {
      // storage full or disabled: memory still works for this tab
    }
    notify();
    return tokens;
  }

  /** Runs `task` after any renewal in this tab, under the lock shared with other tabs */
  async function exclusive<T>(task: () => Promise<T>): Promise<T> {
    await inflight?.catch(() => undefined);
    return locks ? locks.request(`${storageKey}:renew`, task) : task();
  }

  const isFresh = (t: TokenSet | null): t is TokenSet =>
    !!t && t.expiresAt - expiryMarginMs > now();

  async function requestToken(params: Record<string, string>): Promise<TokenSet> {
    const res = await fetchFn(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ client_id: clientId, ...params }),
    });
    if (!res.ok) throw await ApiError.fromResponse(res);
    const body = (await res.json()) as TokenResponse;
    return {
      accessToken: body.access_token,
      refreshToken: body.refresh_token ?? null,
      expiresAt: now() + body.expires_in * 1000,
    };
  }

  async function renewUnderLock(rejected?: string): Promise<TokenSet> {
    // Read storage, not memory: another tab may have renewed while we waited.
    const latest = storage ? load() : current;
    if (isFresh(latest) && latest.accessToken !== rejected) {
      current = latest;
      return latest;
    }

    if (latest?.refreshToken) {
      try {
        return save(
          await requestToken({ grant_type: 'refresh_token', refresh_token: latest.refreshToken }),
        )!;
      } catch (err) {
        // 400 invalid_grant: the session is gone (expired, revoked, or the token
        // was reused). Anything else (network, 429, 5xx) is passed on as is.
        if (!(err instanceof ApiError && err.status === 400)) throw err;
        // A refresh token is good for one use (Soulseeker 4710625, 2026-12-16): another tab
        // may have just used this one (no Web Locks, or a race). Its new tokens are then in
        // storage: keep the session with them rather than drop to anonymous (a logout).
        const stored = storage ? load() : null;
        if (stored && isFresh(stored) && stored.refreshToken !== latest.refreshToken) {
          current = stored;
          return stored;
        }
        save(null);
      }
    }

    return save(await requestToken({ grant_type: ANONYMOUS_GRANT }))!;
  }

  function renew(rejected?: string): Promise<TokenSet> {
    inflight ??= (
      locks
        ? locks.request(`${storageKey}:renew`, () => renewUnderLock(rejected))
        : renewUnderLock(rejected)
    ).finally(() => {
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
      // Another request already renewed: just retry with the new token.
      if (isFresh(current) && current.accessToken !== rejected) return current.accessToken;
      return (await renew(rejected)).accessToken;
    },

    clear() {
      save(null);
    },

    exchangeCode(code, codeVerifier, redirectUri) {
      return exclusive(async () => {
        save(
          await requestToken({
            grant_type: 'authorization_code',
            code,
            code_verifier: codeVerifier,
            redirect_uri: redirectUri,
          }),
        );
      });
    },

    logout() {
      return exclusive(async () => {
        const latest = storage ? load() : current;
        if (latest?.refreshToken && revocationUrl) {
          // Revoking the refresh token ends the grant on Soulseeker's side. If that
          // fails, the tokens are still forgotten here: the session then dies on its own.
          await fetchFn(revocationUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: clientId,
              token: latest.refreshToken,
              token_type_hint: 'refresh_token',
            }),
          }).catch(() => undefined);
        }
        save(null);
      });
    },

    subject() {
      return lastSubject;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
