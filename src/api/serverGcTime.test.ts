/**
 * On the server a request's own queries hold no collection timer: a pending timer keeps the
 * whole request's cache in memory until it fires (24 hours on some queries), which ran the
 * server out of heap under a crawler (2026-12-22). See `SERVER_GC_TIME` in `useQuery.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from './queryClient';
import { loadQuery } from './useQuery';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('request caches on the server', () => {
  it('collect nothing by timer by default', () => {
    vi.stubEnv('SSR', true);
    expect(createQueryClient().getDefaultOptions().queries?.gcTime).toBe(Infinity);
  });

  it('keep the browser default in the browser', () => {
    vi.stubEnv('SSR', false);
    expect(createQueryClient().getDefaultOptions().queries?.gcTime).toBe(10 * 60_000);
  });

  it('give a loaded query no timer, whatever gcTime it asks for', async () => {
    vi.stubEnv('SSR', true);
    const client = createQueryClient();
    const queryKey = ['server-gc-time-test'];
    await loadQuery(client, { queryKey, queryFn: async () => 'answer', gcTime: 24 * 60 * 60_000 });
    const query = client.getQueryCache().find({ queryKey });
    expect(query?.state.data).toBe('answer');
    expect(query?.gcTime).toBe(Infinity);
  });
});
