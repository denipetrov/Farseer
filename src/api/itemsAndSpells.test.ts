import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LocaleCode } from '@/i18n/locales';
import { api } from '.';
import { itemRecordQuery } from './itemsAndSpells';

const answer = (ids: string, without: number[] = []) => ({
  items: ids
    .split(',')
    .map(Number)
    .filter((id) => !without.includes(id))
    .map((id) => ({ id, name: `Item ${id}`, iconUrl: null })),
});

const fetchAll = (ids: number[], locale: LocaleCode = 'en_US') => {
  const client = new QueryClient();
  return Promise.allSettled(ids.map((id) => client.fetchQuery(itemRecordQuery(id, locale))));
};

afterEach(() => vi.restoreAllMocks());

describe('item records', () => {
  it('asked for together go out as one request', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockImplementation(async (_path, params) => answer(String(params!.items)));
    const records = await fetchAll([3, 1, 2]);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/items-and-spells', { items: '3,1,2', locale: 'en_US' });
    expect(records.map((r) => r.status === 'fulfilled' && r.value.id)).toEqual([3, 1, 2]);
  });

  it('are split at 60 ids, and by language', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockImplementation(async (_path, params) => answer(String(params!.items)));
    const ids = Array.from({ length: 61 }, (_, i) => i + 1);
    await Promise.all([fetchAll(ids), fetchAll([1], 'de_DE')]);
    const sizes = get.mock.calls.map(([, p]) => [p!.locale, String(p!.items).split(',').length]);
    expect(sizes).toEqual([
      ['en_US', 60],
      ['en_US', 1],
      ['de_DE', 1],
    ]);
  });

  it('fail alone when Soulseeker leaves one out', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (_path, params) =>
      answer(String(params!.items), [2]),
    );
    expect((await fetchAll([1, 2])).map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
  });
});
