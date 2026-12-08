import { describe, expect, it } from 'vitest';
import type { PvpSeason } from '@/api/pvp';
import type { MplusSeason } from '@/api/pve';
import type { PvpGearItem, SeasonAchievement } from '@/api/seasonRewards';
import {
  mplusAchievementScore,
  mplusKeystoneKey,
  mplusRegionDates,
  mplusTopCutoffs,
  orderPvpAchievements,
  pvpAchievementRank,
  pvpGearFactions,
  pvpGearByClass,
  pvpGearClasses,
  pvpGearName,
  pvpRegionDates,
  pvpTitles,
  seasonMounts,
  validateMplusRewardsSearch,
  validatePvpRewardsSearch,
} from './seasonRewards';

const cutoff = (rating: number, title: string | null) => ({
  rating,
  title,
  achievementId: 1,
  factions: null,
});

const pvpSeason = {
  seasonId: 42,
  name: 'Player vs. Player (Midnight Season 2)',
  current: true,
  regions: {
    eu: {
      startsAt: '2026-08-19T00:00:00Z',
      endsAt: null,
      current: true,
      final: false,
      rewardsFetchedAt: null,
      cutoffs: {
        '3v3': cutoff(2982, 'Gladiator: Midnight Season 2'),
        rbg: {
          rating: null,
          title: null,
          achievementId: null,
          factions: {
            alliance: { rating: 2721, title: 'Hero of the Alliance: Venomous', achievementId: 2 },
            horde: { rating: 2721, title: 'Hero of the Horde: Venomous', achievementId: 3 },
          },
        },
      },
    },
    us: {
      startsAt: '2026-08-18T00:00:00Z',
      endsAt: null,
      current: true,
      final: false,
      rewardsFetchedAt: null,
      cutoffs: { '3v3': cutoff(2977, 'Gladiator: Midnight Season 2'), rbg: null },
    },
  },
} satisfies PvpSeason;

describe('search', () => {
  it('keeps a valid season and drops the rest', () => {
    expect(validatePvpRewardsSearch({ season: '42' })).toEqual({ season: 42 });
    expect(validatePvpRewardsSearch({ season: 'x' })).toEqual({ season: undefined });
    expect(validatePvpRewardsSearch({ season: '42', class: 'mage' })).toEqual({
      season: 42,
      class: 'mage',
    });
    expect(validatePvpRewardsSearch({ class: 'pirate' }).class).toBeUndefined();
    expect(validateMplusRewardsSearch({ season: 'Season-MN-2' })).toEqual({
      season: 'season-mn-2',
    });
    expect(validateMplusRewardsSearch({ season: '../x' })).toEqual({ season: undefined });
  });
});

describe('PvP', () => {
  it('lists the regions in order, with their dates', () => {
    expect(pvpRegionDates(pvpSeason).map((d) => [d.region, d.ongoing])).toEqual([
      ['us', true],
      ['eu', true],
    ]);
  });

  it('gives each title its rating per region, per faction where they differ', () => {
    const rows = pvpTitles(pvpSeason);
    expect(rows.map((r) => r.title)).toEqual([
      'Gladiator: Midnight Season 2',
      'Hero of the Alliance: Venomous',
      'Hero of the Horde: Venomous',
    ]);
    expect(rows[0]!.ratings).toEqual({ us: 2977, eu: 2982 });
    expect(rows[2]!.ratings).toEqual({ eu: 2721 });
  });
});

describe('achievements', () => {
  const achievement = (id: number, mountId: number | null): SeasonAchievement => ({
    achievementId: id,
    name: `a${id}`,
    reward: null,
    title: null,
    mount: mountId
      ? { id: mountId, name: `m${mountId}`, creatureDisplayId: null, image: null }
      : null,
    item: null,
  });

  it('gives each mount once, with the first achievement that awards it', () => {
    const mounts = seasonMounts([
      achievement(1, null),
      achievement(2, 7),
      achievement(3, 7),
      achievement(4, 8),
    ]);
    expect(mounts.map((m) => [m.mount.id, m.achievement.achievementId])).toEqual([
      [7, 2],
      [8, 4],
    ]);
  });

  it('reads the Keystone tier from the achievement name', () => {
    expect(mplusKeystoneKey('Midnight Keystone Master: Season 2')).toBe('keystoneMaster');
    expect(mplusKeystoneKey('Keystone Hero: Season Two')).toBe('keystoneHero');
    expect(mplusKeystoneKey('Venomous Hero: Midnight Season 2')).toBeNull();
  });
});

describe('PvP achievements in rank order', () => {
  const named = (name: string): SeasonAchievement => ({
    achievementId: null,
    name,
    reward: null,
    title: null,
    mount: null,
    item: null,
  });

  it('reads the rank from the name', () => {
    expect(pvpAchievementRank('Venomous Gladiator: Midnight Season 2')?.key).toBe('rank-one-arena');
    expect(pvpAchievementRank('Venomous Legend: Midnight Season 2')?.key).toBe('rank-one-shuffle');
    expect(pvpAchievementRank('Venomous Warlord: Midnight Season 2')?.key).toBe('rank-one-rbg');
    expect(pvpAchievementRank('Hero of the Alliance: Astral')?.key).toBe('rank-one-rbg');
    expect(pvpAchievementRank('Battle Mender: Midnight Season 2')?.key).toBe('battle-mender');
    expect(pvpAchievementRank('Rival II: Midnight Season 2')).toEqual({
      key: 'rival',
      division: 2,
    });
    expect(pvpAchievementRank('Deadly Gladiator')?.key).toBe('gladiator');
    expect(pvpAchievementRank("Deadly Gladiator's Frost Wyrm")).toBeNull();
  });

  it('puts the highest first, division II above I, the unknown last', () => {
    const season = [
      'Rival II: Midnight Season 2',
      'Battle Mender: Midnight Season 2',
      'Venomous Gladiator: Midnight Season 2',
      'Venomous Legend: Midnight Season 2',
      'Venomous Marshal: Midnight Season 2',
      'Combatant I: Midnight Season 2',
      'Something Else',
      'Rival I: Midnight Season 2',
      'Duelist: Midnight Season 2',
      'Gladiator: Midnight Season 2',
      'Elite: Midnight Season 2',
      'Legend: Midnight Season 2',
      'Strategist: Midnight Season 2',
    ].map(named);
    expect(orderPvpAchievements(season).map((a) => a.name)).toEqual([
      'Venomous Legend: Midnight Season 2',
      'Venomous Gladiator: Midnight Season 2',
      'Venomous Marshal: Midnight Season 2',
      'Gladiator: Midnight Season 2',
      'Legend: Midnight Season 2',
      'Strategist: Midnight Season 2',
      'Battle Mender: Midnight Season 2',
      'Elite: Midnight Season 2',
      'Duelist: Midnight Season 2',
      'Rival II: Midnight Season 2',
      'Rival I: Midnight Season 2',
      'Combatant I: Midnight Season 2',
      'Something Else',
    ]);
  });
});

describe('Mythic+', () => {
  const season = {
    starts: { us: '2026-08-18T00:00:00Z', cn: '2026-08-20T00:00:00Z' },
    ends: { us: null, cn: '2026-12-01T00:00:00Z' },
    cutoffs: {
      us: {
        status: 'ok',
        updatedAt: null,
        keystones: { keystoneMaster: { score: 2000, alliance: null, horde: null, all: null } },
        quantiles: {
          p999: {
            score: null,
            alliance: null,
            horde: null,
            all: {
              quantile: 0.999,
              minScore: 4108.4,
              populationCount: null,
              populationFraction: null,
              totalPopulation: null,
            },
          },
        },
      },
    },
  } as unknown as MplusSeason;

  it('gives each region its dates, open while it runs', () => {
    expect(mplusRegionDates(season)).toEqual([
      { region: 'us', startsAt: '2026-08-18T00:00:00Z', endsAt: null, ongoing: true },
      {
        region: 'cn',
        startsAt: '2026-08-20T00:00:00Z',
        endsAt: '2026-12-01T00:00:00Z',
        ongoing: false,
      },
    ]);
  });

  it('reads a tier’s score and the top 0.1% cutoffs', () => {
    expect(mplusAchievementScore(season, 'Midnight Keystone Master: Season 2')).toBe(2000);
    expect(mplusAchievementScore(season, 'Midnight Keystone Myth: Season 2')).toBeNull();
    expect(mplusAchievementScore(season, 'Venomous Hero: Midnight Season 2')).toBeNull();
    expect(mplusTopCutoffs(season)).toEqual([{ region: 'us', score: 4108.4 }]);
  });
});

describe('PvP gear', () => {
  const item = (name: string, itemId = 1): PvpGearItem => ({
    itemId,
    name,
    classes: [],
    seasonIds: [42],
    description: null,
    useText: null,
  });

  it('drops the ensemble and arsenal prefixes', () => {
    expect(pvpGearName(item('Ensemble: Venomous Gladiator’s Warrior Armor'))).toBe(
      'Venomous Gladiator’s Warrior Armor',
    );
    expect(pvpGearName(item('Arsenal: Elite Venomous Gladiator’s Weapons'))).toBe(
      'Elite Venomous Gladiator’s Weapons',
    );
    expect(pvpGearName(item('Gladiator’s Plate Armor'))).toBe('Gladiator’s Plate Armor');
  });

  it('lays the sets out by class, A–Z, the arsenals apart', () => {
    const warrior = { id: 1, name: 'Warrior' };
    const mage = { id: 8, name: 'Mage' };
    const dk = { id: 6, name: 'Death Knight' };
    const plate = (id: number, elite = false) => ({
      ...item(`Ensemble: ${elite ? 'Elite ' : ''}Cruel Gladiator’s Plate Armor`, id),
      classes: [warrior, dk],
    });
    const gear = {
      gladiatorSets: [
        plate(12),
        plate(11),
        { ...item('Ensemble: Cruel Gladiator’s Silk Armor', 20), classes: [mage] },
      ],
      eliteSets: [plate(31, true)],
      gladiatorWeapons: [item('Arsenal: Weapons', 40)],
      eliteWeapons: [],
    };
    const all = pvpGearByClass(gear);
    expect(all.classes.map((c) => c.cls.slug)).toEqual(['deathknight', 'mage', 'warrior']);
    const warriorSets = all.classes[2]!.sets;
    expect(warriorSets.gladiator.map((s) => [s.item.itemId, s.faction])).toEqual([
      [11, 'HORDE'],
      [12, 'ALLIANCE'],
    ]);
    expect(warriorSets.elite.map((s) => [s.item.itemId, s.faction])).toEqual([[31, undefined]]);
    expect(all.classes[1]!.sets.elite).toEqual([]);
    expect(all.weapons.gladiator.map((w) => w.item.itemId)).toEqual([40]);
    expect(all.weapons.elite).toEqual([]);

    expect([...pvpGearClasses(gear)].sort()).toEqual(['deathknight', 'mage', 'warrior']);
    expect(pvpGearClasses({ ...gear, gladiatorSets: [], eliteSets: [] }).size).toBe(0);

    const mageOnly = pvpGearByClass(gear, 'mage');
    expect(mageOnly.classes.map((c) => c.cls.slug)).toEqual(['mage']);
    expect(mageOnly.weapons.gladiator).toHaveLength(1);
  });

  it('reads a same-name pair as Horde (lower id) and Alliance (higher)', () => {
    const f = pvpGearFactions([
      item('Ensemble: Cruel Gladiator’s Plate Armor', 147660),
      item('Ensemble: Cruel Gladiator’s Plate Armor', 147659),
      item('Ensemble: Deadly Gladiator’s Plate Armor', 146543),
      item('Ensemble: Hateful Gladiator’s Plate Armor', 146563),
    ]);
    expect(f.get(147659)).toBe('HORDE');
    expect(f.get(147660)).toBe('ALLIANCE');
    expect(f.has(146543)).toBe(false);
    expect(f.has(146563)).toBe(false);
  });
});
