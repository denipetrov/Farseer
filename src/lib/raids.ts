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
  return openedRaids(raids, now).filter((r) => r.encounters.length >= 3)[0];
}

/** When a raid first opened anywhere (its earliest regional start) */
const openedAt = (raid: Raid) =>
  Math.min(...Object.values(raid.starts).map((s) => Date.parse(s)), Infinity);

/**
 * The raids that have opened, newest first (by their earliest regional start; ties keep the
 * catalogue's order): the home's raid widgets take the first few
 */
export function openedRaids(raids: readonly Raid[], now: Date = new Date()): Raid[] {
  return raids
    .filter((r) => openedAt(r) <= now.getTime())
    .sort((a, b) => openedAt(b) - openedAt(a));
}

/** The raid rankings page's URL: the raid pages' plus the page (50 guilds a page) */
export interface RaidRankingsSearch extends RaidSearch {
  page?: number;
}

export const validateRaidRankingsSearch = (
  search: Record<string, unknown>,
): RaidRankingsSearch => ({
  ...validateRaidSearch(search),
  page: Number(search.page) > 1 ? Math.floor(Number(search.page)) : undefined,
});

export type BossState =
  | { state: 'killed'; at: string }
  | { state: 'pulled'; pulls: number | null; bestPercent: number | null }
  | { state: 'none' };

/**
 * Where a guild is on each of the raid's bosses, in the raid's order: killed (when), pulled
 * (how many times, the best health left), or not reached
 */
export function bossStates(
  encounters: readonly RaidEncounter[],
  defeated: readonly { slug: string; firstDefeated: string | null }[] | undefined,
  pulled:
    readonly { slug: string; numPulls: number | null; bestPercent: number | null }[] | undefined,
): BossState[] {
  return encounters.map((e) => {
    const kill = defeated?.find((d) => d.slug === e.slug && d.firstDefeated);
    if (kill) return { state: 'killed', at: kill.firstDefeated! };
    const pull = pulled?.find((p) => p.slug === e.slug);
    if (pull) return { state: 'pulled', pulls: pull.numPulls, bestPercent: pull.bestPercent };
    return { state: 'none' };
  });
}

/**
 * The current expansion's raids that have opened, newest first (the home's raid rankings;
 * the user, 2026-11-30): the expansion of the newest opened raid
 */
export function currentExpansionRaids(raids: readonly Raid[], now: Date = new Date()): Raid[] {
  const opened = openedRaids(raids, now);
  const expansion = opened[0]?.expansionId;
  return opened.filter((r) => r.expansionId === expansion);
}

/** How many of the raid's bosses a guild has defeated */
export const bossesDefeated = (
  encounters: readonly RaidEncounter[],
  defeated: readonly { slug: string }[] | undefined,
): number => {
  const slugs = new Set((defeated ?? []).map((d) => d.slug));
  return encounters.filter((e) => slugs.has(e.slug)).length;
};

/** A raid tier: the raids that closed together (or are all still on), as one choice */
export interface RaidTier {
  /** `<expansion>:<end>`, `open` for the raids on now */
  key: string;
  expansionId: number;
  /** Newest first, a tier's main raid before the small ones that opened with it */
  raids: Raid[];
}

/**
 * The raid tiers of a region, newest first (the PvE character's raid widget; the user,
 * 2026-12-04). Raider.io names no tiers, so a tier is the raids of an expansion that ended
 * on the same day in the region (Kith'ix, The Venomous Abyss and The Tidebound Grotto while
 * they are all on; Sporefall with MN Tier 1). Raids not opened there yet are left out.
 */
export function raidTiers(
  raids: readonly Raid[],
  region: string,
  now: Date = new Date(),
): RaidTier[] {
  const r = region as PveRegion;
  const startOf = (raid: Raid) => (raid.starts[r] ? Date.parse(raid.starts[r]) : openedAt(raid));
  // A region it never ran in: the first region's end
  const endOf = (raid: Raid) =>
    (r in raid.ends ? raid.ends[r] : Object.values(raid.ends)[0]) ?? null;
  const tiers = new Map<string, RaidTier>();
  for (const raid of raids) {
    if (startOf(raid) > now.getTime()) continue;
    const end = endOf(raid);
    const key = `${raid.expansionId}:${end && Date.parse(end) <= now.getTime() ? end : 'open'}`;
    const tier = tiers.get(key) ?? { key, expansionId: raid.expansionId, raids: [] };
    tier.raids.push(raid);
    tiers.set(key, tier);
  }
  const latest = (tier: RaidTier) => Math.max(...tier.raids.map(startOf));
  return [...tiers.values()]
    .map((tier) => ({
      ...tier,
      raids: tier.raids.sort(
        (a, b) => startOf(b) - startOf(a) || b.encounters.length - a.encounters.length,
      ),
    }))
    .sort((a, b) => latest(b) - latest(a));
}
