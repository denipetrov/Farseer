import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '.';
import {
  RAID_ICON_FALLBACK,
  isRunningIn,
  mplusRunsQuery,
  mplusSeasonsQuery,
  raidIconUrl,
  raidName,
  type Raid,
  raidsQuery,
} from './pve';
import type { GameNamesResponse } from './gameNames';

describe('PvE catalogue', () => {
  it('has one cache entry each, shared by every reader', () => {
    expect(raidsQuery().queryKey).toEqual(['pve', 'raids']);
    expect(mplusSeasonsQuery().queryKey).toEqual(['pve', 'mplus-seasons']);
  });

  it('knows what is running in a region', () => {
    const now = new Date('2026-11-25T12:00:00Z');
    const raid = {
      starts: { us: '2026-10-13T15:00:00Z', eu: '2026-12-01T04:00:00Z' },
      ends: { us: null, eu: null, kr: '2026-11-01T00:00:00Z' },
    };
    expect(isRunningIn(raid, 'us', now)).toBe(true);
    expect(isRunningIn(raid, 'eu', now)).toBe(false); // not open yet
    expect(isRunningIn(raid, 'kr', now)).toBe(false); // never opened there
    expect(
      isRunningIn({ starts: { kr: '2026-01-01T00:00:00Z' }, ends: raid.ends }, 'kr', now),
    ).toBe(
      false, // closed
    );
  });
});

describe('raid icons', () => {
  const url = (icon: string) => `https://cdn.raiderio.net/images/wow/icons/large/${icon}.jpg`;

  it("uses the catalogue's icon, a name or a file id", () => {
    expect(raidIconUrl({ slug: 'nerubar-palace', icon: 'achievement_zone_azjkahet' })).toBe(
      url('achievement_zone_azjkahet'),
    );
    expect(raidIconUrl({ slug: 'the-venomous-abyss', icon: '8039569' })).toBe(url('8039569'));
  });

  it('fills in Legion raids, which the catalogue sends without one', () => {
    expect(raidIconUrl({ slug: 'the-nighthold', icon: null })).toBe(
      url('achievement_thenighthold'),
    );
    expect(raidIconUrl({ slug: 'tomb-of-sargeras', icon: null })).toBe(
      url('achievement_raid_tombofsargeras'),
    );
    expect(Object.keys(RAID_ICON_FALLBACK)).toHaveLength(5);
    expect(raidIconUrl({ slug: 'unknown', icon: null })).toBeNull();
  });
});

describe('raid names', () => {
  const names = {
    raids: {
      'castle-nathria': { name: 'Schloss Nathria' },
      'fated-castle-nathria': { name: 'Schloss Nathria' },
    },
  } as unknown as GameNamesResponse;
  const raid = (slug: string, name: string, rerelease = false) =>
    ({ slug, name, rerelease }) as Raid;

  it("translates a raid but keeps a re-release (Soulseeker's rerelease) by its catalogue name", () => {
    expect(raidName(names, raid('castle-nathria', 'Castle Nathria'))).toBe('Schloss Nathria');
    expect(raidName(names, raid('fated-castle-nathria', 'Fated Castle Nathria', true))).toBe(
      'Fated Castle Nathria',
    );
  });
});

describe('mplusRunsQuery', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks without the board total (total=none) only when told to, in its own cache entry', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ runs: [] });
    const client = new QueryClient();
    await client.fetchQuery(mplusRunsQuery({ pageSize: 5, withTotal: false }));
    await client.fetchQuery(mplusRunsQuery({}));
    expect(get.mock.calls.map((c) => c[1])).toEqual([
      {
        region: 'world',
        season: 'current',
        dungeon: undefined,
        page: 1,
        pageSize: 5,
        total: 'none',
      },
      {
        region: 'world',
        season: 'current',
        dungeon: undefined,
        page: 1,
        pageSize: 50,
        total: undefined,
      },
    ]);
    expect(mplusRunsQuery({ withTotal: false }).queryKey).not.toEqual(mplusRunsQuery({}).queryKey);
  });
});
