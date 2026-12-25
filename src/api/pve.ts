/**
 * Soulseeker's PvE catalogue: every raid (`GET /pve/raids`) and every Mythic+ season with its
 * dungeons, cutoffs and the affixes (`GET /pve/mplus-seasons`). Both are small, change
 * rarely and feed the PvE sidebar and many pages, so they are fetched once the visitor is on
 * the PvE side (`usePveCatalogue`, mounted in the root layout) and read from the cache
 * everywhere else with `useQuery(raidsQuery())` / `useQuery(mplusSeasonsQuery())`.
 *
 * Types mirror Soulseeker's `CatalogueRaid` (`src/seasons/pve-catalogue.service.ts`) and
 * `src/pve/mplus-seasons/mplus-seasons.types.ts`. Names arrive in English; translate them
 * with `/i18n/names` (raids and bosses by slug, dungeons by slug, affixes by id).
 */
import type { PveBoard, PveRegion } from '@/lib/wow/regions';
import { queryOptions } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { packScoreColors, type ScoreScale } from '@/lib/pve/mythic-plus/mplusScoreColor';
import type { GameNamesResponse } from './gameNames';
import { api } from '.';

/** A PvE region key in `starts` / `ends` / `cutoffs`. */
export type { PveBoard, PveRegion };

/** Per region, ISO 8601. A region the raid or season never ran in is absent. */
type Starts = Partial<Record<PveRegion, string>>;
/** Per region; null while it is still open there (Raider.io's `2030-01-01` placeholder). */
type Ends = Partial<Record<PveRegion, string | null>>;

export interface RaidEncounter {
  id: number;
  slug: string;
  name: string;
  /**
   * The boss's icon (its "Mythic: <boss>" achievement's) on Blizzard's render server, as
   * Soulseeker finds it: null for a boss without one, and for a new raid's bosses until
   * Soulseeker's next icon pass. Show the unknown icon then.
   */
  iconUrl: string | null;
}

export interface Raid {
  slug: string;
  name: string;
  /** `NP`; null where Raider.io gives none */
  shortName: string | null;
  /** Raider.io's expansion id: 10 = The War Within, 11 = Midnight */
  expansionId: number;
  /**
   * As Raider.io names it: an icon name (`inv_1215_raid_achievement_kithix`) or, on some
   * raids, a numeric file id (`8039569`). Null before Battle for Azeroth.
   */
  icon: string | null;
  starts: Starts;
  ends: Ends;
  /** Bosses in order */
  encounters: RaidEncounter[];
  /**
   * The current raid, as every route takes it when no raid is asked (Soulseeker 5725779: of
   * the current expansion's raids open now, the one with the most bosses). One at most.
   */
  current: boolean;
  /** A season re-release of an older raid (Fated, Awakened) */
  rerelease: boolean;
  /** A re-release's original raid; null when not catalogued, and on every other raid */
  originalSlug: string | null;
}

export interface RaidsResponse {
  /** Newest expansion first, then the latest to open within it */
  raids: Raid[];
}

/** One faction, or both together (`all`), at one cutoff */
interface MplusCutoffBand {
  /** The quantile reached, 0–1 */
  quantile: number | null;
  /** The lowest Mythic+ score that reaches the cutoff */
  minScore: number | null;
  populationCount: number | null;
  populationFraction: number | null;
  totalPopulation: number | null;
}

interface MplusCutoff {
  /** The title's own threshold (2000 for Keystone Master); null for the top-percent cutoffs */
  score: number | null;
  alliance: MplusCutoffBand | null;
  horde: MplusCutoffBand | null;
  /** Both factions: the figure to show unless a faction is being compared */
  all: MplusCutoffBand | null;
}

/** A season's cutoffs in one region */
export interface MplusRegionCutoffs {
  /** `ok`: read. `missing`: Raider.io has none. `failed` / `unavailable`: not read. */
  status: 'ok' | 'missing' | 'failed' | 'unavailable';
  updatedAt: string | null;
  /** Title cutoffs, `keystoneExplorer` … `keystoneMyth`; a title the season didn't award is absent */
  keystones: Partial<Record<string, MplusCutoff>>;
  /** `p999` (top 0.1%) and `p990` (top 1%) */
  quantiles: Partial<Record<string, MplusCutoff>>;
}

/** `slug` and `name` are null only for a dungeon Soulseeker lacks (none today) */
export interface MplusDungeon {
  id: number;
  slug: string | null;
  name: string | null;
  shortName: string | null;
  challengeModeId: number | null;
  keystoneTimerSeconds: number | null;
  iconUrl: string | null;
  backgroundImageUrl: string | null;
  /** Every expansion whose seasons ran it */
  expansionIds: number[];
}

/** One step of a season's score colours: from this score up, this colour (`#ff8000`) */
export interface MplusScoreColor {
  score: number;
  color: string;
}

export interface MplusSeason {
  slug: string;
  name: string;
  shortName: string | null;
  /** Raider.io's expansion id: 10 = The War Within, 11 = Midnight */
  expansionId: number;
  /** Blizzard's season id: 0 for all of Legion */
  blizzardSeasonId: number | null;
  starts: Starts;
  ends: Ends;
  /** In the season's own order; a dungeon runs in several seasons, so it repeats */
  dungeons: MplusDungeon[];
  /** The archive holds characters or runs of it, in at least one region; false while live */
  hasArchivedData: boolean;
}

/** One season's cutoffs and score colours, left out of the list (most of its size) */
export interface MplusSeasonDetails {
  slug: string;
  /** Empty for a season without cutoffs (before TWW 3) */
  cutoffs: Partial<Record<PveRegion, MplusRegionCutoffs>>;
  /**
   * The season's score colours, highest first (Raider.io's, Soulseeker 5725779; 108–286
   * steps), packed (`ScoreScale`; the answer's `MplusScoreColor[]`): `scoreColor` reads them.
   * Null where Raider.io has none.
   */
  scoreColors: ScoreScale | null;
}

interface MplusAffix {
  id: number;
  name: string;
  slug: string | null;
  description: string | null;
  /** A game icon name, e.g. `ability_toughness` */
  icon: string | null;
}

/** `/pve/mplus-seasons/:season` as Soulseeker sends it: the season, its score colours as steps */
type MplusSeasonAnswer = Omit<MplusSeasonDetails, 'scoreColors'> & {
  scoreColors: MplusScoreColor[] | null;
};

export interface MplusSeasonsResponse {
  /** Newest expansion first, then the latest to open within it */
  seasons: MplusSeason[];
  /** Every affix seen, by id; not linked to seasons */
  affixes: MplusAffix[];
}

export const raidsQuery = () =>
  queryOptions({
    queryKey: ['pve', 'raids'],
    queryFn: ({ signal }) => api.get<RaidsResponse>('/pve/raids', undefined, signal),
    // Soulseeker is up to a day behind Rankwarden, and raids change a few times an expansion
    staleTime: 6 * 60 * 60_000,
    gcTime: 24 * 60 * 60_000,
  });

/** Every season and affix, without the cutoffs and score colours (`mplusSeasonQuery` has them) */
export const mplusSeasonsQuery = () =>
  queryOptions({
    queryKey: ['pve', 'mplus-seasons'],
    queryFn: ({ signal }) =>
      api.get<MplusSeasonsResponse>('/pve/mplus-seasons', { details: 'none' }, signal),
    staleTime: 30 * 60_000,
    gcTime: 24 * 60 * 60_000,
  });

/** One season's cutoffs and score colours; waits for its slug */
export const mplusSeasonQuery = (slug: string | undefined) =>
  queryOptions({
    queryKey: ['pve', 'mplus-season', slug],
    queryFn: async ({ signal }): Promise<MplusSeasonDetails> => {
      const season = await api.get<MplusSeasonAnswer>(
        `/pve/mplus-seasons/${encodeURIComponent(slug!)}`,
        undefined,
        signal,
      );
      return {
        slug: season.slug,
        cutoffs: season.cutoffs,
        scoreColors: season.scoreColors ? packScoreColors(season.scoreColors) : null,
      };
    },
    enabled: !!slug,
    // Soulseeker keeps it an hour: a live season's cutoffs move every M+ pass
    staleTime: 30 * 60_000,
    gcTime: 24 * 60 * 60_000,
  });

/**
 * Fetches the PvE catalogue while the visitor is on the PvE side, and keeps it cached when
 * they switch to PvP. Mounted once, in the root layout; anything that needs the data reads
 * the same queries (they are shared, not fetched twice).
 */
export function usePveCatalogue(enabled: boolean) {
  const raids = useQuery({ ...raidsQuery(), enabled });
  const mplusSeasons = useQuery({ ...mplusSeasonsQuery(), enabled });
  return { raids, mplusSeasons };
}

/**
 * Whether a raid or season is running in a region at `now`: it has opened there and has no
 * end yet.
 */
export function isRunningIn(
  entry: { starts: Starts; ends: Ends },
  region: PveRegion,
  now: Date = new Date(),
): boolean {
  const starts = entry.starts[region];
  return starts !== undefined && Date.parse(starts) <= now.getTime() && !entry.ends[region];
}

/** PvE boards' regions: one of Raider.io's, or `world` for all of them together. */

/** A character's best run in one dungeon, as stored (`dungeonRuns[]`) */
export interface MplusDungeonRun {
  dungeon: { id: number; name: string; slug: string; shortName: string | null };
  keystoneRunId: number;
  mythicLevel: number;
  score: number;
  clearTimeMs: number;
  /** Negative when over time */
  timeRemainingMs: number;
  /** 0 when depleted (over time); 1–3 when timed */
  numChests: number;
  completedAt: string;
  specId: number | null;
  role: string | null;
}

/** A character of the same account, on a current Mythic+ board (`/pve/character`'s `alts`) */
export interface MplusAlt {
  region: string;
  characterName: string;
  realmSlug: string;
  realmName: string | null;
  /** The character whose page this is */
  current: boolean;
  faction: string | null;
  /** Raider.io season slug of its board */
  season: string;
  mythicScore: number;
  previousMythicScore: number | null;
  dungeonsCovered: number;
  isFullyCovered: boolean;
  profile: {
    classId: number;
    className: string;
    specId: number | null;
    specName: string | null;
    raceId: number | null;
    raceName: string | null;
    level: number | null;
    role: string | null;
  };
  /** Best run per dungeon, highest score first */
  dungeonRuns: MplusDungeonRun[];
}

/** One row of `GET /pve/mplus-leaderboard` */
export interface MplusLeaderboardEntry {
  rank: number;
  characterName: string;
  realmName: string;
  realmSlug: string;
  region: PveRegion;
  faction: string | null;
  mythicScore: number;
  /** Before Rankwarden's latest write; null on a first write and on archived seasons */
  previousMythicScore?: number | null;
  /** False when a dungeon of the season has no run: the score is then a partial sum */
  isFullyCovered?: boolean;
  profile?: {
    classId: number | null;
    className: string | null;
    specId: number | null;
    specName: string | null;
    raceId: number | null;
    raceName: string | null;
    level: number | null;
    role: string | null;
  } | null;
  dungeonRuns?: MplusDungeonRun[];
  /**
   * The player account the character belongs to (opaque): rows with the same value are one
   * player's. Null when linked to none, and always on an archived season.
   */
  accountId?: string | null;
}

export interface MplusLeaderboardResponse {
  region: PveBoard;
  season: string;
  current: boolean;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  entries: MplusLeaderboardEntry[];
}

export interface MplusLeaderboardParams {
  region?: PveBoard;
  /** A season slug, or `current` */
  season?: string;
  /** Soulseeker's class slug; with `spec`, one spec's board */
  class?: string;
  spec?: string;
  /** `dps`, `healer`, `tank`, or `melee` / `ranged` (sent as `subRole`); not with a spec */
  role?: string;
  page?: number;
  pageSize?: number;
}

export const mplusLeaderboardQuery = ({
  region = 'world',
  season = 'current',
  class: cls,
  spec,
  role,
  page = 1,
  pageSize = 50,
}: MplusLeaderboardParams = {}) =>
  queryOptions({
    queryKey: ['pve', 'mplus-leaderboard', region, season, cls, spec, role, page, pageSize],
    queryFn: ({ signal }) =>
      api.get<MplusLeaderboardResponse>(
        '/pve/mplus-leaderboard',
        {
          region,
          season,
          class: cls,
          spec,
          role: role === 'tank' || role === 'healer' || role === 'dps' ? role : undefined,
          subRole: role === 'melee' || role === 'ranged' ? role : undefined,
          page,
          pageSize,
        },
        signal,
      ),
    staleTime: 60_000,
  });

/** A spec in `GET /pve/spec-representation`, counted by roster slot */
export interface PveRepresentedSpec {
  class: string;
  spec: string;
  classId: number | null;
  specId: number | null;
  className: string | null;
  specName: string | null;
  role: 'dps' | 'healer' | 'tank' | null;
  /** Roster slots: a player in forty runs counts forty times */
  count: number;
  /** Of all classified slots, 0–100 (not 0–1 as the PvP share) */
  percent: number;
  /** Of its role's slots, 0–100 */
  rolePercent: number;
}

/** `GET /pve/spec-representation`: one season's snapshot, a region and a dungeon (or all) */
export interface PveSpecRepresentation {
  region: PveBoard;
  season: string;
  /** A dungeon slug, or `all` */
  dungeon: string;
  /** `live`: still moving; `archive`: final */
  source: 'live' | 'archive';
  computedAt: string;
  runs: number;
  slots: number;
  classified: number;
  roles: { dps: number; tank: number; healer: number };
  /** Most played first */
  specs: PveRepresentedSpec[];
}

/**
 * Which specs a Mythic+ season's best runs were played with (the spec representation page
 * and its home widgets; the user, 2026-11-28). Per season, not per day: Rankwarden
 * recomputes the live season after every pass. A snapshot not counted yet is a 404.
 */
export const pveSpecRepresentationQuery = (region: PveBoard, dungeon = 'all', season = 'current') =>
  queryOptions({
    queryKey: ['pve', 'spec-representation', region, dungeon, season],
    queryFn: ({ signal }) =>
      api.get<PveSpecRepresentation>(
        '/pve/spec-representation',
        { region, dungeonSlug: dungeon, season },
        signal,
      ),
    staleTime: 10 * 60_000,
  });

/** One of a run's five players, as stored */
export interface MplusRosterMember {
  rioCharacterId: number;
  characterName: string;
  realmSlug: string;
  realmId: number | null;
  region: PveRegion;
  classId: number | null;
  className: string | null;
  specId: number | null;
  specName: string | null;
  role: 'tank' | 'healer' | 'dps' | null;
  faction: string | null;
  /** Raider.io hides the character: no page to link to */
  anonymized: boolean;
}

/** A timed run on `GET /pve/mplus-runs` */
export interface MplusRun {
  /** Its place on this board */
  rank: number;
  keystoneRunId: number;
  region: PveRegion;
  score: number;
  dungeon: { id: number; name: string; slug: string; shortName: string | null };
  mythicLevel: number;
  clearTimeMs: number;
  keystoneTimeMs: number;
  timeRemainingMs: number;
  /** 1–3: how far under the timer */
  numChests: number;
  completedAt: string;
  /** Named by `/pve/mplus-seasons`' `affixes` */
  affixIds: number[];
  faction: string | null;
  roster: MplusRosterMember[];
}

export interface MplusRunsResponse {
  region: PveBoard;
  season: string;
  current: boolean;
  dungeon: string | null;
  page: number;
  pageSize: number;
  /** Runs on the board; null when asked with `total=none` */
  total: number | null;
  /** Capped at the last page Soulseeker serves (row 200,000); null with `total=none` */
  totalPages: number | null;
  runs: MplusRun[];
}

/** A season's best timed runs by score, one page at a time (the runs board) */
export const mplusRunsQuery = ({
  region = 'world',
  season = 'current',
  dungeon,
  page = 1,
  pageSize = 50,
  withTotal = true,
}: {
  region?: PveBoard;
  /** A season slug, or `current` */
  season?: string;
  /** A dungeon slug of the season; absent: all */
  dungeon?: string;
  page?: number;
  pageSize?: number;
  /**
   * false: `total=none`, no board total (`total`, `totalPages` null). The count reads every
   * run of the board (~0.7 s for the live World board's 800,000, cold); the home's widget
   * never shows it (Soulseeker, 2026-12-25).
   */
  withTotal?: boolean;
}) =>
  queryOptions({
    queryKey: ['pve', 'mplus-runs', region, season, dungeon, page, pageSize, withTotal],
    queryFn: ({ signal }) =>
      api.get<MplusRunsResponse>(
        '/pve/mplus-runs',
        { region, season, dungeon, page, pageSize, total: withTotal ? undefined : 'none' },
        signal,
      ),
    staleTime: 60_000,
  });

/** One party member of a composition, as the runs store them */
interface MplusCompositionMember {
  /** Slugs; null for an id Soulseeker doesn't know */
  class: string | null;
  spec: string | null;
  classId: number;
  className: string;
  /** Null for a member reported without a spec */
  specId: number | null;
  specName: string | null;
  role: string;
}

export interface MplusComposition {
  /** 1 for the most played */
  rank: number;
  /** Runs among those read that this party finished */
  count: number;
  /** `count` over the runs read, 0–1 */
  share: number;
  /** Tank, healer, then damage dealers */
  members: MplusCompositionMember[];
}

export interface MplusCompositionsResponse {
  region: PveBoard;
  season: string;
  current: boolean;
  dungeon: string | null;
  /** The best runs asked to be read */
  top: number;
  /** Runs read: `top`, or fewer on a smaller board */
  runs: number;
  /** The 50 most played, most played first */
  compositions: MplusComposition[];
}

/** The most played parties among a board's best runs (the compositions page and widget) */
export const mplusCompositionsQuery = ({
  region = 'world',
  season = 'current',
  dungeon,
  top = 1000,
}: {
  region?: PveBoard;
  /** A season slug, or `current` */
  season?: string;
  /** A dungeon slug of the season; absent: all */
  dungeon?: string;
  /** How many of the best runs to count, 1–10,000 */
  top?: number;
}) =>
  queryOptions({
    queryKey: ['pve', 'mplus-compositions', region, season, dungeon, top],
    queryFn: ({ signal }) =>
      api.get<MplusCompositionsResponse>(
        '/pve/mplus-compositions',
        { region, season, dungeon, top },
        signal,
      ),
    // Soulseeker keeps it five minutes, as the runs
    staleTime: 5 * 60_000,
  });

/** The cutoffs now for one faction (or both, `all`): a score per top percentage */
export interface MplusCutoffPopulation {
  faction: 'all' | 'horde' | 'alliance';
  /** Characters Raider.io counted */
  population: number;
  percentiles: {
    /** 0.1, 1, 5, 10, 25, 40: the top percentage */
    percentile: number;
    cutoffScore: number;
    /** Characters at or above the score */
    tailSize: number;
  }[];
}

/** `GET /pve/mplus-cutoffs`: Raider.io's analysis, passed on as it comes (what is used) */
export interface MplusCutoffAnalysis {
  region: PveBoard;
  /** `2026-11-29` */
  snapshotDate: string;
  /** Both factions together; on a single region Horde and Alliance too */
  populations: MplusCutoffPopulation[];
  /** One entry a day since the season started */
  history: {
    date: string;
    population: number;
    cutoffs: { percentile: number; score: number }[];
  }[];
}

/**
 * A season's percentile cutoffs, now and day by day (the cutoffs pages). A 404: Raider.io
 * has no analysis for that season and region (TWW 1, some of Dragonflight).
 */
export const mplusCutoffsQuery = (region: PveBoard, season = 'current') =>
  queryOptions({
    queryKey: ['pve', 'mplus-cutoffs', region, season],
    queryFn: ({ signal }) =>
      api.get<MplusCutoffAnalysis>('/pve/mplus-cutoffs', { region, season }, signal),
    // Soulseeker keeps it an hour; Raider.io dates its snapshot by day
    staleTime: 30 * 60_000,
  });

/** A talent node of Raider.io's loadout, as the run page reads it */
export interface MplusTalentPick {
  node: {
    /** The game's node id (the full trees' too: talentTree.ts) */
    id: number;
    posX: number;
    /**
     * A hero talent's sub-tree; 0 in the class and spec trees. Absent before The War Within
     * (no hero talents: a Dragonflight raid kill's loadout)
     */
    subTreeId?: number;
    /** 1: a tiered node (its entries are the tiers); 2: a choice node; 3: the hero tree's choice */
    type: number;
    /** Raider.io marks a node important (a defining talent of the tree) */
    important?: boolean;
    /** Top to bottom; `row` counts the other way (from the bottom) */
    posY?: number;
    row?: number;
    col?: number;
    entries: {
      /** The game's entry id: which talent of a choice node was picked */
      id?: number;
      maxRanks?: number;
      spell?: { id: number; name: string; icon: string | null } | null;
    }[];
  };
  entryIndex: number;
  rank: number;
  /**
   * Given for free (a tree's starting talent, e.g. a hero tree's top node), not picked with a
   * point. Raider.io leaves these out of its lists; a loadout may hold an old one too (Holy
   * Bulwark beside Holy Armaments, both on the same spot)
   */
  grantedNode?: boolean;
}

/** A piece of gear on the run page */
/** What an embellished piece adds */
export interface GearEmbellishment {
  spellId: number | null;
  name: string | null;
  /** The name is in the page's language (the PvP character's: `blizzardGear`), not English */
  localized?: boolean;
}

export interface MplusRunItem {
  item_id?: number;
  name: string;
  icon?: string | null;
  item_level?: number;
  /** 0 poor … 5 legendary, 6 artifact, 7 heirloom */
  item_quality?: number;
  /** The tier set's number when it is a set piece */
  tier?: string;
  /** `id`: the gem's item id (Wowhead names it); `name`: its stats ("16 Crit & 7 Vers") */
  gems_detail?: { id?: number; name: string; icon?: string }[];
  /** For Wowhead's tooltip of the item as worn: its bonus ids, enchant id and gem ids */
  bonuses?: number[];
  /**
   * Its embellishment (Soulseeker 5fbe8d5): null when it has none; its spell and name are null
   * when Blizzard could not be asked. Absent on a run's gear and on pages cached before.
   */
  embellishment?: GearEmbellishment | null;
  enchant?: number;
  gems?: number[];
  /** `id`: the enchant's item (its scroll or kit): Wowhead names it and has its tooltip */
  enchants_detail?: {
    id?: number;
    name: string;
    icon?: string;
    /** Blizzard's enchantment id (the PvP character's): enchantments.ts names its item */
    enchantmentId?: number;
  }[];
}

/** One of a run's players, as Raider.io gives them (what the run page reads) */
export interface MplusRunMember {
  role: 'tank' | 'healer' | 'dps' | string;
  character: {
    id: number;
    name: string;
    class: { id: number; name: string; slug: string };
    spec: { id: number; name: string; slug: string } | null;
    race?: { id: number; name: string } | null;
    faction?: string | null;
    realm: { name: string; slug: string };
    region: { slug: string; short_name?: string };
    talentLoadout?: {
      specId?: number;
      loadout?: MplusTalentPick[];
      heroSubTreeId?: number | null;
      /** The game's loadout code (as "export" in game): Wowhead's calculator takes it */
      exportLoadoutText?: string | null;
      loadoutText?: string | null;
    } | null;
  };
  guild?: { name: string; realm?: { slug: string } } | null;
  items?: {
    item_level_equipped?: number;
    items?: Partial<Record<string, MplusRunItem>>;
  } | null;
  ranks?: { score?: number } | null;
}

/** `GET /pve/mplus-run`: one run's details, in Raider.io's field names */
export interface MplusRunDetails {
  season: string;
  keystone_run_id: number;
  dungeon: {
    id: number;
    name: string;
    short_name?: string;
    slug: string;
    icon_url?: string;
    keystone_timer_ms?: number;
  };
  mythic_level: number;
  score: number | null;
  clear_time_ms: number | null;
  keystone_time_ms: number | null;
  time_remaining_ms: number | null;
  num_chests: number | null;
  completed_at: string | null;
  faction: string | null;
  weekly_modifiers: { id: number; name: string; icon?: string; description?: string }[];
  roster: MplusRunMember[];
}

/**
 * One run's details (the run page and widget). Run ids are per season: the run's season
 * goes along when known (Soulseeker else finds it in Rankwarden's stores). Never changes:
 * kept as long as the visit.
 */
export const mplusRunQuery = (runId: number, season?: string) =>
  queryOptions({
    queryKey: ['pve', 'mplus-run', runId, season],
    queryFn: ({ signal }) =>
      api.get<MplusRunDetails>('/pve/mplus-run', { keystoneRunId: runId, season }, signal),
    staleTime: Infinity,
  });

/**
 * `GET /pve/character` (the whole page): Raider.io's profile with Blizzard's renders, and the
 * gear equipped now. Only what Farseer reads is typed; the run lists, raids and scores are
 * there too.
 */
/** A Mythic+ run as the character's lists give it (`/pve/character`, Raider.io's names) */
export interface PveRun {
  dungeon: string;
  mythic_level: number;
  completed_at: string;
  clear_time_ms: number;
  par_time_ms: number | null;
  /** 0: over the timer; 1 to 3: timed, by how much */
  num_keystone_upgrades: number | null;
  score: number;
  icon_url: string | null;
  background_image_url: string | null;
  /** Raider.io's page of the run: its id is in it (`pveRunId`) */
  url: string | null;
  affixes: { id: number; icon_url: string | null; wowhead_url: string | null }[];
  spec: { id: number } | null;
  role: 'tank' | 'healer' | 'dps' | string | null;
}

/** A season's scores: `all`, `tank`, `healer`, `dps`, `spec_0`…; Raider.io's colour for each */
export interface PveSeasonScores {
  season: string;
  scores: Partial<Record<string, number>>;
  colors: Partial<Record<string, string>>;
  /** Within the top 0.1% or 1% of the region; null below, or without cutoffs */
  topPercent: { percent: number; minScore: number } | null;
}

/** World, region and realm ranks: 0 when unranked */
export interface PveRank {
  world: number;
  region: number;
  realm: number;
}

/**
 * `GET /pve/character` (the whole page): Raider.io's profile with Blizzard's renders, the gear
 * and talents equipped now, the Mythic+ scores, ranks and runs. Only what Farseer reads is
 * typed; the raids are there too.
 */
export interface PveCharacter {
  region: string;
  realmSlug: string;
  character: {
    name: string;
    race?: string | null;
    raceId?: number | null;
    class?: string | null;
    classId?: number | null;
    activeSpecName?: string | null;
    activeSpecId?: number | null;
    gender?: string | null;
    faction: string | null;
    /** The realm's display name */
    realm?: string;
    achievementPoints?: number | null;
    /** `mainRaw`: the full-body render (1600 × 1200, transparent, the figure centred) */
    media?: { avatar: string; mainRaw: string | null } | null;
  };
  guild?: { name: string; realm: string | null } | null;
  gear?: {
    itemLevelEquipped: number | null;
    /** Keyed by slot; enchants and gems as details only (no `enchant` / `gems` ids) */
    items: Partial<Record<string, MplusRunItem>>;
  } | null;
  /** The active loadout: the trees' picks in Raider.io's shape, and its code */
  talentLoadout?: {
    loadout_spec_id?: number;
    loadout_text?: string | null;
    class_talents?: MplusTalentPick[];
    spec_talents?: MplusTalentPick[];
    hero_talents?: MplusTalentPick[];
  } | null;
  heroTalents?: string | null;
  heroTalentId?: number | null;
  /** The current expansion's raids by slug: "8/8 M", and the bosses killed per difficulty */
  raidProgression?: Partial<
    Record<
      string,
      {
        summary: string;
        total_bosses: number;
        normal_bosses_killed: number;
        heroic_bosses_killed: number;
        mythic_bosses_killed: number;
      }
    >
  >;
  /** Ahead of the Curve and Cutting Edge, when earned (dates), by raid */
  raidAchievementCurve?: { raid: string; aotc?: string | null; cutting_edge?: string | null }[];
  /**
   * Blizzard's kills per boss of the page's raids (or the raid asked for), by raid slug; null
   * when Blizzard could not be read (always in China)
   */
  raidBosses?: Partial<Record<string, PveRaidBoss[]>> | null;
  /** The current season, then the previous one (or only the season asked for) */
  mythicPlusScores?: PveSeasonScores[];
  /**
   * The current season's score Rankwarden held before this page's push (whole page only); null
   * when it has none for the season
   */
  previousMythicScore?: number | null;
  /**
   * The player account the character is linked to on the region's current board (opaque;
   * whole page only); null when it is on no current board or linked to none
   */
  accountId?: string | null;
  /**
   * Whether the character is on a current PvP ladder in its region (read from Rankwarden on
   * every answer; always false in China): false turns off the switch to its PvP page. Absent
   * from older answers.
   */
  hasPvPData?: boolean;
  /**
   * Every character of the account on a current Mythic+ board, any region: this one first
   * (`current`), then highest score first. Whole page only, and only with `accountId`.
   */
  alts?: MplusAlt[];
  /** `overall`, `class`, `tank`, `healer`, `dps`, `class_tank`…, `spec_<id>` (current season) */
  mythicPlusRanks?: Partial<Record<string, PveRank>> | null;
  mythicPlusBestRuns?: PveRun[];
  mythicPlusRecentRuns?: PveRun[];
  mythicPlusHighestLevelRuns?: PveRun[];
  mythicPlusWeeklyHighestLevelRuns?: PveRun[];
  /** When the oldest Raider.io part was fetched */
  fetchedAt?: string;
  stale?: boolean;
}

/** A raid boss's kills by the character, per difficulty (Blizzard's; `{}` never killed) */
export interface PveRaidBoss {
  /** The catalogue's encounter slug */
  slug: string;
  name: string;
  /** As the catalogue's encounter gives it: the boss's icon, null when it has none */
  iconUrl: string | null;
  kills: Partial<
    Record<'lfr' | 'normal' | 'heroic' | 'mythic', { count: number; lastKillAt: string | null }>
  >;
}

/** The parts of the page a raid needs: what one raid's call (`raidProgression`) answers */
export type PveRaidPart = Pick<
  PveCharacter,
  'raidProgression' | 'raidAchievementCurve' | 'raidBosses'
>;

/**
 * One raid's progress, curve and boss kills (`raidProgression=<slug>`): the raid widget asks
 * for raids the whole page has not (older expansions)
 */
export const pveCharacterRaidQuery = (region: string, realm: string, name: string, raid: string) =>
  queryOptions({
    queryKey: ['pve', 'character', region, realm, name.toLowerCase(), 'raid', raid],
    queryFn: ({ signal }) =>
      api.get<PveRaidPart>(
        '/pve/character',
        { region, realmSlug: realm, characterName: name, raidProgression: raid },
        signal,
      ),
    staleTime: 30 * 60_000,
  });

/** The character, the whole page, from Soulseeker's cache or Raider.io now (`forceRefresh`) */
export const fetchPveCharacter = (
  region: string,
  realm: string,
  name: string,
  forceRefresh = false,
  signal?: AbortSignal,
) =>
  api.get<PveCharacter>(
    '/pve/character',
    { region, realmSlug: realm, characterName: name, forceRefresh: forceRefresh || undefined },
    signal,
  );

export const pveCharacterQuery = (region: string, realm: string, name: string) =>
  queryOptions({
    queryKey: ['pve', 'character', region, realm, name.toLowerCase()],
    queryFn: ({ signal }) => fetchPveCharacter(region, realm, name, false, signal),
    // Soulseeker keeps it a while; a visit needs it once
    staleTime: 10 * 60_000,
  });

/**
 * One Mythic+ season's scores of the character (`mplusSeasonScore`): only the scores, the
 * runs and ranks being the whole page's (the current season's)
 */
export const pveCharacterSeasonQuery = (
  region: string,
  realm: string,
  name: string,
  season: string,
) =>
  queryOptions({
    queryKey: ['pve', 'character', region, realm, name.toLowerCase(), 'season', season],
    queryFn: ({ signal }) =>
      api.get<Pick<PveCharacter, 'mythicPlusScores'>>(
        '/pve/character',
        { region, realmSlug: realm, characterName: name, mplusSeasonScore: season },
        signal,
      ),
    staleTime: 30 * 60_000,
  });

/** A guild as the PvE boards name it. Fields other than `id` are null for a guild not stored. */
export interface PveGuildRef {
  id: number;
  name: string | null;
  faction: string | null;
  logo: string | null;
  realm: string | null;
  realmSlug: string | null;
  region: PveRegion | null;
}

/** `GET /pve/raid`: one raid's top hundred guilds. Only what the site reads so far. */
export interface RaidBoardResponse {
  region: PveBoard;
  difficulty: 'mythic' | 'heroic' | 'normal';
  raid: { slug: string; name: string; icon: string | null; encounters: RaidEncounter[] };
  updatedAt: string | null;
  guilds: {
    rank: number;
    regionRank?: number;
    guild: PveGuildRef;
    /** The bosses the guild has killed, by encounter */
    encountersDefeated?: { slug: string; firstDefeated: string | null }[];
    /** The bosses it has pulled: how often, the best health left (%) */
    encountersPulled?: {
      slug: string;
      numPulls: number | null;
      bestPercent: number | null;
      isDefeated: boolean;
    }[];
  }[];
}

/** A guild's place on a boss's board (`GET /pve/bosses`) */
export interface RaidBossKill {
  rank: number;
  /** The raiders' average item level when known */
  itemLevelAvg?: number | null;
  /** Pulls before the kill; often null or 0 (Raider.io's) */
  attempts?: number | null;
  guild: PveGuildRef;
  /** Null for a guild ranked for progress, without a kill */
  firstDefeated: string | null;
}

export interface RaidBossesResponse {
  region: PveBoard;
  /** The difficulty every boss is answered at; null when no board has guilds */
  difficulty: RaidBoardResponse['difficulty'] | null;
  bosses: { bossName: string; bossSlug: string; bossRankings: RaidBossKill[] }[];
}

/**
 * The first guilds to kill each boss of a raid. Without a difficulty, Soulseeker answers at
 * the hardest one any boss has guilds on.
 */
export const raidBossesQuery = ({
  raidSlug,
  bossSlug,
  region = 'world',
  difficulty,
  top = 50,
}: RaidBoardParams & {
  /** One boss of the raid; absent: all of them */
  bossSlug?: string;
  /** The first guilds a boss, 1–50 */
  top?: number;
}) =>
  queryOptions({
    queryKey: ['pve', 'bosses', raidSlug, bossSlug, region, difficulty, top],
    queryFn: ({ signal }) =>
      api.get<RaidBossesResponse>(
        '/pve/bosses',
        { raidSlug, bossSlug, region, difficulty, top },
        signal,
      ),
    staleTime: 5 * 60_000,
  });

export interface RaidBoardParams {
  /** A catalogue raid, or `current` (the tier's main raid) */
  raidSlug: string;
  region?: Exclude<PveBoard, 'cn'>;
  difficulty?: RaidBoardResponse['difficulty'];
}

/**
 * A raid's top hundred guilds. Without a difficulty, Soulseeker answers at the hardest one
 * with guilds in the region (the answer's `difficulty`).
 */
export const raidBoardQuery = ({ raidSlug, region = 'world', difficulty }: RaidBoardParams) =>
  queryOptions({
    queryKey: ['pve', 'raid', raidSlug, region, difficulty],
    queryFn: ({ signal }) =>
      api.get<RaidBoardResponse>('/pve/raid', { raidSlug, region, difficulty }, signal),
    staleTime: 5 * 60_000,
  });

/**
 * Icons for raids the catalogue has none for (Raider.io sends null before Battle for
 * Azeroth), by raid slug: the names the user gave (2026-11-25) and their pattern, each
 * checked on Raider.io's image server.
 */
export const RAID_ICON_FALLBACK: Readonly<Record<string, string>> = {
  'the-emerald-nightmare': 'achievement_emeraldnightmare',
  'trial-of-valor': 'achievement_raid_trialofvalor',
  'the-nighthold': 'achievement_thenighthold',
  'tomb-of-sargeras': 'achievement_raid_tombofsargeras',
  'antorus-the-burning-throne': 'achievement_raid_argusraid',
};

/**
 * A raid's icon on Raider.io's image server: the catalogue's `icon` (an icon name or a
 * numeric file id, both served under the same path), else `RAID_ICON_FALLBACK`. Null when
 * neither has one: show the unknown icon.
 */
export function raidIconUrl(raid: Pick<Raid, 'slug' | 'icon'>): string | null {
  return gameIconUrl(raid.icon ?? RAID_ICON_FALLBACK[raid.slug]);
}

/** A game icon by its name (`achievement_zone_azjkahet`) or file id, as Raider.io serves it */
export const gameIconUrl = (icon: string | undefined | null): string | null =>
  icon ? `https://cdn.raiderio.net/images/wow/icons/large/${encodeURIComponent(icon)}.jpg` : null;

/**
 * A raid's name in the page's language (`/i18n/names`), else Raider.io's English one. A
 * re-release keeps the English one ("Awakened Vault of the Incarnates", "Fated Castle
 * Nathria"): its translated name is the original raid's, and the two could not be told apart.
 */
export const raidName = (
  names: GameNamesResponse | undefined,
  raid: Pick<Raid, 'slug' | 'name'> & { rerelease?: boolean },
): string => (!raid.rerelease && names?.raids[raid.slug]?.name) || raid.name;

/** A boss's name in the page's language, else Raider.io's English one. */
export const bossName = (
  names: GameNamesResponse | undefined,
  raid: Raid,
  boss: RaidEncounter,
): string => names?.raids[raid.slug]?.bosses[boss.slug] || boss.name;
