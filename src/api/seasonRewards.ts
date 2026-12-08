/**
 * Season rewards (Soulseeker b9d73a1, 77cdf81): what a PvP or Mythic+ season's achievements
 * awarded, as Blizzard describes them: a title, a mount (with its render), or another item;
 * for PvP also the Vicious mounts and the Gladiator and Elite gear. The same in
 * every region; the dates and the title cutoffs come from the season lists
 * (`GET /pvp/seasons`, `GET /pve/mplus-seasons`).
 *
 * Types mirror Soulseeker's `src/seasons/season-rewards.ts`,
 * `src/pvp/season-rewards/pvp-season-rewards.types.ts` and
 * `src/pve/season-rewards/mplus-season-rewards.types.ts`. Names arrive in English.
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

export interface PvpRewardSeason {
  /** Blizzard's PvP season id, as `GET /pvp/seasons` has it */
  seasonId: number;
  /** "Midnight Season 2"; null where nothing names it (the seasons before 16, for now) */
  label: string | null;
  /** "Midnight"; null with the label */
  expansion: string | null;
}

/** A Vicious mount: one per faction, won in rated games at Combatant or above */
export interface PvpViciousMount extends SeasonMount {
  faction: 'ALLIANCE' | 'HORDE' | null;
}

/** A class that can use a piece of gear, as Blizzard names it (English) */
export interface PvpGearClass {
  id: number;
  name: string;
}

/**
 * A Gladiator or Elite set or arsenal, as Blizzard sells it: one item that teaches every
 * appearance ("Ensemble: Venomous Gladiator's Warrior Armor", "Arsenal: … Weapons")
 */
export interface PvpGearItem {
  /** Blizzard's item id of the ensemble or arsenal */
  itemId: number;
  name: string;
  /** One class since Dragonflight, an armour type's classes before; empty for arsenals */
  classes: PvpGearClass[];
  /** Every season it was earned in, oldest first: some span two */
  seasonIds: number[];
  /** Blizzard's line under the name: "Legion Season 3 & 4 Elite"; null if none */
  description: string | null;
  /** Blizzard's Use text; null if none */
  useText: string | null;
}

/** A season's gear by kind, each in class order (arsenals by item id); empty where none */
export interface PvpSeasonGear {
  gladiatorSets: PvpGearItem[];
  eliteSets: PvpGearItem[];
  gladiatorWeapons: PvpGearItem[];
  eliteWeapons: PvpGearItem[];
}

export interface PvpSeasonRewards extends PvpRewardSeason {
  /** By achievement id; empty until Rankwarden has read them */
  achievements: SeasonAchievement[];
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

export interface MplusRewardSeason {
  /** As `GET /pve/mplus-seasons` has it */
  slug: string;
  /** Raider.io's name: "MN Season 2" */
  name: string;
  /** Blizzard's label, from the PvP season that opened with it: "Midnight Season 2" */
  label: string | null;
  expansion: string | null;
}

export interface MplusSeasonRewards extends MplusRewardSeason {
  /** By achievement id: the Keystone tiers and the top titles */
  achievements: SeasonAchievement[];
  /** The PvP season that opened with it */
  pvpSeasonId: number | null;
  /** Until the finished season has been read a last time */
  provisional: boolean;
}

export interface MplusSeasonRewardsResponse {
  season: MplusSeasonRewards;
  seasons: MplusRewardSeason[] | null;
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
