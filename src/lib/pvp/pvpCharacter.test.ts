import { describe, expect, it } from 'vitest';
import type { BlizzardItem, PvpCharacterBracket, PvpHistoryEntry } from '@/api/pvp';
import {
  blizzardEnchantName,
  blizzardGear,
  blizzardPicks,
  blizzardSlot,
  bracketGroups,
  bracketRecord,
  experienceCounts,
  ladderHistory,
  rankOneCutoff,
  rankOneFamily,
  rankOneTitles,
  seasonHistory,
} from './pvpCharacter';

// Manongauz's helm (Blizzard's equipment, cut), 2026-12-01
const helm: BlizzardItem = {
  item: { id: 271465 },
  slot: { type: 'HEAD', name: 'Head' },
  name: 'Warhelm of the Consecrated Flame',
  bonus_list: [13452, 13658],
  enchantments: [
    {
      display_string:
        'Enchanted: Enchant Helm - Empowered Blessing of Speed |A:Professions-ChatIcon-Quality-12-Tier2:20:20|a',
      enchantment_id: 7991,
    },
  ],
  sockets: [
    {
      item: { id: 240902, name: 'Flawless Versatile Amethyst' },
      display_string: '+16 Mastery & +7 Versatility',
    },
  ],
  set: {
    item_set: { id: 2062, name: 'Radiance of the Consecrated Flame' },
    items: [1, 2, 3, 4, 5].map((id) => ({ item: { id, name: `Piece ${id}` } })),
    effects: [{ required_count: 2 }, { required_count: 4 }],
  },
  level: { value: 308 },
  quality: { type: 'EPIC' },
};

describe('blizzardGear', () => {
  it('reads an item as the gear widgets do', () => {
    expect(blizzardGear([helm]).head).toEqual({
      item_id: 271465,
      name: 'Warhelm of the Consecrated Flame',
      item_level: 308,
      item_quality: 4,
      bonuses: [13452, 13658],
      enchant: 7991,
      gems: [240902],
      gems_detail: [{ id: 240902, name: '+16 Mastery & +7 Versatility' }],
      enchants_detail: [
        { name: 'Enchant Helm - Empowered Blessing of Speed', enchantmentId: 7991 },
      ],
      tier: '2062',
    });
  });

  it('keys slots as Raider.io does, and a two-piece set is no tier set', () => {
    const ring = {
      ...helm,
      slot: { type: 'FINGER_1', name: 'Ring' },
      set: { items: [], effects: [] },
    };
    const gear = blizzardGear([ring]);
    expect(Object.keys(gear)).toEqual(['finger1']);
    expect(gear.finger1!.tier).toBeUndefined();
    expect(blizzardSlot('MAIN_HAND')).toBe('mainhand');
  });

  it('cleans enchant names', () => {
    expect(blizzardEnchantName('Verzaubert: Helm - Segen')).toBe('Helm - Segen');
    expect(blizzardEnchantName('Enchanté : +41 Intelligence')).toBe('+41 Intelligence');
    expect(blizzardEnchantName('附魔：头盔')).toBe('头盔');
    expect(blizzardEnchantName('Enchanted: +41 Intellect & +4% Mana |A:x:20:20|a')).toBe(
      '+41 Intellect & +4% Mana',
    );
  });
});

describe('blizzardPicks', () => {
  it('adds up an apex talent’s tiers and names a pick by its spell', () => {
    const picks = blizzardPicks([
      { id: 1, rank: 1, tooltip: { spell_tooltip: { spell: { id: 10, name: 'A' } } } },
      { id: 2, rank: 1 },
      { id: 2, rank: 1 },
      { id: 2, rank: 2 },
      { id: 3, rank: 1, default_points: 1 },
    ]);
    expect(picks.map((p) => [p.node.id, p.rank, p.grantedNode])).toEqual([
      [1, 1, false],
      [2, 4, false],
      [3, 1, true],
    ]);
    expect(picks[0]!.node.entries[0]!.spell).toEqual({ id: 10, name: 'A', icon: null });
  });
});

const bracket = (
  b: string,
  rating: number,
  extra: Partial<PvpCharacterBracket> = {},
): PvpCharacterBracket => ({
  bracket: b,
  rating,
  played: 10,
  won: 6,
  lost: 4,
  specialization: null,
  rounds: null,
  rank: null,
  previousRating: null,
  ...extra,
});

describe('bracketGroups', () => {
  it('groups each bracket in the menu’s order, Shuffle’s specs by rating', () => {
    const groups = bracketGroups([
      bracket('3v3', 2481),
      bracket('shuffle-paladin-retribution', 1718),
      bracket('2v2', 3173),
      bracket('shuffle-paladin-holy', 2923),
    ]);
    expect(groups.map((g) => [g.kind, g.rows.map((r) => r.rating)])).toEqual([
      ['shuffle', [2923, 1718]],
      ['3v3', [2481]],
      ['2v2', [3173]],
    ]);
  });

  it('counts Solo Shuffle’s rounds', () => {
    const shuffle = bracket('shuffle-paladin-holy', 2923, {
      rounds: { played: 233, won: 134, lost: 99 },
    });
    expect(bracketRecord(shuffle)).toEqual({ won: 134, lost: 99, share: 134 / 233 });
    expect(bracketRecord(bracket('2v2', 1, { won: 0, lost: 0 })).share).toBeNull();
  });
});

const title = (tier: string, extra: Partial<PvpHistoryEntry> = {}): PvpHistoryEntry => ({
  achievementId: 1,
  name: tier,
  tier,
  division: null,
  expansion: 'Midnight',
  seasonNumber: 2,
  seasonId: 42,
  bracket: null,
  completedAt: '2026-08-01T00:00:00Z',
  earnedByThisCharacter: true,
  ...extra,
});

describe('titles', () => {
  const history = [
    title('rank-one', { bracket: 'shuffle', seasonId: 41 }),
    title('rank-one', { bracket: '3v3', seasonId: 38 }),
    title('rank-one', { bracket: '2v2', seasonId: 35 }),
    title('gladiator'),
    title('elite'),
    title('elite', { seasonNumber: 1 }),
    title('duelist', { seasonNumber: 1, expansion: 'The War Within' }),
  ];

  it('groups Rank 1 titles by ladder, Shuffle first', () => {
    expect(rankOneTitles(history).map((g) => [g.family, g.titles.length])).toEqual([
      ['shuffle', 1],
      ['arena', 2],
    ]);
  });

  it('counts the top titles, leaving out those never earned', () => {
    expect(experienceCounts(history)).toEqual([
      { key: 'rank-one-shuffle', count: 1 },
      { key: 'rank-one-arena', count: 2 },
      { key: 'gladiator', count: 1 },
      { key: 'elite', count: 2 },
      { key: 'duelist', count: 1 },
    ]);
  });

  it('counts each season once at its highest rated tier, the character’s own first', () => {
    const counts = experienceCounts([
      // Midnight 2: Duelist with the Rival and Combatant below it: one Duelist
      title('duelist'),
      title('rival'),
      title('combatant'),
      // Midnight 1: only Combatant here, a Duelist on another character: Combatant
      title('combatant', { seasonNumber: 1 }),
      title('duelist', { seasonNumber: 1, earnedByThisCharacter: false }),
      // TWW 3: only another character's: its Rival
      title('rival', {
        expansion: 'The War Within',
        seasonNumber: 3,
        earnedByThisCharacter: false,
      }),
      title('battle-mender', { expansion: 'The War Within', seasonNumber: 3 }),
    ]);
    expect(counts).toEqual([
      { key: 'battle-mender', count: 1 },
      { key: 'duelist', count: 1 },
      { key: 'rival', count: 1 },
      { key: 'combatant', count: 1 },
    ]);
  });

  it('keeps each season’s best title by expansion, preferring the character’s own', () => {
    const seasons = seasonHistory([
      title('elite', { seasonNumber: 2 }),
      title('gladiator', { seasonNumber: 2, earnedByThisCharacter: false }),
      title('duelist', { seasonNumber: 1 }),
      title('rival', {
        expansion: 'The War Within',
        seasonNumber: 3,
        earnedByThisCharacter: false,
      }),
    ]);
    expect(
      seasons.map((x) => [x.expansion, x.seasons.map((s) => [s.seasonNumber, s.best.tier])]),
    ).toEqual([
      [
        'Midnight',
        [
          [2, 'elite'],
          [1, 'duelist'],
        ],
      ],
      ['The War Within', [[3, 'rival']]],
    ]);
  });
});

describe('ladderHistory', () => {
  const history = [
    title('battle-mender'),
    title('elite'),
    title('legend'),
    title('rank-one', { bracket: 'shuffle' }),
  ];
  const tiers = (bracket: string) => ladderHistory(history, bracket).map((h) => h.tier);

  it('keeps a season-end title for its own ladder only', () => {
    expect(tiers('3v3')).toEqual(['elite']);
    expect(tiers('shuffle-paladin-holy')).toEqual(['elite', 'legend', 'rank-one']);
    expect(tiers('blitz-paladin-holy')).toEqual(['battle-mender', 'elite']);
  });
});

describe('rankOneFamily', () => {
  it('reads a title without a bracket by its name', () => {
    expect(rankOneFamily(null, 'Dread Gladiator: Battle for Azeroth Season 1')).toBe('arena');
    expect(rankOneFamily(null, 'Crimson Legend: Dragonflight Season 1')).toBe('shuffle');
    expect(rankOneFamily(null, 'Hero of the Alliance: Draconic')).toBe('rbg');
    expect(rankOneFamily('3v3', 'anything')).toBe('arena');
    expect(rankOneFamily(null, 'Something else')).toBe('other');
  });
});

describe('rankOneCutoff', () => {
  const cutoffs = {
    seasonName: null,
    final: false,
    rewardsFetchedAt: null,
    cutoff: {
      rating: 2700,
      title: null,
      achievementId: null,
      factions: { alliance: { rating: 2650, title: 'Hero', achievementId: 1 } },
    },
    total: 0,
    specs: [
      {
        class: 'paladin',
        spec: 'holy',
        classId: 2,
        specId: 65,
        count: 10,
        cutoff: { rating: 2900, title: null, achievementId: null, factions: null },
      },
    ],
  };

  it('takes the ladder’s cutoff, RBG by faction, Shuffle by spec', () => {
    expect(rankOneCutoff(bracket('3v3', 1), cutoffs, 'horde')).toBe(2700);
    expect(rankOneCutoff(bracket('rbg', 1), cutoffs, 'alliance')).toBe(2650);
    expect(rankOneCutoff(bracket('rbg', 1), cutoffs, 'horde')).toBe(2700);
    const holy = bracket('shuffle-paladin-holy', 1, { specialization: { id: 65, name: 'Holy' } });
    expect(rankOneCutoff(holy, cutoffs, null)).toBe(2900);
    expect(rankOneCutoff(bracket('2v2', 1), cutoffs, null)).toBeNull();
    expect(rankOneCutoff(bracket('3v3', 1), undefined, null)).toBeNull();
  });
});
