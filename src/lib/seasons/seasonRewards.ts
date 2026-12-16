/**
 * Seasons & Rewards (the user, 2026-12-07): a page per game mode with a season dropdown, the
 * season's dates and titles, and what its achievements award. The rewards are Soulseeker's
 * (`src/api/seasonRewards.ts`); the dates and the title cutoffs come from the season lists
 * the other pages already load (`GET /pvp/seasons`, `GET /pve/mplus-seasons`).
 */
import type { PvpSeason } from '@/api/pvp';
import type { MplusSeason, PveRegion } from '@/api/pve';
import type {
  PvpGearItem,
  PvpSeasonGear,
  PvpViciousMount,
  SeasonAchievement,
  SeasonMount,
} from '@/api/seasonRewards';
import type { MessageKey } from '@/i18n/messages';
import { EXPERIENCE_ORDER, type ExperienceKey } from '@/lib/pvp/pvpCharacter';
import { allClasses, type ClassSlug, type WowClass } from '@/lib/wow/classes';
import { classesAz } from '@/lib/wow/gameOrder';

/** The menu's and the pages' glyph, until the user's own icon for it */
export const REWARDS_ICON = 'nav/hall-of-fame';

/** The page's URL: `?season=42` (PvP) or `?season=season-mn-2` (Mythic+); none: the newest */
export interface PvpRewardsSearch {
  season?: number;
  /** The gear shown: this class's sets (and every arsenal); none: every set */
  class?: ClassSlug;
}
export interface MplusRewardsSearch {
  season?: string;
  /** The raid part's raid (`?raid=the-venomous-abyss`); none: the one in progress */
  raid?: string;
}

export const validatePvpRewardsSearch = (search: Record<string, unknown>): PvpRewardsSearch => {
  const n = Number(search.season);
  return {
    season: Number.isInteger(n) && n > 0 && n < 10_000 ? n : undefined,
    class: allClasses().find((c) => c.slug === search.class)?.slug,
  };
};

const slugParam = (v: unknown): string | undefined => {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(s) ? s : undefined;
};

export const validateMplusRewardsSearch = (
  search: Record<string, unknown>,
): MplusRewardsSearch => ({
  season: slugParam(search.season),
  raid: slugParam(search.raid),
});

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

/**
 * A Mythic+ season's (or a raid's: the same `starts` and `ends`) run in each region it has
 * one; Raider.io's open end is null
 */
export function mplusRegionDates(
  season: Pick<MplusSeason, 'starts' | 'ends'> | undefined,
): RegionDates[] {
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
 * The item a Vicious mount's name, tooltip and link come from: its own, else the first of a
 * pair Rankwarden can't tell apart. The pair's items share name and tooltip (Wowhead's
 * 275432 and 275433, season 42's boars, word for word), so either shows the right card; the
 * link may open the other side's item. Null when none is known (a mount stored before).
 */
export function viciousMountItem(mount: PvpViciousMount): number | null {
  return mount.itemId ?? mount.itemCandidateIds?.[0] ?? null;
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

/**
 * Blizzard's reward words, which come in English, by their fixed parts (the user, 2026-12-10:
 * static text, so translated): a whole phrase ("Reward: Pennant & Seasonal Character Title"),
 * or a label before a title or a name ("Character Title: Venomous Gladiator"). Every wording
 * Soulseeker sent for PvP 1–42 and Mythic+ SL 3 – MN 2 is here.
 */
const REWARD_PHRASES: Record<string, MessageKey> = {
  'Reward: Pennant & Seasonal Character Title': 'rewards.words.pennantTitle',
  'Reward: Legend Pennant & Seasonal Character Title': 'rewards.words.legendPennantTitle',
  'Reward: Seasonal Character Title': 'rewards.words.seasonalTitleReward',
  'Reward: Gladiator Mount & Seasonal Character Title': 'rewards.words.mountTitle',
  'Reward: Gladiator Mount, Customization, Seasonal Character Title':
    'rewards.words.mountCustomizationTitle',
  'Mount Reward: Vicious Saddle': 'rewards.words.viciousSaddle',
};
/** Longest first, so "Seasonal Character Title:" is not read as "Character Title:" */
const REWARD_LABELS: readonly [string, MessageKey][] = [
  ['Seasonal Character Title:', 'rewards.words.seasonalTitle'],
  ['Character Title:', 'rewards.words.characterTitle'],
  ['Weapon Illusion:', 'rewards.words.illusion'],
  ['Title:', 'rewards.words.title'],
  ['Mount:', 'rewards.words.mount'],
];

/**
 * Reward words in the site's language: a known phrase translated whole, a known label
 * translated before the rest as sent (a title, a name); anything else as sent. A label
 * ending in a full-width colon ("头衔：") takes no space after it.
 */
export function localRewardWords(words: string, t: (key: MessageKey) => string): string {
  const phrase = REWARD_PHRASES[words];
  if (phrase) return t(phrase);
  for (const [label, key] of REWARD_LABELS) {
    if (!words.startsWith(label)) continue;
    const local = t(key);
    const rest = words.slice(label.length).trimStart();
    return local.endsWith('：') ? local + rest : `${local} ${rest}`;
  }
  return words;
}

/** A PvP season achievement's rank by the title its English name starts with */
const PVP_RANK_OF: Record<string, ExperienceKey> = {
  Gladiator: 'gladiator',
  Legend: 'legend',
  Strategist: 'strategist',
  'Battle Mender': 'battle-mender',
  Elite: 'elite',
  Duelist: 'duelist',
  Rival: 'rival',
  Challenger: 'challenger',
  Combatant: 'combatant',
};

/**
 * Where a PvP season achievement stands among the ranks (`EXPERIENCE_ORDER`), by its
 * English name, and its division (II above I):
 * - "Venomous Gladiator: …" Rank 1 in arena, "Venomous Legend: …" in Solo Shuffle,
 *   "Venomous Strategist: …" in Blitz; "Venomous Marshal / Warlord: …" and "Hero of the
 *   Alliance / Horde: …" in RBG;
 * - "Gladiator: …", "Elite: …", "Rival II: …" their own rank;
 * - a legacy season's title with no season in its name ("Deadly Gladiator") its Gladiator.
 * Null for anything else (a legacy mount's achievement).
 */
export function pvpAchievementRank(name: string): { key: ExperienceKey; division: number } | null {
  const at = name.lastIndexOf(': ');
  const head = at >= 0 ? name.slice(0, at) : name;
  const own = /^(.+?)(?: (I{1,3}))?$/.exec(head)!;
  const division = own[2]?.length ?? 0;
  const rank = PVP_RANK_OF[own[1]!];
  if (rank) return { key: rank, division };
  if (/^Hero of the (Alliance|Horde)$/.test(head) || /^\S+ (Marshal|Warlord)$/.test(head))
    return { key: 'rank-one-rbg', division: 0 };
  const titled = /^\S+ (Gladiator|Legend|Strategist)$/.exec(head)?.[1];
  if (!titled) return null;
  if (at < 0) return titled === 'Gladiator' ? { key: 'gladiator', division: 0 } : null;
  const family = { Gladiator: 'arena', Legend: 'shuffle', Strategist: 'blitz' }[titled];
  return { key: `rank-one-${family}` as ExperienceKey, division: 0 };
}

/** A PvP season's achievements in rank order, highest first; the unknown last, as sent */
export function orderPvpAchievements(
  achievements: readonly SeasonAchievement[],
): SeasonAchievement[] {
  const place = (a: SeasonAchievement) => {
    const rank = pvpAchievementRank(a.name);
    return rank ? EXPERIENCE_ORDER.indexOf(rank.key) * 10 - rank.division : Infinity;
  };
  return achievements
    .map((a, i) => ({ a, i, at: place(a) }))
    .sort((x, y) => (x.at === y.at ? x.i - y.i : x.at - y.at))
    .map((x) => x.a);
}

/** A set or arsenal with the faction of its look, where it comes as a pair */
export interface PvpGearPiece {
  item: PvpGearItem;
  faction?: 'HORDE' | 'ALLIANCE';
}

/** Gladiator's or its Elite look: a card's two sub-sections */
export const PVP_GEAR_TIERS = ['gladiator', 'elite'] as const;
export type PvpGearTier = (typeof PVP_GEAR_TIERS)[number];

/** A card's pieces by tier, each in item id order (a pair: Horde, Alliance); empty where none */
export type PvpGearTiers = Record<PvpGearTier, PvpGearPiece[]>;

/** One class's sets */
export interface PvpClassGear {
  cls: WowClass;
  sets: PvpGearTiers;
}

/**
 * A season's gear laid out by class (the user, 2026-12-08): a card per class, A–Z as the
 * class filter, with its Gladiator and Elite sets apart (a set of an armour type, before
 * Dragonflight, under each of its classes), and the arsenals and the tabards apart, as no
 * class's (the user, 2026-12-10: tabards beside the weapons). With a class picked, that
 * class's card alone; the arsenals and tabards stay.
 */
export function pvpGearByClass(
  gear: PvpSeasonGear,
  pick?: ClassSlug,
): { classes: PvpClassGear[]; weapons: PvpGearTiers; tabards: PvpGearPiece[] } {
  const factions = pvpGearFactions([
    ...gear.gladiatorSets,
    ...gear.eliteSets,
    ...gear.gladiatorWeapons,
    ...gear.eliteWeapons,
  ]);
  const pieces = (items: readonly PvpGearItem[], keep: (i: PvpGearItem) => boolean = () => true) =>
    items
      .filter(keep)
      .sort((a, b) => a.itemId - b.itemId)
      .map((item): PvpGearPiece => ({ item, faction: item.faction ?? factions.get(item.itemId) }));
  const classes = classesAz()
    .filter((c) => !pick || c.slug === pick)
    .map((cls) => {
      const own = (i: PvpGearItem) => i.classes.some((c) => c.id === cls.id);
      return {
        cls,
        sets: { gladiator: pieces(gear.gladiatorSets, own), elite: pieces(gear.eliteSets, own) },
      };
    })
    .filter((c) => c.sets.gladiator.length + c.sets.elite.length > 0);
  return {
    classes,
    weapons: { gladiator: pieces(gear.gladiatorWeapons), elite: pieces(gear.eliteWeapons) },
    // Soulseeker names their faction (a pair shares its name, the Alliance's id the lower):
    // as sent, Alliance first
    tabards: (gear.gladiatorTabards ?? []).map((item) => ({
      item,
      faction: item.faction ?? undefined,
    })),
  };
}

/**
 * The classes with a set this season, for the class filter (the user, 2026-12-08: a class
 * with none, as Demon Hunter before Legion, is disabled). Empty: no filter at all.
 */
export function pvpGearClasses(gear: PvpSeasonGear): Set<ClassSlug> {
  const ids = new Set(
    [...gear.gladiatorSets, ...gear.eliteSets].flatMap((i) => i.classes.map((c) => c.id)),
  );
  return new Set(
    allClasses()
      .filter((c) => ids.has(c.id))
      .map((c) => c.slug),
  );
}

/**
 * Which faction each of a pair is for (the user, 2026-12-08), where Soulseeker sends none
 * (its `faction` is for the tabards). BfA and Legion sell a set twice, a Horde and an Alliance
 * look under one name, and Blizzard sends no faction: of two
 * items of one name, the lower item id is Horde's, the higher Alliance's. A name
 * found once (or more than twice) gets none.
 */
export function pvpGearFactions(items: readonly PvpGearItem[]): Map<number, 'HORDE' | 'ALLIANCE'> {
  const byName = new Map<string, number[]>();
  for (const i of items) byName.set(i.name, [...(byName.get(i.name) ?? []), i.itemId]);
  const factions = new Map<number, 'HORDE' | 'ALLIANCE'>();
  for (const ids of byName.values()) {
    if (ids.length !== 2) continue;
    const [low, high] = [...ids].sort((a, b) => a - b) as [number, number];
    factions.set(low, 'HORDE').set(high, 'ALLIANCE');
  }
  return factions;
}

const GEAR_PREFIX = /^(?:Ensemble|Arsenal): /;

/**
 * A set's or arsenal's name without Blizzard's item prefix: "Venomous Gladiator's Warrior
 * Armor" from "Ensemble: Venomous Gladiator's Warrior Armor" (names arrive in English). With
 * `local`, the name in the site's language (Wowhead's), its prefix dropped the same way: up
 * to its first colon ("Ensemble : armure…", "套装：…"), only where the English one has one.
 */
export function pvpGearName(item: PvpGearItem, local?: string): string {
  if (!local) return item.name.replace(GEAR_PREFIX, '');
  if (!GEAR_PREFIX.test(item.name)) return local;
  // "armure de guerrier…" once "Ensemble :" is gone: capitalised, as a name
  const rest = local.replace(/^[^:：]+[:：]\s*/u, '');
  return rest.charAt(0).toLocaleUpperCase() + rest.slice(1);
}
