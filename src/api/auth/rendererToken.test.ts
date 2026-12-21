import { describe, expect, it } from 'vitest';
import { ApiError } from '../errors';
import { createRendererTokenManager } from './rendererToken';

const TOKEN_URL = 'http://api.test/oidc/token';

/** A token endpoint for one confidential client; counts its calls */
function fakeTokenEndpoint({ status = 200 } = {}) {
  const requests: { authorization: string | null; form: URLSearchParams }[] = [];
  let seq = 0;
  const fetch: typeof globalThis.fetch = async (_url, init) => {
    const headers = new Headers(init?.headers);
    requests.push({
      authorization: headers.get('authorization'),
      form: new URLSearchParams(String(init?.body)),
    });
    if (status !== 200) {
      return new Response(JSON.stringify({ error: 'invalid_client' }), { status });
    }
    seq += 1;
    return new Response(JSON.stringify({ access_token: `at-${seq}`, expires_in: 600 }), {
      status: 200,
    });
  };
  return { fetch, requests };
}

describe('createRendererTokenManager', () => {
  it('asks with client_credentials, the client sent with HTTP Basic', async () => {
    const endpoint = fakeTokenEndpoint();
    const auth = createRendererTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'farseer-renderer',
      clientSecret: 's3cret',
      fetch: endpoint.fetch,
    });
    expect(await auth.getAccessToken()).toBe('at-1');
    const [request] = endpoint.requests;
    expect(request?.authorization).toBe(`Basic ${btoa('farseer-renderer:s3cret')}`);
    expect(request?.form.get('grant_type')).toBe('client_credentials');
    expect(request?.form.get('scope')).toBe('api:read');
    // The secret is never in the form
    expect(request?.form.has('client_secret')).toBe(false);
  });

  it('keeps the token until shortly before it expires, then asks again', async () => {
    const endpoint = fakeTokenEndpoint();
    let now = 0;
    const auth = createRendererTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'c',
      clientSecret: 's',
      fetch: endpoint.fetch,
      now: () => now,
    });
    expect(await auth.getAccessToken()).toBe('at-1');
    now = 500_000;
    expect(await auth.getAccessToken()).toBe('at-1');
    now = 580_000; // inside the 30 s margin
    expect(await auth.getAccessToken()).toBe('at-2');
    expect(endpoint.requests).toHaveLength(2);
  });

  it('shares one request between concurrent renders', async () => {
    const endpoint = fakeTokenEndpoint();
    const auth = createRendererTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'c',
      clientSecret: 's',
      fetch: endpoint.fetch,
    });
    const tokens = await Promise.all([auth.getAccessToken(), auth.getAccessToken()]);
    expect(tokens).toEqual(['at-1', 'at-1']);
    expect(endpoint.requests).toHaveLength(1);
  });

  it('replaces a rejected token once, and retries with a newer one as is', async () => {
    const endpoint = fakeTokenEndpoint();
    const auth = createRendererTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'c',
      clientSecret: 's',
      fetch: endpoint.fetch,
    });
    await auth.getAccessToken();
    expect(await auth.handleUnauthorized('at-1')).toBe('at-2');
    // A request still holding the old token: the new one is already there
    expect(await auth.handleUnauthorized('at-1')).toBe('at-2');
    expect(endpoint.requests).toHaveLength(2);
  });

  it('passes a refusal on as ApiError, and is never a visitor', async () => {
    const endpoint = fakeTokenEndpoint({ status: 401 });
    const auth = createRendererTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: 'c',
      clientSecret: 'wrong',
      fetch: endpoint.fetch,
    });
    await expect(auth.getAccessToken()).rejects.toBeInstanceOf(ApiError);
    expect(auth.subject()).toBeNull();
  });
});
