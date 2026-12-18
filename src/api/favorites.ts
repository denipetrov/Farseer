/**
 * The Favorites pages' reads (Soulseeker 6a07676): the visitor's starred characters and
 * guilds, answered whole from Rankwarden in one call each. A body, not a query: fifty names
 * do not fit a URL comfortably. Never cached by Soulseeker, so kept a minute here.
 */
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import type { CharacterRef } from '@/preferences/storage';
import type { FavoriteGuild } from '@/lib/favorites/favorites';
import type { RaidDifficulty } from '@/lib/pve/raids/raids';
import type { MplusAlt, RaidEncounter } from './pve';
import type { PvpAlt } from './pvp';
import { api } from '.';

/** A favorite character as Rankwarden stores it this season: as an alt, and a little more */
export interface PvpFavorite extends Omit<PvpAlt, 'current'> {
  /** As asked: `region/realmSlug/name`, lowercased (`characterKey`) */
  key: string;
  seasonId: number;
  accountId: string | null;
  guild: { id: number; name: string } | null;
  title: string | null;
  averageItemLevel: number | null;
  equippedItemLevel: number | null;
  updatedAt: string | null;
}

export interface PvpFavoritesResponse {
  /** Found, in the order asked */
  characters: PvpFavorite[];
  /** Keys on no ladder of the region's current season, hidden, or no character at all */
  notFound: string[];
}

/** A favorite character on its region's current Mythic+ board */
export interface MplusFavorite extends Omit<MplusAlt, 'current'> {
  key: string;
  accountId: string | null;
  rioCharacterId: number | null;
  updatedAt: string | null;
}

/** A favorite guild's place on the current raid's boards at one difficulty */
export interface GuildRaidStanding {
  difficulty: RaidDifficulty;
  /** Of `raid.encounters` */
  bossesDefeated: number;
  /** On the world board's top hundred, else null */
  worldRank: number | null;
  /** In its own region, else null */
  regionRank: number | null;
  encountersPulled: {
    encounterId: number | null;
    slug: string;
    numPulls: number | null;
    pullStartedAt: string | null;
    bestPercent: number | null;
    isDefeated: boolean;
  }[];
  encountersDefeated: {
    encounterId: number | null;
    slug: string;
    firstDefeated: string | null;
    lastDefeated: string | null;
  }[];
}

export interface GuildFavorite {
  id: number;
  name: string;
  region: string;
  realmSlug: string;
  realmName: string;
  /** Lowercase: `alliance` or `horde` */
  faction: string | null;
  logo: string | null;
  /** The current raid, hardest first, only where the guild is on a board (top hundred) */
  progress: GuildRaidStanding[];
}

export interface PveFavoritesResponse {
  /** The raid `progress` is on: the current one; null when the catalogue has none */
  raid: { slug: string; name: string; icon: string | null; encounters: RaidEncounter[] } | null;
  characters: MplusFavorite[];
  guilds: GuildFavorite[];
  notFound: { characters: string[]; guilds: number[] };
}

const body = (list: readonly CharacterRef[]) =>
  list.map((c) => ({ region: c.region, realmSlug: c.realm, characterName: c.name }));

export const pvpFavoritesQuery = (characters: readonly CharacterRef[]) =>
  queryOptions({
    queryKey: ['favorites', 'pvp', characters],
    // The visitor's own stars (their browser's storage): the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: ({ signal }) =>
      api.post<PvpFavoritesResponse>('/pvp/favorites', { characters: body(characters) }, signal),
    staleTime: 60_000,
    // A star taken off keeps the others on screen while the list is read again
    placeholderData: keepPreviousData,
  });

export const pveFavoritesQuery = (
  characters: readonly CharacterRef[],
  guilds: readonly FavoriteGuild[],
) =>
  queryOptions({
    queryKey: ['favorites', 'pve', characters, guilds.map((g) => g.id)],
    // The visitor's own stars (their browser's storage): the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: ({ signal }) =>
      api.post<PveFavoritesResponse>(
        '/pve/favorites',
        { characters: body(characters), guilds: guilds.map((g) => g.id) },
        signal,
      ),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
