/**
 * Season rewards (Soulseeker b9d73a1, 77cdf81, e76880b, 385db38, e717405): what a PvP or Mythic+ season's achievements
 * awarded, as Blizzard describes them: a title, a mount (with its render), or another item;
 * for PvP also the Vicious mounts and the Gladiator and Elite gear. The same in
 * every region; the dates and the title cutoffs come from the season lists
 * (`GET /pvp/seasons`, `GET /pve/mplus-seasons`).
 *
 * Types mirror Soulseeker's `src/seasons/season-rewards.ts`,
 * `src/pvp/season-rewards/pvp-season-rewards.types.ts` and
 * `src/pve/season-rewards/mplus-season-rewards.types.ts`. Names arrive in English. A raid's
 * rewards ride on the Mythic+ call (`raid`, `includeRaids`; `raid-rewards.types.ts`).
 */
import { queryOptions } from '@tanstack/react-query';
import { api } from '.';

/** A mount an achievement awards */
export interface SeasonMount {
  /** Blizzard's mount id */
  id: number;
  name: string;
  /** The mount's model; null if Blizzard lists none */
  creatureDisplayId: number | null;
  /** Blizzard's render of the model; null if it has none */
  image: string | null;
}

/** One achievement a season awards something for */
export interface SeasonAchievement {
  /** Null only for a legacy title no achievement belongs to (TBC Season 1's Gladiator) */
  achievementId: number | null;
  /** "Gladiator: Midnight Season 2" */
  name: string;
  /** Blizzard's wording: "Seasonal Character Title: Gladiator"; null where it has none */
  reward: string | null;
  /** The title it gives, where the reward names one */
  title: string | null;
  mount: SeasonMount | null;
  /** The reward item, a mount's own item included */
  item: { id: number; name: string } | null;
}

/** The rank a PvP season's achievement stands for (Soulseeker 5fbe8d5) */
interface PvpRewardRank {
  /** As `ExperienceKey`: `combatant` … `elite`, `gladiator`, `rank-one-arena` */
  key: string;
  /** "Rival I" and "Rival II", 2 the higher; null where a rank has none */
  division: 1 | 2 | null;
}

/** A PvP season's achievement */
export interface PvpSeasonAchievement extends SeasonAchievement {
  /** Null for one that is no rank (a legacy mount's) */
  rank: PvpRewardRank | null;
}

interface PvpRewardSeason {
  /** Blizzard's PvP season id, as `GET /pvp/seasons` has it */
  seasonId: number;
  /** The season's word on its gear and titles: "Wrathful", "Venomous"; null for the first (plain "Gladiator") */
  label: string | null;
  /**
   * The expansion, in Blizzard's numbering (1 The Burning Crusade … 11 Midnight; the raid
   * catalogue's too); null until Rankwarden has set it
   */
  expansionId: number | null;
}

/** A Vicious mount: one per faction, won in rated games at Combatant or above */
export interface PvpViciousMount extends SeasonMount {
  faction: 'ALLIANCE' | 'HORDE' | null;
  /**
   * The item that teaches it (Soulseeker 385db38), for its Wowhead tooltip and link, as a
   * Gladiator mount's `item.id`; null where Rankwarden can't tell a same-named pair's items
   * apart (every pair since Dragonflight it placed itself, season 42's included)
   */
  itemId: number | null;
  /** When `itemId` is null: both items of the pair, ascending (one is the other side's); else [] */
  itemCandidateIds: number[];
}

/** A class that can use a piece of gear, as Blizzard names it (English) */
interface PvpGearClass {
  id: number;
  name: string;
}

/**
 * A Gladiator or Elite set or arsenal, as Blizzard sells it: one item that teaches every
 * appearance ("Ensemble: Venomous Gladiator's Warrior Armor", "Arsenal: … Weapons")
 */
export interface PvpGearItem {
  /** Blizzard's item id of the ensemble, arsenal or tabard */
  itemId: number;
  name: string;
  /** One class since Dragonflight, an armour type's classes before; empty for arsenals and tabards */
  classes: PvpGearClass[];
  /** Every season it was earned in, oldest first: some span two */
  seasonIds: number[];
  /** Blizzard's line under the name: "Legion Season 3 & 4 Elite"; null if none */
  description: string | null;
  /** Blizzard's Use text; null if none */
  useText: string | null;
  /** The side it is for: some seasons' tabards come one per faction; null when either can use it */
  faction: 'ALLIANCE' | 'HORDE' | null;
}

/**
 * A season's gear by kind, each in class order (arsenals and tabards by item id); empty where
 * none. One look per class: a Gladiator set or arsenal an Elite one replaces is left out, so a
 * season with Elite gear for every class has no Gladiator sets or arsenal.
 */
export interface PvpSeasonGear {
  gladiatorSets: PvpGearItem[];
  eliteSets: PvpGearItem[];
  gladiatorWeapons: PvpGearItem[];
  eliteWeapons: PvpGearItem[];
  /** From season 6, with gaps (none for 9–12, 19, 20); one per faction in some seasons, Alliance first */
  gladiatorTabards: PvpGearItem[];
}

interface PvpSeasonRewards extends PvpRewardSeason {
  /** By achievement id; empty until Rankwarden has read them */
  achievements: PvpSeasonAchievement[];
  /** Alliance first, then Horde; empty before season 26 */
  viciousMounts: PvpViciousMount[];
  gear: PvpSeasonGear;
  /** Not archived yet (the running season): its rewards are still re-read */
  provisional: boolean;
}

export interface PvpSeasonRewardsResponse {
  season: PvpSeasonRewards;
  /** With `includeSeasons=true`: every season with rewards, newest first */
  seasons: PvpRewardSeason[] | null;
}

interface MplusRewardSeason {
  /** As `GET /pve/mplus-seasons` has it */
  slug: string;
  /** Raider.io's name: "MN Season 2" */
  name: string;
  /** Blizzard's label, from the PvP season that opened with it: "Midnight Season 2" */
  label: string | null;
  /** The expansion, in Blizzard's numbering (11 Midnight) */
  expansionId: number | null;
}

interface MplusSeasonRewards extends MplusRewardSeason {
  /** By achievement id: the Keystone tiers and the top titles */
  achievements: SeasonAchievement[];
  /** The PvP season that opened with it */
  pvpSeasonId: number | null;
  /** Until the finished season has been read a last time */
  provisional: boolean;
}

/** A raid with rewards, for the raid picker; as `GET /pve/raids` has it */
export interface RewardRaid {
  slug: string;
  /** Raider.io's name: "The Venomous Abyss" */
  name: string;
  shortName: string | null;
  /** In Blizzard's numbering (11 Midnight) */
  expansionId: number;
  icon: string | null;
}

/** Ahead of the Curve (Heroic) or Cutting Edge (Mythic): the end boss killed while current */
type RaidFeatKind = 'ahead-of-the-curve' | 'cutting-edge';

/** An Ahead of the Curve or Cutting Edge achievement: a feat, no other reward */
export interface RaidFeat {
  achievementId: number;
  /** "Cutting Edge: Ula'tek" */
  name: string;
  kind: RaidFeatKind;
  /** The boss, as Blizzard names it */
  encounterName: string;
}

/** A mount a boss of the raid drops */
export interface RaidMountDrop {
  /** As `GET /pve/raids` lists the raid's bosses; null where Rankwarden matched none */
  encounterId: number | null;
  encounterSlug: string | null;
  /** As Blizzard's Adventure Guide names the boss */
  encounterName: string;
  /** The item teaching the mount: its tooltip and Wowhead link */
  item: { id: number; name: string };
  /** Null where Blizzard's mount index has none by that name */
  mount: SeasonMount | null;
}

/** What a raid awards */
interface RaidRewards extends RewardRaid {
  /** Its achievements that award something: the end boss's Mythic title, pets, toys… */
  achievements: SeasonAchievement[];
  feats: RaidFeat[];
  /** In the raid's boss order; a drop no boss matched last */
  mounts: RaidMountDrop[];
  /** While the raid runs: re-read each day */
  provisional: boolean;
}

export interface MplusSeasonRewardsResponse {
  season: MplusSeasonRewards;
  seasons: MplusRewardSeason[] | null;
  /** With `raid`: that raid's rewards */
  raid: RaidRewards | null;
  /** With `includeRaids=true`: every raid with rewards, newest first */
  raids: RewardRaid[] | null;
}

/** Soulseeker keeps both an hour */
const REWARDS_STALE = 30 * 60_000;

/**
 * One PvP season's rewards (`season`: an id, or none for the newest), with every season for
 * the dropdown: the list is a few KB and cached with the answer.
 */
export const pvpSeasonRewardsQuery = (season: number | undefined) =>
  queryOptions({
    queryKey: ['pvp', 'season-rewards', season ?? 'current'],
    queryFn: ({ signal }) =>
      api.get<PvpSeasonRewardsResponse>(
        '/pvp/season-rewards',
        { season, includeSeasons: true },
        signal,
      ),
    staleTime: REWARDS_STALE,
    gcTime: 24 * 60 * 60_000,
  });

/** One Mythic+ season's rewards (`season`: a slug, or none for the newest), with every season */
export const mplusSeasonRewardsQuery = (season: string | undefined) =>
  queryOptions({
    queryKey: ['pve', 'season-rewards', season ?? 'current'],
    queryFn: ({ signal }) =>
      api.get<MplusSeasonRewardsResponse>(
        '/pve/season-rewards',
        { season, includeSeasons: true },
        signal,
      ),
    staleTime: REWARDS_STALE,
    gcTime: 24 * 60 * 60_000,
  });

/**
 * One raid's rewards (`raid`: a slug, or none for the one in progress), with every raid for
 * the picker. They ride on the Mythic+ call, its newest season along (a few KB); apart from
 * the season's query, so picking a raid leaves the Mythic+ part as it is.
 */
export const raidRewardsQuery = (raid: string | undefined) =>
  queryOptions({
    queryKey: ['pve', 'raid-rewards', raid ?? 'current'],
    queryFn: ({ signal }) =>
      api.get<MplusSeasonRewardsResponse>(
        '/pve/season-rewards',
        { raid: raid ?? 'current', includeRaids: true },
        signal,
      ),
    staleTime: REWARDS_STALE,
    gcTime: 24 * 60 * 60_000,
  });
