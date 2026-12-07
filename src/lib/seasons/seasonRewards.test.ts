import { describe, expect, it } from 'vitest';
import type { PvpSeason } from '@/api/pvp';
import type { MplusSeason } from '@/api/pve';
import type { SeasonAchievement } from '@/api/seasonRewards';
import {
  mplusAchievementScore,
  mplusKeystoneKey,
  mplusRegionDates,
  mplusTopCutoffs,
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
