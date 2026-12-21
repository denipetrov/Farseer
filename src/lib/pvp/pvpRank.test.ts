import { afterEach, describe, expect, it } from 'vitest';
import { iconNames } from '@/lib/assets/assets';
import { palette } from '@/styles/palette';
import {
  PVP_RANKS,
  bestRankInSeason,
  pvpRankIconUrl,
  rankForRating,
  rankOfHistoryEntry,
  type PvpHistoryInput,
  rankOfLadderRow,
  setPvpTiers,
  type PvpTierBand,
} from './pvpRank';

const SEASON = 42;
const entry = (tier: string, seasonId = SEASON, earnedByThisCharacter = true): PvpHistoryInput => ({
  tier,
  seasonId,
  earnedByThisCharacter,
});

describe('rankForRating: bands', () => {
  it.each([
    [null, 'unranked'],
    [0, 'unranked'],
    [999, 'unranked'],
    [1000, 'combatant'],
    [1399, 'combatant'],
    [1400, 'challenger'],
    [1799, 'challenger'],
    [1800, 'rival'],
    [2099, 'rival'],
    [2100, 'duelist'],
    [2299, 'duelist'],
    [2300, 'elite'],
    [3100, 'elite'],
  ])('rating %s → %s', (rating, id) => {
    expect(rankForRating({ rating }).id).toBe(id);
  });
});

describe('rankForRating: above 2300', () => {
  it("is Gladiator with this season's Gladiator-type title", () => {
    for (const tier of ['gladiator', 'legend', 'strategist', 'battle-mender']) {
      expect(rankForRating({ rating: 2400, seasonId: SEASON, history: [entry(tier)] }).id).toBe(
        'gladiator',
      );
    }
  });

  it("stays Elite with only an older season's title, a lower title, or another character's", () => {
    const rating = 2400;
    expect(rankForRating({ rating, seasonId: SEASON, history: [entry('gladiator', 41)] }).id).toBe(
      'elite',
    );
    expect(rankForRating({ rating, seasonId: SEASON, history: [entry('duelist')] }).id).toBe(
      'elite',
    );
    expect(
      rankForRating({ rating, seasonId: SEASON, history: [entry('gladiator', SEASON, false)] }).id,
    ).toBe('elite');
    expect(rankForRating({ rating, history: [entry('gladiator')] }).id).toBe('elite'); // no season
  });

  it('is Rank 1 at or above the Rank 1 cutoff, with or without the title', () => {
    expect(rankForRating({ rating: 2982, rankOneCutoff: 2982 }).id).toBe('rank-one');
    expect(rankForRating({ rating: 2981, rankOneCutoff: 2982 }).id).toBe('elite');
    expect(
      rankForRating({
        rating: 3000,
        rankOneCutoff: 2982,
        seasonId: SEASON,
        history: [entry('gladiator')],
      }).id,
    ).toBe('rank-one');
  });

  it('never gives Rank 1 or Gladiator below 2300', () => {
    expect(rankForRating({ rating: 2250, rankOneCutoff: 2200 }).id).toBe('duelist');
    expect(
      rankForRating({ rating: 2250, seasonId: SEASON, history: [entry('gladiator')] }).id,
    ).toBe('duelist');
  });
});

describe('pvpHistory', () => {
  it.each([
    ['combatant', 2],
    ['challenger', 3],
    ['rival', 4],
    ['duelist', 5],
    ['elite', 6],
    ['gladiator', 7],
    ['legend', 7],
    ['strategist', 7],
    ['battle-mender', 7],
    ['rank-one', 8],
  ])('tier %s → rankedpvp_0%i', (tier, icon) => {
    expect(rankOfHistoryEntry({ tier })?.icon).toBe(icon);
  });

  it('returns null for an unknown tier', () => {
    expect(rankOfHistoryEntry({ tier: 'hero' })).toBeNull();
  });

  it("picks a season's best entry", () => {
    const history = [entry('duelist'), entry('rank-one', 41), entry('elite'), entry('rival')];
    expect(bestRankInSeason(history, SEASON)?.id).toBe('elite');
    expect(bestRankInSeason(history, 41)?.id).toBe('rank-one');
    expect(bestRankInSeason(history, 40)).toBeNull();
    expect(bestRankInSeason(null, SEASON)).toBeNull();
  });

  it('can include titles another character of the account earned', () => {
    const history = [entry('gladiator', SEASON, false)];
    expect(bestRankInSeason(history, SEASON)).toBeNull();
    expect(bestRankInSeason(history, SEASON, { ownOnly: false })?.id).toBe('gladiator');
  });
});

describe('rank icons', () => {
  it('every rank has its icon, and every file is used', () => {
    for (const r of PVP_RANKS) {
      expect(pvpRankIconUrl(r)).toMatch(new RegExp(`rankedpvp_0${r.icon}\\.webp`));
    }
    const used = new Set(PVP_RANKS.map((r) => `rankedpvp_0${r.icon}`));
    expect(iconNames('pvp/ranked').filter((n) => !used.has(n))).toEqual([]);
  });
});

describe('leaderboard row rank', () => {
  it('follows the rating bands, and Rank 1 for a row in title range', () => {
    expect(rankOfLadderRow({ rating: 1650 }).id).toBe('challenger');
    expect(rankOfLadderRow({ rating: 2250, inTitleRange: false }).id).toBe('duelist');
    expect(rankOfLadderRow({ rating: 2500, inTitleRange: false }).id).toBe('elite');
    expect(rankOfLadderRow({ rating: 3100, inTitleRange: true }).id).toBe('rank-one');
  });

  it('gives Gladiator to an Elite rating with 150+ wins or a 2650+ rating, below Rank 1', () => {
    expect(rankOfLadderRow({ rating: 2400, inTitleRange: false, won: 150 }).id).toBe('gladiator');
    expect(rankOfLadderRow({ rating: 2400, inTitleRange: false, won: 149 }).id).toBe('elite');
    expect(rankOfLadderRow({ rating: 2649, inTitleRange: false, won: null }).id).toBe('elite');
    expect(rankOfLadderRow({ rating: 2650, inTitleRange: false, won: 10 }).id).toBe('gladiator');
    expect(rankOfLadderRow({ rating: 3613, inTitleRange: false, won: 130 }).id).toBe('gladiator');
    expect(rankOfLadderRow({ rating: 3565, inTitleRange: true, won: 400 }).id).toBe('rank-one');
    // Wins don't lift a rating below Elite
    expect(rankOfLadderRow({ rating: 2250, won: 900 }).id).toBe('duelist');
  });

  it('gives Rank 1 only from an Elite rating, whatever a tiny ladder cutoff says', () => {
    // Korea 3v3, Midnight season 2: the Rank 1 cutoff is 576
    expect(rankOfLadderRow({ rating: 1200, inTitleRange: true }).id).toBe('combatant');
    expect(rankOfLadderRow({ rating: 2299, inTitleRange: true }).id).toBe('duelist');
    expect(rankOfLadderRow({ rating: 2300, inTitleRange: true }).id).toBe('rank-one');
  });

  it('gives every rank its own colour in the palette (--color-rank-<id>)', () => {
    const key = (id: string) => id.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const colors = PVP_RANKS.map((r) => palette.rank[key(r.id) as keyof typeof palette.rank]);
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(colors).size).toBe(PVP_RANKS.length);
  });
});

describe("rankForRating: Blizzard's bands (/pvp/tiers)", () => {
  // As Blizzard lists them, lowest first, each band overlapping the next by 25
  const tiers = (top: number): PvpTierBand[] => [
    { name: 'Unranked', minRating: 0, maxRating: 1000 },
    { name: 'Combatant I', minRating: 975, maxRating: 1200 },
    { name: 'Combatant II', minRating: 1175, maxRating: 1400 },
    { name: 'Challenger I', minRating: 1375, maxRating: 1600 },
    { name: 'Challenger II', minRating: 1575, maxRating: 1800 },
    { name: 'Rival I', minRating: 1775, maxRating: 1950 },
    { name: 'Rival II', minRating: 1925, maxRating: 2100 },
    { name: 'Duelist', minRating: 2075, maxRating: top },
    { name: 'Elite', minRating: top - 25, maxRating: null },
  ];
  afterEach(() => setPvpTiers({}));

  it('starts a rank where the tier below it ends, I and II as one', () => {
    setPvpTiers({ '3v3': tiers(2300) });
    expect(rankForRating({ rating: 999 }).id).toBe('unranked');
    expect(rankForRating({ rating: 1000 }).id).toBe('combatant');
    expect(rankForRating({ rating: 1399 }).id).toBe('combatant');
    expect(rankForRating({ rating: 1400 }).id).toBe('challenger');
    expect(rankForRating({ rating: 2299 }).id).toBe('duelist');
    expect(rankForRating({ rating: 2300 }).id).toBe('elite');
  });

  it("reads each ladder by its family's bands, 3v3's for the rest", () => {
    setPvpTiers({ '3v3': tiers(2300), shuffle: tiers(2400) });
    expect(rankForRating({ rating: 2350, bracket: 'shuffle-monk-mistweaver' }).id).toBe('duelist');
    expect(rankForRating({ rating: 2350, bracket: '3v3' }).id).toBe('elite');
    expect(rankForRating({ rating: 2350, bracket: 'blitz-mage-fire' }).id).toBe('elite');
    expect(rankOfLadderRow({ rating: 2350 }, 'shuffle').id).toBe('duelist');
  });

  it('gives a tier added above Elite its own name, and keeps the bands it knows', () => {
    const added = { name: 'Paragon I', minRating: 2975, maxRating: 3200 };
    const top = { name: 'Paragon II', minRating: 3175, maxRating: null };
    const below = tiers(2500).map((x) => (x.name === 'Elite' ? { ...x, maxRating: 3000 } : x));
    setPvpTiers({ '3v3': [...below, added, top] });
    expect(rankForRating({ rating: 2499 }).id).toBe('duelist');
    expect(rankForRating({ rating: 2500 }).id).toBe('elite');
    const rank = rankForRating({ rating: 3300 });
    expect(rank).toMatchObject({ id: 'other', name: 'Paragon' });
    expect(pvpRankIconUrl(rank)).toBeDefined();
    // Still Rank 1 in title range
    expect(rankOfLadderRow({ rating: 3300, inTitleRange: true }).id).toBe('rank-one');
  });

  it("keeps the built-in bands for a family whose names it can't read", () => {
    setPvpTiers({ '3v3': [{ name: 'Mythic', minRating: 0, maxRating: null }] });
    expect(rankForRating({ rating: 2300 }).id).toBe('elite');
  });
});
