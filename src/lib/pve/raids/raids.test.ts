import { describe, expect, it } from 'vitest';
import type { Raid, RaidBossKill, RaidEncounter } from '@/api/pve';
import {
  bossStates,
  bossesDefeated,
  firstKills,
  currentExpansionRaids,
  currentRaid,
  openedRaids,
  raidTiers,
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

describe('currentRaid', () => {
  it('is the raid Soulseeker marks current', () => {
    const raids = [
      { slug: 'a', current: false },
      { slug: 'b', current: true },
    ] as Raid[];
    expect(currentRaid(raids)?.slug).toBe('b');
    expect(currentRaid([raids[0]!])).toBeUndefined();
  });
});

describe('openedRaids', () => {
  const raid = (slug: string, bosses: number, start: string) =>
    ({ slug, encounters: Array(bosses).fill({}), starts: { us: start } }) as Raid;
  const raids = [
    raid('one-boss', 1, '2026-10-14'),
    raid('future', 8, '2027-01-01'),
    raid('tier', 8, '2026-08-19'),
    raid('older', 9, '2026-03-18'),
  ];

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

describe('raidTiers', () => {
  const raid = (
    slug: string,
    expansionId: number,
    bosses: number,
    start: string,
    end: string | null,
  ) =>
    ({
      slug,
      expansionId,
      encounters: Array.from({ length: bosses }),
      starts: { eu: start },
      ends: { eu: end },
    }) as unknown as Raid;
  const now = new Date('2026-12-04');

  it('groups the raids that ended together, the open ones first, newest raid first', () => {
    const raids = [
      raid('the-unbinding-of-kithix', 11, 1, '2026-10-14', null),
      raid('the-tidebound-grotto', 11, 1, '2026-08-19', null),
      raid('the-venomous-abyss', 11, 8, '2026-08-19', '2030-01-01'),
      raid('sporefall', 11, 1, '2026-06-17', '2026-08-19'),
      raid('tier-mn-1', 11, 9, '2026-03-18', '2026-08-19'),
      raid('manaforge-omega', 10, 8, '2025-08-13', '2026-03-02'),
      raid('next-raid', 11, 8, '2027-01-01', null),
    ];
    expect(raidTiers(raids, 'eu', now).map((t) => [t.key, t.raids.map((r) => r.slug)])).toEqual([
      ['11:open', ['the-unbinding-of-kithix', 'the-venomous-abyss', 'the-tidebound-grotto']],
      ['11:2026-08-19', ['sporefall', 'tier-mn-1']],
      ['10:2026-03-02', ['manaforge-omega']],
    ]);
  });

  it('takes another region’s dates for a region the raid never ran in', () => {
    const r = {
      ...raid('x', 9, 8, '2024-01-01', '2024-06-01'),
      starts: { us: '2024-01-01' },
      ends: { us: '2024-06-01' },
    } as unknown as Raid;
    expect(raidTiers([r], 'cn', now).map((t) => t.key)).toEqual(['9:2024-06-01']);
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
