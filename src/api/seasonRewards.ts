/**
 * Season rewards (Soulseeker a0ffc79): what a PvP season awarded beyond its titles and
 * cutoffs — the Gladiator and Vicious mounts and the class sets — and what a Mythic+
 * season's achievements awarded (titles and mounts). The same in every region; the dates
 * and the title cutoffs come from the season lists (`GET /pvp/seasons`,
 * `GET /pve/mplus-seasons`).
 *
 * Types mirror Soulseeker's `src/pvp/season-rewards/pvp-season-rewards.types.ts`,
 * `src/pve/season-rewards/mplus-season-rewards.types.ts` and `src/seasons/season-rewards.ts`.
 * Names arrive in English.
 */
import { queryOptions } from '@tanstack/react-query';
import { api } from '.';

/** A mount, by Blizzard's mount id */
export interface RewardMount {
  mountId: number;
  name: string;
  /** The spell that teaches it: what Wowhead links mounts by */
  spellId: number | null;
  /** One faction's half of a pair; null when either can use it */
  faction: 'ALLIANCE' | 'HORDE' | null;
  /** The achievement that awards it; null for most mounts before Legion */
  achievementId: number | null;
  achievementName: string | null;
  creatureDisplayId: number | null;
  /** Blizzard's render of the mount */
  image: string | null;
}

/** A class's transmog set for a season (per armour type in BfA and early Shadowlands) */
export interface PvpRewardSet {
  /** The game's transmog set id (not Wowhead's: their ids differ) */
  transmogSetId: number;
  name: string;
  /** The season's Elite appearance */
  elite: boolean;
  /** Who can wear it: one class, or an armour type's classes */
  classes: { id: number; name: string }[];
  itemIds: number[];
}

export interface PvpRewardSeason {
  /** Blizzard's PvP season id, as `GET /pvp/seasons` has it */
  seasonId: number;
  /** "Midnight Season 2" */
  name: string;
  expansion: string;
  expansionSeason: number;
  /** "Venomous", "Astral": the season's name in its titles and gear */
  prefix: string;
}

export interface PvpSeasonRewards extends PvpRewardSeason {
  /** Null where the season had none */
  gladiatorMount: RewardMount | null;
  /** One per faction, Shadowlands on; empty before */
  viciousMounts: RewardMount[];
  /** One per class (or armour type), by class id */
  sets: PvpRewardSet[];
  /** The running season's rewards may still change */
  provisional: boolean;
}

export interface PvpSeasonRewardsResponse {
  season: PvpSeasonRewards;
  /** With `includeSeasons=true`: every season with rewards, newest first */
  seasons: PvpRewardSeason[] | null;
}

export type MplusRewardTier =
  | 'explorer'
  | 'conqueror'
  | 'master'
  | 'hero'
  | 'legend'
  | 'myth'
  /** The top 0.1% title */
  | 'title'
  /** The extra mount for the top end */
  | 'champion';

export interface MplusReward {
  achievementId: number;
  achievementName: string;
  tier: MplusRewardTier;
  /** Blizzard's wording: "Title: The Umbral", "Mount: Breath of Blight" */
  description: string;
  title: string | null;
  mount: RewardMount | null;
  /** An item reward that is not a mount */
  item: { id: number; name: string } | null;
}

export interface MplusRewardSeason {
  /** As `GET /pve/mplus-seasons` has it */
  slug: string;
  name: string;
  expansion: string;
  expansionSeason: number;
}

export interface MplusSeasonRewards extends MplusRewardSeason {
  /** In tier order: explorer to myth, then the title and champion rewards */
  rewards: MplusReward[];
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
