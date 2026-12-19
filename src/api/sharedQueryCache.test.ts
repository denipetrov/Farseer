import { hashKey } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { createSharedQueryCache } from './sharedQueryCache';

const query = <T>(key: string, queryFn: () => Promise<T>, staleTime: unknown = 60_000) => ({
  queryKey: [key],
  queryHash: hashKey([key]),
  queryFn,
  staleTime,
});

afterEach(() => vi.useRealTimers());

describe('shared query cache', () => {
  it('fetches once for concurrent requests, and keeps the answer while fresh', async () => {
    const cache = createSharedQueryCache();
    const fn = vi.fn(async () => ({ rows: [1, 2, 3] }));
    const [a, b] = await Promise.all([
      cache.fetch(query('board', fn)),
      cache.fetch(query('board', fn)),
    ]);
    expect(a.data).toEqual({ rows: [1, 2, 3] });
    expect(b.updatedAt).toBe(a.updatedAt);
    await cache.fetch(query('board', fn));
    expect(fn).toHaveBeenCalledOnce();
    expect(cache.stats()).toMatchObject({ entries: 1, misses: 2, hits: 1 });
  });

  it("asks again once the query's staleTime has passed, with the new time", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const cache = createSharedQueryCache();
    let n = 0;
    const fn = vi.fn(async () => ++n);
    const first = await cache.fetch(query('season', fn, 5_000));
    vi.setSystemTime(Date.now() + 4_000);
    expect((await cache.fetch(query('season', fn, 5_000))).data).toBe(1);
    vi.setSystemTime(Date.now() + 2_000);
    const later = await cache.fetch(query('season', fn, 5_000));
    expect(later.data).toBe(2);
    expect(later.updatedAt).toBeGreaterThan(first.updatedAt);
  });

  it('keeps an answer at most maxAgeMs, whatever its staleTime', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const cache = createSharedQueryCache({ maxAgeMs: 10_000 });
    const fn = vi.fn(async () => 'races');
    await cache.fetch(query('races', fn, Infinity));
    vi.setSystemTime(Date.now() + 11_000);
    await cache.fetch(query('races', fn, Infinity));
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('keeps no failure', async () => {
    const cache = createSharedQueryCache();
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce('ok');
    await expect(cache.fetch(query('news', fn))).rejects.toThrow('503');
    expect((await cache.fetch(query('news', fn))).data).toBe('ok');
    expect(cache.stats().entries).toBe(1);
  });

  it('serves the old answer, with its time, while a refresh fails', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const cache = createSharedQueryCache({ staleMs: 100_000 });
    const fn = vi.fn<() => Promise<string>>().mockResolvedValueOnce('old');
    const first = await cache.fetch(query('board', fn, 5_000));
    fn.mockRejectedValue(new ApiError(503, 'http_503', 'down'));
    vi.setSystemTime(Date.now() + 6_000);
    expect(await cache.fetch(query('board', fn, 5_000))).toEqual(first);
    // Not asked again at once, then asked again, and the new answer used when it comes
    await cache.fetch(query('board', fn, 5_000));
    expect(fn).toHaveBeenCalledTimes(2);
    fn.mockResolvedValue('new');
    vi.setSystemTime(Date.now() + 31_000);
    expect((await cache.fetch(query('board', fn, 5_000))).data).toBe('new');
  });

  it('serves no old answer past staleMs, or for a 4xx', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const cache = createSharedQueryCache({ staleMs: 10_000 });
    const fn = vi.fn<() => Promise<string>>().mockResolvedValueOnce('old');
    await cache.fetch(query('character', fn, 5_000));
    fn.mockRejectedValue(new ApiError(404, 'http_404', 'gone'));
    vi.setSystemTime(Date.now() + 6_000);
    await expect(cache.fetch(query('character', fn, 5_000))).rejects.toThrow('gone');
    fn.mockRejectedValue(new ApiError(503, 'http_503', 'down'));
    vi.setSystemTime(Date.now() + 20_000);
    await expect(cache.fetch(query('character', fn, 5_000))).rejects.toThrow('down');
  });

  it('drops the least recently used answers when over its budget', async () => {
    // Each answer is 12 characters of JSON ("xxxxxxxxxx" with quotes): room for two
    const cache = createSharedQueryCache({ budgetChars: 30 });
    const fns = Object.fromEntries(
      ['a', 'b', 'c'].map((k) => [k, vi.fn(async () => k.repeat(10))]),
    );
    await cache.fetch(query('a', fns.a!));
    await cache.fetch(query('b', fns.b!));
    await cache.fetch(query('a', fns.a!)); // a used last: b is now the oldest
    await cache.fetch(query('c', fns.c!));
    expect(cache.stats()).toMatchObject({ entries: 2, chars: 24 });
    await cache.fetch(query('a', fns.a!));
    await cache.fetch(query('b', fns.b!));
    expect(fns.a).toHaveBeenCalledOnce();
    expect(fns.b).toHaveBeenCalledTimes(2);
  });
});
