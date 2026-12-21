import { describe, expect, it } from 'vitest';
import type { PveCharacter, PveRun } from '@/api/pve';
import {
  pveRunId,
  raidDifficultyRows,
  raidProgress,
  rankRows,
  roleScores,
  runRoles,
  runsOf,
} from './pveCharacter';

describe('roleScores', () => {
  it('lists the roles played, the highest first, with their colours', () => {
    expect(
      roleScores({
        season: 'season-mn-2',
        scores: { all: 4407.3, dps: 2540.5, healer: 4407.3, tank: 0 },
        colors: { healer: '#ff8000', dps: '#5ec481' },
        topPercent: null,
      }),
    ).toEqual([
      { role: 'healer', score: 4407.3, color: '#ff8000' },
      { role: 'dps', score: 2540.5, color: '#5ec481' },
    ]);
    expect(roleScores(null)).toEqual([]);
  });
});

describe('rankRows', () => {
  // Rooiben's ranks (Raider.io), 2026-11-30
  const ranks = {
    overall: { world: 4, region: 4, realm: 1 },
    class: { world: 1, region: 1, realm: 1 },
    tank: { world: 0, region: 0, realm: 0 },
    healer: { world: 1, region: 1, realm: 1 },
    dps: { world: 1092431, region: 332384, realm: 3333 },
    class_tank: { world: 0, region: 0, realm: 0 },
    class_healer: { world: 1, region: 1, realm: 1 },
    class_dps: { world: 119903, region: 29736, realm: 299 },
    spec_65: { world: 1, region: 1, realm: 1 },
    spec_66: { world: 0, region: 0, realm: 0 },
    spec_70: { world: 119903, region: 29736, realm: 299 },
  };

  it('gives each tab its rows, only those ranked', () => {
    expect(rankRows(ranks, 'overall').map((r) => r.key)).toEqual(['overall', 'healer', 'dps']);
    expect(rankRows(ranks, 'class').map((r) => [r.key, r.role])).toEqual([
      ['class', null],
      ['class_healer', 'healer'],
      ['class_dps', 'dps'],
    ]);
    expect(rankRows(ranks, 'spec').map((r) => r.specId)).toEqual([65, 70]);
    expect(rankRows(null, 'overall')).toEqual([]);
  });
});

describe('runs', () => {
  const run = (role: string): PveRun => ({ role, url: null }) as unknown as PveRun;
  const data = { mythicPlusBestRuns: [run('healer'), run('dps')] } as PveCharacter;

  it('picks a list and the roles in it', () => {
    expect(runsOf(data, 'best')).toHaveLength(2);
    expect(runsOf(data, 'recent')).toEqual([]);
    expect(runRoles(runsOf(data, 'best'))).toEqual(['healer', 'dps']);
  });

  it('sorts the highest keys by key level, then score', () => {
    const key = (mythic_level: number, score: number) =>
      ({ mythic_level, score }) as unknown as PveRun;
    const highest = {
      mythicPlusHighestLevelRuns: [key(20, 400), key(22, 410), key(22, 430), key(21, 450)],
    } as PveCharacter;
    expect(runsOf(highest, 'highest').map((r) => [r.mythic_level, r.score])).toEqual([
      [22, 430],
      [22, 410],
      [21, 450],
      [20, 400],
    ]);
    // the data itself stays as it came
    expect(highest.mythicPlusHighestLevelRuns![0]!.mythic_level).toBe(20);
  });

  it('reads a run’s id and season from its Raider.io page', () => {
    expect(
      pveRunId('https://raiderio.com/mythic-plus-runs/season-mn-2/26390144-25-den-of-nalorakk'),
    ).toEqual({ season: 'season-mn-2', id: 26390144 });
    expect(pveRunId(null)).toBeNull();
  });
});

describe('raidProgress', () => {
  // Rooiben's raids, 2026-11-30
  const data = {
    raidProgression: {
      'the-venomous-abyss': {
        summary: '8/8 M',
        total_bosses: 8,
        normal_bosses_killed: 0,
        heroic_bosses_killed: 8,
        mythic_bosses_killed: 8,
      },
      sporefall: {
        summary: '',
        total_bosses: 1,
        normal_bosses_killed: 0,
        heroic_bosses_killed: 0,
        mythic_bosses_killed: 0,
      },
    },
    raidAchievementCurve: [
      {
        raid: 'the-venomous-abyss',
        aotc: '2026-09-16T11:58:56Z',
        cutting_edge: '2026-10-21T20:15:21Z',
      },
      { raid: 'old-raid', aotc: '2026-04-01T14:13:00Z' },
    ],
  };

  it('gives the summary and Cutting Edge over Ahead of the Curve', () => {
    expect(raidProgress(data, 'the-venomous-abyss', 8)).toEqual({
      summary: '8/8 M',
      curve: { kind: 'ce', at: '2026-10-21T20:15:21Z' },
    });
    expect(raidProgress(data, 'old-raid', 9).curve).toEqual({
      kind: 'aotc',
      at: '2026-04-01T14:13:00Z',
    });
  });

  it('counts nothing killed as 0 of the bosses', () => {
    expect(raidProgress(data, 'sporefall', 1)).toEqual({ summary: '0/1', curve: null });
    expect(raidProgress({}, 'unknown', 3)).toEqual({ summary: '0/3', curve: null });
  });
});

describe('raidDifficultyRows', () => {
  const encounters = [
    { id: 1, slug: 'a', name: 'A', iconUrl: null },
    { id: 2, slug: 'b', name: 'B', iconUrl: null },
    { id: 3, slug: 'c', name: 'C', iconUrl: null },
  ];
  const bosses = [
    {
      slug: 'b',
      name: 'B',
      iconUrl: null,
      kills: {
        mythic: { count: 2, lastKillAt: '2026-11-20T00:00:00Z' },
        heroic: { count: 3, lastKillAt: '2026-09-01T00:00:00Z' },
      },
    },
    {
      slug: 'a',
      name: 'A',
      iconUrl: null,
      kills: { heroic: { count: 1, lastKillAt: '2026-09-02T00:00:00Z' } },
    },
    { slug: 'c', name: 'C', iconUrl: null, kills: {} },
  ];
  const progress = {
    summary: '1/3 M',
    total_bosses: 3,
    normal_bosses_killed: 0,
    heroic_bosses_killed: 2,
    mythic_bosses_killed: 1,
  };

  it('lists the difficulties killed on, hardest first, with every boss in order', () => {
    const rows = raidDifficultyRows(encounters, progress, bosses);
    expect(rows.map((r) => [r.difficulty, r.killed, r.total, r.kills, r.lastKillAt])).toEqual([
      ['mythic', 1, 3, 2, '2026-11-20T00:00:00Z'],
      ['heroic', 2, 3, 4, '2026-09-02T00:00:00Z'],
    ]);
    expect(rows[0]!.bosses.map((b) => [b.encounter.slug, b.kills])).toEqual([
      ['a', 0],
      ['b', 2],
      ['c', 0],
    ]);
  });

  it('counts Blizzard’s kills without Raider.io, and Raider.io’s without Blizzard', () => {
    expect(raidDifficultyRows(encounters, undefined, bosses).map((r) => r.killed)).toEqual([1, 2]);
    const rows = raidDifficultyRows(encounters, progress, undefined);
    expect(rows.map((r) => [r.difficulty, r.killed, r.kills, r.lastKillAt])).toEqual([
      ['mythic', 1, 0, null],
      ['heroic', 2, 0, null],
    ]);
    expect(raidDifficultyRows(encounters, undefined, undefined)).toEqual([]);
  });
});
