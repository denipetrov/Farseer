import type { PveBoard, PveRegion, Raid, RaidBossKill, RaidEncounter } from '@/api/pve';

/**
 * The raid pages (Hall of Fame; the user, 2026-11-29): boards per region and difficulty
 * from `/pve/raid` and `/pve/bosses`.
 */

/** The raid boards' regions, World first: they have no China */
export const RAID_REGIONS = ['world', 'us', 'eu', 'kr', 'tw'] as const;
export type RaidRegion = 'world' | Exclude<PveRegion, 'cn'>;

export const RAID_DIFFICULTIES = ['mythic', 'heroic', 'normal'] as const;
export type RaidDifficulty = (typeof RAID_DIFFICULTIES)[number];

/** The places a Hall of Fame names */
export const PODIUM = [1, 2, 3] as const;

/** The page's URL: all optional, invalid values dropped */
export interface RaidSearch {
  region?: RaidRegion;
  /** Absent: the hardest difficulty any of the raid's bosses has guilds on */
  difficulty?: RaidDifficulty;
}

export const validateRaidSearch = (search: Record<string, unknown>): RaidSearch => ({
  region:
    search.region !== 'world' && (RAID_REGIONS as readonly unknown[]).includes(search.region)
      ? (search.region as Exclude<PveBoard, 'cn' | 'world'>)
      : undefined,
  difficulty: (RAID_DIFFICULTIES as readonly unknown[]).includes(search.difficulty)
    ? (search.difficulty as RaidDifficulty)
    : undefined,
});

/**
 * A boss's first three kills, in place order, `null` for a place nobody has taken (shown as
 * TBA). A ranking without a kill date is progress, not a kill.
 */
export function firstKills(rankings: readonly RaidBossKill[] | undefined): (RaidBossKill | null)[] {
  const kills = (rankings ?? []).filter((r) => r.firstDefeated).sort((a, b) => a.rank - b.rank);
  return PODIUM.map((place) => kills[place - 1] ?? null);
}

/**
 * The newest raid with at least three bosses that has opened somewhere (the home's widget,
 * the user, 2026-11-29: the one- and two-boss raids beside a tier's main raid are passed
 * over). By its earliest regional start; ties go to the catalogue's order.
 */
export function latestRaid(raids: readonly Raid[], now: Date = new Date()): Raid | undefined {
  const opened = (raid: Raid) =>
    Math.min(...Object.values(raid.starts).map((s) => Date.parse(s)), Infinity);
  return raids
    .filter((r) => r.encounters.length >= 3 && opened(r) <= now.getTime())
    .sort((a, b) => opened(b) - opened(a))[0];
}

/** How many of the raid's bosses a guild has defeated */
export const bossesDefeated = (
  encounters: readonly RaidEncounter[],
  defeated: readonly { slug: string }[] | undefined,
): number => {
  const slugs = new Set((defeated ?? []).map((d) => d.slug));
  return encounters.filter((e) => slugs.has(e.slug)).length;
};
