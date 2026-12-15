import { useCallback } from 'react';
import { usePreferences } from '@/preferences/PreferencesProvider';
import type { CharacterRef } from '@/preferences/storage';
import {
  MAX_FAVORITES,
  hasCharacter,
  toggleCharacter,
  toggleGuild,
  type FavoriteGuild,
} from './favorites';

/** A star's subject: a PvP or PvE character, or a guild (by its Raider.io id) */
export type FavoriteTarget =
  { kind: 'pvp' | 'pve'; character: CharacterRef } | { kind: 'guild'; guild: FavoriteGuild };

const LIST = { pvp: 'pvpFavorites', pve: 'pveFavorites', guild: 'guildFavorites' } as const;

/** The favorite lists, and whether a subject is starred, can be starred, and its toggle */
export function useFavorites() {
  const { preferences, setPreference } = usePreferences();
  const { pvpFavorites, pveFavorites, guildFavorites } = preferences;

  const isFavorite = useCallback(
    (target: FavoriteTarget) =>
      target.kind === 'guild'
        ? guildFavorites.some((g) => g.id === target.guild.id)
        : hasCharacter(target.kind === 'pvp' ? pvpFavorites : pveFavorites, target.character),
    [pvpFavorites, pveFavorites, guildFavorites],
  );

  /** The list a new star would go in is full */
  const isFull = useCallback(
    (kind: FavoriteTarget['kind']) => preferences[LIST[kind]].length >= MAX_FAVORITES,
    [preferences],
  );

  const toggle = useCallback(
    (target: FavoriteTarget) => {
      if (target.kind === 'guild')
        setPreference('guildFavorites', toggleGuild(guildFavorites, target.guild));
      else if (target.kind === 'pvp')
        setPreference('pvpFavorites', toggleCharacter(pvpFavorites, target.character));
      else setPreference('pveFavorites', toggleCharacter(pveFavorites, target.character));
    },
    [setPreference, pvpFavorites, pveFavorites, guildFavorites],
  );

  return { pvpFavorites, pveFavorites, guildFavorites, isFavorite, isFull, toggle };
}
