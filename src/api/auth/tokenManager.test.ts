import { beforeEach, describe, expect, it } from 'vitest';
import { createTokenManager, tokenSubject, type TokenManagerOptions } from './tokenManager';
import { ApiError } from '../errors';

const TOKEN_URL = 'http://api.test/oidc/token';
const REVOKE_URL = 'http://api.test/oidc/token/revocation';

/** A JWT-shaped token with this subject (the signature is not checked client-side) */
const jwt = (sub: string, n: number) =>
  `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, '')}.sig-${n}`;
const KEY = 'test:auth';

/** A token endpoint that behaves like Soulseeker's: refresh tokens rotate, reuse revokes. */
function fakeSoulseeker() {
  let seq = 0;
  const liveRefreshTokens = new Set<string>();
  const calls: string[] = [];
  let failNextWith: number | null = null;

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  // Once a code is exchanged, tokens carry the user's subject (as JWTs)
  let user: string | null = null;
  const revoked: string[] = [];

  const issue = () => {
    seq += 1;
    const refresh = `rt-${seq}`;
    liveRefreshTokens.add(refresh);
    return json(200, {
      access_token: user ? jwt(user, seq) : `at-${seq}`,
      refresh_token: refresh,
      expires_in: 600,
      token_type: 'Bearer',
    });
  };

  const fetch: typeof globalThis.fetch = async (url, init) => {
    const form = new URLSearchParams(String(init?.body));
    if (String(url) === REVOKE_URL) {
      const rt = form.get('token')!;
      calls.push(`revoke:${rt}`);
      revoked.push(rt);
      liveRefreshTokens.delete(rt);
      user = null;
      return new Response(null, { status: 200 });
    }
    const grant = form.get('grant_type')!;
    if (grant === 'authorization_code') {
      calls.push(
        `code:${form.get('code')}:${form.get('code_verifier')}:${form.get('redirect_uri')}`,
      );
      if (form.get('code') !== 'good-code') return json(400, { error: 'invalid_grant' });
      user = 'bnet:42';
      return issue();
    }
    calls.push(grant === 'refresh_token' ? `refresh:${form.get('refresh_token')}` : 'anonymous');
    await Promise.resolve(); // let concurrent callers pile up

    if (failNextWith) {
      const status = failNextWith;
      failNextWith = null;
      return json(status, { error: 'server_error', error_description: 'down' });
    }
    if (grant === 'refresh_token') {
      const rt = form.get('refresh_token')!;
      if (!liveRefreshTokens.delete(rt)) {
        liveRefreshTokens.clear(); // reuse revokes the session
        return json(400, { error: 'invalid_grant', error_description: 'grant request is invalid' });
      }
    }
    return issue();
  };

  return {
    fetch,
    calls,
    revoked,
    failNext: (status: number) => {
      failNextWith = status;
    },
  };
}

/** Serialises callbacks per lock name, like navigator.locks. */
function fakeLocks(): LockManager {
  const tails = new Map<string, Promise<unknown>>();
  return {
    request: ((name: string, cb: () => Promise<unknown>) => {
      const run = (tails.get(name) ?? Promise.resolve()).then(cb, cb);
      tails.set(
        name,
        run.catch(() => undefined),
      );
      return run;
    }) as LockManager['request'],
    query: async () => ({ held: [], pending: [] }),
  };
}

describe('token manager', () => {
  let server: ReturnType<typeof fakeSoulseeker>;
  let clock: number;

  const make = (extra: Partial<TokenManagerOptions> = {}) =>
    createTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'soulseeker-web',
      fetch: server.fetch,
      storage: localStorage,
      storageKey: KEY,
      now: () => clock,
      ...extra,
    });

  beforeEach(() => {
    localStorage.clear();
    server = fakeSoulseeker();
    clock = 1_000_000;
  });

  it('gets an anonymous token on first use and reuses it while fresh', async () => {
    const auth = make();
    expect(await auth.getAccessToken()).toBe('at-1');
    expect(await auth.getAccessToken()).toBe('at-1');
    expect(server.calls).toEqual(['anonymous']);
  });

  it('shares one grant between concurrent callers', async () => {
    const auth = make();
    const tokens = await Promise.all([1, 2, 3, 4].map(() => auth.getAccessToken()));
    expect(new Set(tokens)).toEqual(new Set(['at-1']));
    expect(server.calls).toEqual(['anonymous']);
  });

  it('refreshes shortly before expiry, using the rotated refresh token each time', async () => {
    const auth = make();
    await auth.getAccessToken();

    clock += 571_000; // 29 s left: inside the 30 s margin
    expect(await auth.getAccessToken()).toBe('at-2');
    clock += 600_000;
    expect(await auth.getAccessToken()).toBe('at-3');

    expect(server.calls).toEqual(['anonymous', 'refresh:rt-1', 'refresh:rt-2']);
  });

  it('survives a reload: a new instance uses the stored tokens', async () => {
    await make().getAccessToken();
    expect(await make().getAccessToken()).toBe('at-1');
    expect(server.calls).toEqual(['anonymous']);
  });

  it('renews once when several requests are rejected with the same token', async () => {
    const auth = make();
    const rejected = await auth.getAccessToken();

    const retried = await Promise.all([1, 2, 3].map(() => auth.handleUnauthorized(rejected)));
    expect(new Set(retried)).toEqual(new Set(['at-2']));
    // A late 401 for the old token reuses the renewed one
    expect(await auth.handleUnauthorized(rejected)).toBe('at-2');
    expect(server.calls).toEqual(['anonymous', 'refresh:rt-1']);
  });

  it('starts a new anonymous session when the refresh token is dead', async () => {
    const auth = make();
    await auth.getAccessToken();
    // Someone else used rt-1 (e.g. a stale copy), so the session is revoked.
    localStorage.setItem(
      KEY,
      JSON.stringify({ accessToken: 'at-1', refreshToken: 'rt-gone', expiresAt: clock }),
    );

    expect(await auth.handleUnauthorized('at-1')).toBe('at-2');
    expect(server.calls).toEqual(['anonymous', 'refresh:rt-gone', 'anonymous']);
  });

  it('keeps the refresh token when renewal fails for another reason', async () => {
    const auth = make();
    await auth.getAccessToken();
    clock += 600_000;

    server.failNext(503);
    await expect(auth.getAccessToken()).rejects.toMatchObject({ status: 503 });
    expect(await auth.getAccessToken()).toBe('at-2'); // rt-1 was still good
    expect(server.calls).toEqual(['anonymous', 'refresh:rt-1', 'refresh:rt-1']);
  });

  it('surfaces token endpoint errors as ApiError', async () => {
    server.failNext(500);
    const err = await make()
      .getAccessToken()
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 500, code: 'server_error', message: 'down' });
  });

  it('two tabs never refresh with the same refresh token', async () => {
    const locks = fakeLocks();
    const tabA = make({ locks });
    const tabB = make({ locks });
    await tabA.getAccessToken();
    await tabB.getAccessToken(); // adopts at-1 from storage, no request

    clock += 600_000; // both expired; both renew at once
    const [a, b] = await Promise.all([tabA.getAccessToken(), tabB.getAccessToken()]);

    expect(a).toBe('at-2');
    expect(b).toBe('at-2'); // B waited for the lock, then adopted A's token
    expect(server.calls).toEqual(['anonymous', 'refresh:rt-1']);
  });

  it('keeps the session when another tab used the refresh token first (no Web Locks)', async () => {
    const tabA = make();
    const tabB = make();
    await tabA.getAccessToken();
    await tabB.getAccessToken();

    clock += 600_000; // both expired; both renew at once with rt-1, no lock between them
    const [a, b] = await Promise.all([tabA.getAccessToken(), tabB.getAccessToken()]);

    expect(a).toBe('at-2');
    expect(b).toBe('at-2'); // B's rt-1 was spent: it adopts A's stored tokens, no logout
    expect(server.calls).toEqual(['anonymous', 'refresh:rt-1', 'refresh:rt-1']);
  });

  it('clear() forgets the session', async () => {
    const auth = make();
    await auth.getAccessToken();
    auth.clear();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(await auth.getAccessToken()).toBe('at-2');
    expect(server.calls).toEqual(['anonymous', 'anonymous']);
  });

  describe('Battle.net login', () => {
    const REDIRECT = 'http://localhost:5173/auth/callback';

    it("swaps a code for the user's tokens and tells subscribers", async () => {
      const auth = make();
      await auth.getAccessToken();
      expect(auth.subject()).toBeNull(); // the fake's anonymous tokens are not JWTs

      let changes = 0;
      auth.subscribe(() => (changes += 1));
      await auth.exchangeCode('good-code', 'verifier', REDIRECT);

      expect(auth.subject()).toBe('bnet:42');
      expect(changes).toBe(1);
      expect(await auth.getAccessToken()).toBe(jwt('bnet:42', 2));
      expect(server.calls).toEqual(['anonymous', `code:good-code:verifier:${REDIRECT}`]);
    });

    it('keeps the user through a refresh, and the next tab sees them', async () => {
      const auth = make();
      await auth.exchangeCode('good-code', 'v', REDIRECT);
      clock += 600_000;
      expect(await auth.getAccessToken()).toBe(jwt('bnet:42', 2));
      expect(make().subject()).toBe('bnet:42');
    });

    it('fails on a bad code and keeps the anonymous session', async () => {
      const auth = make();
      await auth.getAccessToken();
      await expect(auth.exchangeCode('used-code', 'v', REDIRECT)).rejects.toMatchObject({
        status: 400,
      });
      expect(await auth.getAccessToken()).toBe('at-1');
    });

    it('logout revokes the refresh token, then the next call is anonymous', async () => {
      const auth = make({ revocationUrl: REVOKE_URL });
      await auth.exchangeCode('good-code', 'v', REDIRECT);
      await auth.logout();

      expect(server.revoked).toEqual(['rt-1']);
      expect(auth.subject()).toBeNull();
      expect(localStorage.getItem(KEY)).toBeNull();
      expect(await auth.getAccessToken()).toBe('at-2');
    });

    it('logout forgets the tokens even when the revocation fails', async () => {
      const auth = make({
        revocationUrl: REVOKE_URL,
        fetch: async (url, init) =>
          String(url) === REVOKE_URL
            ? Promise.reject(new TypeError('offline'))
            : server.fetch(url, init),
      });
      await auth.exchangeCode('good-code', 'v', REDIRECT);
      await auth.logout();
      expect(auth.subject()).toBeNull();
      expect(localStorage.getItem(KEY)).toBeNull();
    });

    it('a code exchange waits for a renewal in flight', async () => {
      const auth = make({ locks: fakeLocks() });
      await auth.getAccessToken();
      clock += 600_000;
      const renewal = auth.getAccessToken();
      await auth.exchangeCode('good-code', 'v', REDIRECT);
      await renewal;
      expect(server.calls).toEqual(['anonymous', 'refresh:rt-1', `code:good-code:v:${REDIRECT}`]);
      expect(auth.subject()).toBe('bnet:42');
    });
  });
});

describe('tokenSubject', () => {
  it("reads a JWT's sub, base64url included", () => {
    expect(tokenSubject(jwt('anon:1f-2a', 1))).toBe('anon:1f-2a');
    const urlSafe = `h.${btoa(JSON.stringify({ sub: 'bnet:1', x: '>>>???' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')}.s`;
    expect(tokenSubject(urlSafe)).toBe('bnet:1');
  });

  it('is null for anything else', () => {
    expect(tokenSubject(null)).toBeNull();
    expect(tokenSubject('opaque')).toBeNull();
    expect(tokenSubject('a.!!!.c')).toBeNull();
    expect(tokenSubject(`h.${btoa('{"sub":3}')}.s`)).toBeNull();
  });
});
