import { GAME_DATA } from '@/test/gameData';
import type { MplusSeason } from '@/api/pve';
import { describe, expect, it } from 'vitest';
import type { MplusDungeon, MplusDungeonRun } from '@/api/pve';
import {
  archiveSeason,
  pastSeasons,
  clock,
  mplusSeasonName,
  runState,
  runsBySeasonDungeon,
  scoreTier,
  tierCutoffs,
  validateMplusBoardSearch,
} from './mplusBoard';

const dungeon = (id: number, slug: string): MplusDungeon => ({
  id,
  slug,
  name: slug,
  shortName: null,
  challengeModeId: null,
  keystoneTimerSeconds: null,
  iconUrl: null,
  backgroundImageUrl: null,
  expansionIds: [],
});
const run = (id: number, slug: string, level: number, chests = 1): MplusDungeonRun => ({
  dungeon: { id, slug, name: slug, shortName: null },
  keystoneRunId: id * 10,
  mythicLevel: level,
  score: 500,
  clearTimeMs: 1_700_000,
  timeRemainingMs: chests ? 100_000 : -30_000,
  numChests: chests,
  completedAt: '2026-11-22T17:26:35.000Z',
  specId: null,
  role: null,
});

describe('runsBySeasonDungeon', () => {
  it("lines runs up with the season's dungeons, null where there is none", () => {
    const season = [dungeon(1, 'a'), dungeon(2, 'b'), dungeon(3, 'c')];
    const rows = runsBySeasonDungeon(season, [run(3, 'c', 20), run(99, 'a', 24)]);
    // 'a' matches by slug (other id), 'b' has no run, 'c' by id
    expect(rows.map((r) => r?.mythicLevel ?? null)).toEqual([24, null, 20]);
    expect(runsBySeasonDungeon(season, undefined)).toEqual([null, null, null]);
  });
});

describe('clock and runState', () => {
  it('writes a time as the game does', () => {
    expect(clock(1_707_932)).toBe('28:28');
    expect(clock(-30_000)).toBe('0:30');
    expect(clock(3_734_000)).toBe('1:02:14');
  });

  it('tells timed from depleted', () => {
    expect(runState(run(1, 'a', 20, 2))).toBe('timed');
    expect(runState(run(1, 'a', 20, 0))).toBe('depleted');
  });
});

describe('validateMplusBoardSearch', () => {
  it('keeps valid values, a spec only with its class, a role only without one', () => {
    expect(
      validateMplusBoardSearch({
        region: 'cn',
        page: '3',
        class: 'mage',
        spec: 'fire',
        role: 'tank',
      }),
    ).toEqual({ region: 'cn', page: 3, class: 'mage', spec: 'fire', role: undefined });
    expect(
      validateMplusBoardSearch({ region: 'mars', page: '1', spec: 'fire', role: 'healer' }),
    ).toEqual({
      region: undefined,
      page: undefined,
      class: undefined,
      spec: undefined,
      role: 'healer',
    });
  });
});

describe('tierCutoffs and scoreTier', () => {
  const band = (minScore: number) => ({
    quantile: null,
    minScore,
    populationCount: null,
    populationFraction: null,
    totalPopulation: null,
  });
  const season = {
    cutoffs: {
      us: {
        status: 'ok' as const,
        updatedAt: null,
        keystones: {},
        quantiles: {
          p999: { score: null, alliance: null, horde: null, all: band(4092.77) },
          p990: { score: null, alliance: null, horde: null, all: band(3806.18) },
        },
      },
    },
  };

  it("reads a region's top 0.1% and top 1% cutoffs, both factions together", () => {
    expect(tierCutoffs(season, 'us')).toEqual({ p999: 4092.77, p990: 3806.18 });
    expect(tierCutoffs(season, 'eu')).toBeNull();
    expect(tierCutoffs(undefined, 'us')).toBeNull();
  });

  it('gives the best tier a score reaches', () => {
    const cutoffs = tierCutoffs(season, 'us');
    expect(scoreTier(4100, cutoffs)).toBe('p999');
    expect(scoreTier(4092.77, cutoffs)).toBe('p999');
    expect(scoreTier(3900, cutoffs)).toBe('p990');
    expect(scoreTier(3806, cutoffs)).toBeNull();
    expect(scoreTier(4500, null)).toBeNull();
  });
});

describe('mplusSeasonName', () => {
  const live = (extra: Record<number, string> = {}) => {
    const names: Record<number, string> = {
      ...Object.fromEntries(GAME_DATA.expansions.expansions.map((e) => [e.id, e.name])),
      ...extra,
    };
    return (id: number) => names[id] ?? `#${id}`;
  };

  it("writes the expansion's name in full", () => {
    const named = (name: string, expansionId: number) =>
      mplusSeasonName({ name, expansionId }, live());
    expect(named('MN Season 2', 11)).toBe('Midnight Season 2');
    expect(named('TWW Season 3 • With Pre Patch', 10)).toBe(
      'The War Within Season 3 • With Pre Patch',
    );
    expect(named('BFA Season 1', 7)).toBe('Battle for Azeroth Season 1');
    expect(named('Season 7.3', 6)).toBe('Legion Season 7.3');
  });

  it('knows an expansion as soon as the live list has it, else keeps the name as sent', () => {
    const season = { name: 'TLT Season 1', expansionId: 12 };
    expect(mplusSeasonName(season, live({ 12: 'The Last Titan' }))).toBe('The Last Titan Season 1');
    expect(mplusSeasonName(season, live())).toBe('TLT Season 1');
  });
});

describe('the archive seasons', () => {
  const season = (slug: string, hasArchivedData: boolean) =>
    ({ slug, hasArchivedData }) as MplusSeason;
  const list = [
    season('season-mn-2', false),
    season('season-mn-1', true),
    season('season-df-2', true),
    season('season-df-1', false),
  ];

  it('lists every season but the live one, with or without data', () => {
    expect(pastSeasons(list).map((s) => s.slug)).toEqual([
      'season-mn-1',
      'season-df-2',
      'season-df-1',
    ]);
    expect(pastSeasons(undefined)).toEqual([]);
  });

  it('shows the season asked for only when it has data, else the latest that does', () => {
    const past = pastSeasons(list);
    expect(archiveSeason(past, 'season-df-2')?.slug).toBe('season-df-2');
    expect(archiveSeason(past, 'season-df-1')?.slug).toBe('season-mn-1');
    expect(archiveSeason(past, undefined)?.slug).toBe('season-mn-1');
  });
});
