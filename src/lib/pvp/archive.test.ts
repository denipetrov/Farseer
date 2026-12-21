import { describe, expect, it } from 'vitest';
import type { PvpSeason } from '@/api/pvp';
import {
  archiveBrackets,
  archiveSeasons,
  resolveArchive,
  validatePvpArchiveSearch,
} from './archive';

/** The ladders Soulseeker listed on 2026-12-16 */
const bracketsOf = (id: number): PvpSeason['brackets'] =>
  id < 27
    ? []
    : [
        '2v2',
        '3v3',
        'rbg',
        ...(id >= 34 ? (['shuffle'] as const) : []),
        ...(id >= 38 ? (['blitz'] as const) : []),
      ];
const season = (seasonId: number, current = false): PvpSeason => ({
  seasonId,
  name: null,
  current,
  brackets: bracketsOf(seasonId),
  regions: {},
});
const SEASONS = [season(42, true), season(41), season(37), season(30), season(26), season(22)];

describe('archiveSeasons', () => {
  it('keeps the finished seasons with ladders, newest first', () => {
    expect(
      archiveSeasons([season(30), season(42, true), season(41), season(26)]).map((s) => s.seasonId),
    ).toEqual([41, 30]);
  });
});

describe('archiveBrackets', () => {
  it("lists the season's ladders in the menus' order", () => {
    expect(archiveBrackets(season(30))).toEqual(['3v3', '2v2', 'rbg']);
    expect(archiveBrackets(season(37))).toEqual(['shuffle', '3v3', '2v2', 'rbg']);
    expect(archiveBrackets(season(41))).toEqual(['shuffle', '3v3', '2v2', 'blitz', 'rbg']);
  });

  it("takes a region's own ladders (Korea had no RBG in 37)", () => {
    const s37: PvpSeason = {
      ...season(37),
      regions: {
        kr: {
          startsAt: null,
          endsAt: null,
          current: false,
          final: true,
          rewardsFetchedAt: null,
          brackets: ['2v2', '3v3', 'shuffle'],
          cutoffs: { '3v3': null, rbg: null },
        },
      },
    };
    expect(archiveBrackets(s37, 'kr')).toEqual(['shuffle', '3v3', '2v2']);
    expect(archiveBrackets(s37, 'world')).toEqual(['shuffle', '3v3', '2v2', 'rbg']);
  });
});

describe('validatePvpArchiveSearch', () => {
  it('drops what is not valid', () => {
    expect(
      validatePvpArchiveSearch({
        season: 'x',
        bracket: 'arena',
        region: 'cn',
        role: 'support',
        class: 'bard',
        spec: 'fire',
        page: '1',
      }),
    ).toEqual({
      season: undefined,
      bracket: undefined,
      region: undefined,
      class: undefined,
      spec: undefined,
      role: undefined,
      page: undefined,
    });
    expect(
      validatePvpArchiveSearch({
        season: '41',
        bracket: 'blitz',
        region: 'eu',
        role: 'melee',
        class: 'mage',
        spec: 'fire',
        page: '3',
      }),
    ).toEqual({
      season: 41,
      bracket: 'blitz',
      region: 'eu',
      class: 'mage',
      spec: 'fire',
      role: 'melee',
      page: 3,
    });
  });
});

describe('resolveArchive', () => {
  it('opens on the newest finished season and 3v3', () => {
    expect(resolveArchive({}, SEASONS)).toEqual({ seasonId: 41, bracket: '3v3' });
  });

  it('falls back to 3v3 when the season has no such ladder', () => {
    expect(resolveArchive({ season: 30, bracket: 'shuffle', role: 'healer' }, SEASONS)).toEqual({
      seasonId: 30,
      bracket: '3v3',
    });
  });

  it('opens Shuffle and Blitz on DPS, and takes their class, spec or role', () => {
    expect(resolveArchive({ season: 41, bracket: 'blitz' }, SEASONS)?.role).toBe('dps');
    expect(resolveArchive({ season: 41, bracket: 'shuffle', role: 'melee' }, SEASONS)?.role).toBe(
      'melee',
    );
    expect(
      resolveArchive(
        { season: 41, bracket: 'shuffle', class: 'mage', spec: 'fire', role: 'tank' },
        SEASONS,
      ),
    ).toEqual({ seasonId: 41, bracket: 'shuffle', cls: 'mage', spec: 'fire' });
    expect(resolveArchive({ season: 41, bracket: 'shuffle', class: 'mage' }, SEASONS)).toEqual({
      seasonId: 41,
      bracket: 'shuffle',
      cls: 'mage',
      spec: undefined,
    });
  });

  it('takes no filter on 2v2, 3v3 and RBG', () => {
    expect(
      resolveArchive(
        { season: 41, bracket: 'rbg', class: 'mage', spec: 'fire', role: 'tank' },
        SEASONS,
      ),
    ).toEqual({
      seasonId: 41,
      bracket: 'rbg',
    });
  });

  it('ignores the live season and unknown ones', () => {
    expect(resolveArchive({ season: 42 }, SEASONS)?.seasonId).toBe(41);
    expect(resolveArchive({}, [season(42, true)])).toBeNull();
  });
});
