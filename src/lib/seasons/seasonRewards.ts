/**
 * Seasons & Rewards (the user, 2026-12-07): a page per game mode with a season dropdown, the
 * season's dates and titles, and what its achievements award. The rewards are Soulseeker's
 * (`src/api/seasonRewards.ts`); the dates and the title cutoffs come from the season lists
 * the other pages already load (`GET /pvp/seasons`, `GET /pve/mplus-seasons`).
 */
import type { PvpSeason } from '@/api/pvp';
import type { MplusSeason, PveRegion } from '@/api/pve';
import type { SeasonAchievement, SeasonMount } from '@/api/seasonRewards';

/** The menu's and the pages' glyph, until the user's own icon for it */
export const REWARDS_ICON = 'nav/hall-of-fame';

/** The page's URL: `?season=42` (PvP) or `?season=season-mn-2` (Mythic+); none: the newest */
export interface PvpRewardsSearch {
  season?: number;
}
export interface MplusRewardsSearch {
  season?: string;
}

export const validatePvpRewardsSearch = (search: Record<string, unknown>): PvpRewardsSearch => {
  const n = Number(search.season);
  return { season: Number.isInteger(n) && n > 0 && n < 10_000 ? n : undefined };
};

export const validateMplusRewardsSearch = (search: Record<string, unknown>): MplusRewardsSearch => {
  const s = typeof search.season === 'string' ? search.season.trim().toLowerCase() : '';
  return { season: /^[a-z0-9][a-z0-9-]{0,63}$/.test(s) ? s : undefined };
};

/** The regions a season's dates and cutoffs are shown for, in this order */
export const PVP_REWARD_REGIONS = ['us', 'eu', 'kr', 'tw'] as const;
export const MPLUS_REWARD_REGIONS: readonly PveRegion[] = ['us', 'eu', 'kr', 'tw', 'cn'];

export interface RegionDates {
  /** PvP has no China */
  region: PveRegion;
  startsAt: string | null;
  /** Null while it runs there (or unknown, for the oldest PvP seasons; see `ongoing`) */
  endsAt: string | null;
  /** Still running in that region */
  ongoing: boolean;
}

/** A PvP season's run in each region it has one */
export function pvpRegionDates(season: PvpSeason | undefined): RegionDates[] {
  if (!season) return [];
  return PVP_REWARD_REGIONS.flatMap((region) => {
    const run = season.regions[region];
    if (!run || (!run.startsAt && !run.endsAt && !run.current)) return [];
    return [{ region, startsAt: run.startsAt, endsAt: run.endsAt, ongoing: run.current }];
  });
}

/** A Mythic+ season's run in each region it has one; Raider.io's open end is null */
export function mplusRegionDates(season: MplusSeason | undefined): RegionDates[] {
  if (!season) return [];
  return MPLUS_REWARD_REGIONS.flatMap((region) => {
    const startsAt = season.starts[region];
    if (!startsAt) return [];
    const endsAt = season.ends[region] ?? null;
    return [{ region, startsAt, endsAt, ongoing: !endsAt }];
  });
}

/** A title a PvP season awards, and the rating it took in each region */
export interface PvpTitleRow {
  /** `Gladiator: Midnight Season 2`, `Hero of the Horde: Midnight Season 2` */
  title: string;
  bracket: '3v3' | 'rbg';
  faction: 'alliance' | 'horde' | null;
  ratings: Partial<Record<(typeof PVP_REWARD_REGIONS)[number], number | null>>;
}

/**
 * The titles in the season list: 3v3's Gladiator, and RBG's Hero, one per faction where the
 * factions' titles differ. Named by the first region that has the title; Shuffle and Blitz
 * award theirs per spec, which the list leaves out.
 */
export function pvpTitles(season: PvpSeason | undefined): PvpTitleRow[] {
  if (!season) return [];
  const rows = new Map<string, PvpTitleRow>();
  const add = (
    key: string,
    title: string | null | undefined,
    bracket: PvpTitleRow['bracket'],
    faction: PvpTitleRow['faction'],
    region: (typeof PVP_REWARD_REGIONS)[number],
    rating: number | null | undefined,
  ) => {
    if (!title) return;
    const row = rows.get(key) ?? { title, bracket, faction, ratings: {} };
    row.ratings[region] = rating ?? null;
    rows.set(key, row);
  };
  for (const region of PVP_REWARD_REGIONS) {
    const cutoffs = season.regions[region]?.cutoffs;
    if (!cutoffs) continue;
    for (const bracket of ['3v3', 'rbg'] as const) {
      const cutoff = cutoffs[bracket];
      if (!cutoff) continue;
      if (cutoff.factions) {
        for (const faction of ['alliance', 'horde'] as const) {
          const own = cutoff.factions[faction];
          add(`${bracket}-${faction}`, own?.title, bracket, faction, region, own?.rating);
        }
      } else {
        add(bracket, cutoff.title, bracket, null, region, cutoff.rating);
      }
    }
  }
  return [...rows.values()];
}

/** An achievement's mount, with the achievement that awards it */
export interface AchievementMount {
  mount: SeasonMount;
  achievement: SeasonAchievement;
}

/** The season's mounts, in the achievements' order; one card a mount */
export function seasonMounts(achievements: readonly SeasonAchievement[]): AchievementMount[] {
  const seen = new Set<number>();
  return achievements.flatMap((achievement) => {
    const mount = achievement.mount;
    if (!mount || seen.has(mount.id)) return [];
    seen.add(mount.id);
    return [{ mount, achievement }];
  });
}

/**
 * The Keystone tier an achievement is, by its English name ("Midnight Keystone Master: Season
 * 2", "Keystone Hero: Season Two"): Soulseeker sends no tier, and names arrive in English. The
 * key is the tier's in the season's cutoffs; null for any other achievement (the top titles).
 */
const KEYSTONE_TIER = /\bKeystone (Explorer|Conqueror|Master|Hero|Legend|Myth)\b/;

export function mplusKeystoneKey(achievementName: string): string | null {
  const tier = KEYSTONE_TIER.exec(achievementName)?.[1];
  return tier ? `keystone${tier}` : null;
}

/** The score a Keystone tier's achievement takes (the same in every region), or null */
export function mplusAchievementScore(
  season: MplusSeason | undefined,
  achievementName: string,
): number | null {
  const key = mplusKeystoneKey(achievementName);
  if (!season || !key) return null;
  for (const cutoffs of Object.values(season.cutoffs)) {
    const score = cutoffs?.keystones[key]?.score;
    if (score != null) return score;
  }
  return null;
}

/** The top 0.1% score in each region, for the season's title (`p999`, both factions) */
export function mplusTopCutoffs(
  season: MplusSeason | undefined,
): { region: PveRegion; score: number }[] {
  if (!season) return [];
  return MPLUS_REWARD_REGIONS.flatMap((region) => {
    const score = season.cutoffs[region]?.quantiles.p999?.all?.minScore;
    return score != null ? [{ region, score }] : [];
  });
}
