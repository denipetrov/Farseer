import { describe, expect, it } from 'vitest';
import type { Raid, RaidBossKill, RaidEncounter } from '@/api/pve';
import {
  bossStates,
  bossesDefeated,
  firstKills,
  currentExpansionRaids,
  latestRaid,
  liveRaids,
  openedRaids,
  validateRaidRankingsSearch,
  validateRaidSearch,
} from './raids';

const kill = (rank: number, firstDefeated: string | null) =>
  ({ rank, firstDefeated }) as RaidBossKill;

describe('validateRaidSearch', () => {
  it('keeps a raid region and difficulty; World and China are left out', () => {
    expect(validateRaidSearch({ region: 'eu', difficulty: 'heroic' })).toEqual({
      region: 'eu',
      difficulty: 'heroic',
    });
    expect(validateRaidSearch({ region: 'world' }).region).toBeUndefined();
    expect(validateRaidSearch({ region: 'cn', difficulty: 'lfr' })).toEqual({
      region: undefined,
      difficulty: undefined,
    });
  });
});

describe('firstKills', () => {
  it('gives three places by rank, null where nobody has killed the boss', () => {
    expect(firstKills([kill(2, 'b'), kill(1, 'a')]).map((k) => k?.rank ?? null)).toEqual([
      1,
      2,
      null,
    ]);
    expect(firstKills(undefined)).toEqual([null, null, null]);
  });

  it('skips a ranking without a kill', () => {
    expect(firstKills([kill(1, null)])).toEqual([null, null, null]);
  });
});

describe('latestRaid', () => {
  const raid = (slug: string, bosses: number, start: string) =>
    ({ slug, encounters: Array(bosses).fill({}), starts: { us: start } }) as Raid;
  const raids = [
    raid('one-boss', 1, '2026-10-14'),
    raid('future', 8, '2027-01-01'),
    raid('tier', 8, '2026-08-19'),
    raid('older', 9, '2026-03-18'),
  ];

  it('is the newest opened raid with three or more bosses', () => {
    expect(latestRaid(raids, new Date('2026-11-29'))?.slug).toBe('tier');
    expect(latestRaid([raids[0]!], new Date('2026-11-29'))).toBeUndefined();
  });

  it('lists the opened raids newest first, whatever their size', () => {
    expect(openedRaids(raids, new Date('2026-11-29')).map((r) => r.slug)).toEqual([
      'one-boss',
      'tier',
      'older',
    ]);
  });
});

describe('currentExpansionRaids', () => {
  const raid = (slug: string, expansionId: number, start: string) =>
    ({ slug, expansionId, encounters: [], starts: { eu: start } }) as unknown as Raid;

  it('keeps the opened raids of the newest expansion, newest first', () => {
    const raids = [
      raid('next-tier', 11, '2027-03-01'),
      raid('side', 11, '2026-10-14'),
      raid('tier', 11, '2026-08-19'),
      raid('old', 10, '2025-08-13'),
    ];
    expect(currentExpansionRaids(raids, new Date('2026-11-30')).map((r) => r.slug)).toEqual([
      'side',
      'tier',
    ]);
    expect(currentExpansionRaids([])).toEqual([]);
  });
});

describe('liveRaids', () => {
  const raid = (slug: string, bosses: number, start: string, end: string) =>
    ({
      slug,
      encounters: Array.from({ length: bosses }),
      starts: { eu: start },
      ends: { eu: end },
    }) as unknown as Raid;

  it('keeps the raids on now, newest first, a tier’s main raid before its small ones', () => {
    const raids = [
      raid('tier-mn-1', 9, '2026-03-18', '2026-08-19'),
      raid('the-tidebound-grotto', 1, '2026-08-19', '2030-01-01'),
      raid('the-unbinding-of-kithix', 1, '2026-10-14', '2030-01-01'),
      raid('the-venomous-abyss', 8, '2026-08-19', '2030-01-01'),
      raid('next', 8, '2027-03-01', '2030-01-01'),
    ];
    expect(liveRaids(raids, new Date('2026-12-02')).map((r) => r.slug)).toEqual([
      'the-unbinding-of-kithix',
      'the-venomous-abyss',
      'the-tidebound-grotto',
    ]);
  });
});

describe('validateRaidRankingsSearch', () => {
  it('adds the page to the raid pages URL', () => {
    expect(validateRaidRankingsSearch({ region: 'eu', page: '2' })).toEqual({
      region: 'eu',
      difficulty: undefined,
      page: 2,
    });
    expect(validateRaidRankingsSearch({ page: 1 }).page).toBeUndefined();
  });
});

describe('bossStates', () => {
  it('says killed, pulled or not reached for each boss in order', () => {
    const encounters = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }] as RaidEncounter[];
    expect(
      bossStates(
        encounters,
        [{ slug: 'a', firstDefeated: '2026-08-21' }],
        [{ slug: 'b', numPulls: 12, bestPercent: 4.2 }],
      ),
    ).toEqual([
      { state: 'killed', at: '2026-08-21' },
      { state: 'pulled', pulls: 12, bestPercent: 4.2 },
      { state: 'none' },
    ]);
  });
});

describe('bossesDefeated', () => {
  it('counts the raid bosses among the defeated', () => {
    const encounters = [{ slug: 'a' }, { slug: 'b' }] as RaidEncounter[];
    expect(bossesDefeated(encounters, [{ slug: 'b' }, { slug: 'z' }])).toBe(1);
    expect(bossesDefeated(encounters, undefined)).toBe(0);
  });
});
