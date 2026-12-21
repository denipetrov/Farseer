import { beforeEach, describe, expect, it } from 'vitest';
import {
  LOGIN_STORAGE_KEY,
  LoginError,
  base64url,
  beginLogin,
  codeChallenge,
  safeReturnTo,
  takePendingLogin,
  type LoginDeps,
} from './login';

const deps = (): LoginDeps => ({
  apiBaseUrl: 'https://api.rankwarden.gg',
  clientId: 'soulseeker-web',
  origin: 'https://rankwarden.gg',
  storage: sessionStorage,
});

describe('Battle.net login', () => {
  beforeEach(() => sessionStorage.clear());

  it('encodes base64url without padding', () => {
    expect(base64url(new Uint8Array([251, 255, 191]))).toBe('-_-_');
    expect(base64url(new Uint8Array([1]))).toBe('AQ');
  });

  it('makes the S256 challenge of RFC 7636', async () => {
    // RFC 7636, appendix B
    expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('sends the browser to Soulseeker with PKCE, and keeps the verifier', async () => {
    const url = new URL(await beginLogin(deps(), '/retail/en/pvp?x=1#top'));
    const pending = JSON.parse(sessionStorage.getItem(LOGIN_STORAGE_KEY)!);

    expect(url.origin + url.pathname).toBe('https://api.rankwarden.gg/oidc/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'soulseeker-web',
      response_type: 'code',
      redirect_uri: 'https://rankwarden.gg/auth/callback',
      scope: 'openid api:read account',
      state: pending.state,
      code_challenge: await codeChallenge(pending.verifier),
      code_challenge_method: 'S256',
    });
    expect(pending.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(pending.state).not.toBe(pending.verifier);
    expect(pending.returnTo).toBe('/retail/en/pvp?x=1#top');
  });

  it('only returns to a path on this site', () => {
    expect(safeReturnTo('/retail/en/pve')).toBe('/retail/en/pve');
    expect(safeReturnTo('https://evil.test/')).toBe('/');
    expect(safeReturnTo('//evil.test/')).toBe('/');
    expect(safeReturnTo('/\\evil.test')).toBe('/');
    expect(safeReturnTo(undefined)).toBe('/');
  });

  describe('the callback', () => {
    const start = async () => {
      await beginLogin(deps(), '/retail/en/pvp');
      return JSON.parse(sessionStorage.getItem(LOGIN_STORAGE_KEY)!) as { state: string };
    };

    it('gives the code, the verifier and the page to go back to, once', async () => {
      const { state } = await start();
      const taken = takePendingLogin(sessionStorage, { code: 'c1', state });
      expect(taken).toMatchObject({ code: 'c1', returnTo: '/retail/en/pvp' });
      expect(taken.verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
      // A reload of the callback finds nothing pending
      expect(() => takePendingLogin(sessionStorage, { code: 'c1', state })).toThrow(
        expect.objectContaining({ reason: 'expired' }),
      );
    });

    it('refuses a state it did not make', async () => {
      await start();
      expect(() => takePendingLogin(sessionStorage, { code: 'c1', state: 'forged' })).toThrow(
        LoginError,
      );
    });

    it('tells a cancel from a failure', async () => {
      const { state } = await start();
      expect(() => takePendingLogin(sessionStorage, { error: 'access_denied', state })).toThrow(
        expect.objectContaining({ reason: 'cancelled' }),
      );
      await start();
      expect(() =>
        takePendingLogin(sessionStorage, {
          error: 'server_error',
          error_description: 'Blizzard is down',
          state,
        }),
      ).toThrow(expect.objectContaining({ reason: 'failed', message: 'Blizzard is down' }));
    });
  });
});
