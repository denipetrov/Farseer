/**
 * The visitor's favorite Twitch streamers (the user, 2026-12-07): starred on the Twitch
 * widget, kept in the preferences (localStorage), and sent to Soulseeker as `featured`, which
 * puts the live ones first whatever their language or game. Logins as Twitch spells them
 * (what follows `twitch.tv/`), at most ten: Soulseeker's limit.
 */

/** Soulseeker's `MAX_FEATURED` */
export const MAX_TWITCH_FAVORITES = 10;

/** A Twitch login, as Soulseeker checks it */
const LOGIN = /^[a-z0-9_]{1,25}$/;

/** Stored favorites, cleaned: logins only, lowercased, once each, at most ten (the first kept) */
export function favoriteLogins(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const logins = v
    .filter((l): l is string => typeof l === 'string')
    .map((l) => l.trim().toLowerCase())
    .filter((l) => LOGIN.test(l));
  return [...new Set(logins)].slice(0, MAX_TWITCH_FAVORITES);
}

/** Starred or unstarred; a new one when ten are already starred changes nothing */
export function toggleFavorite(favorites: readonly string[], login: string): string[] {
  const l = login.toLowerCase();
  if (favorites.includes(l)) return favorites.filter((f) => f !== l);
  if (favorites.length >= MAX_TWITCH_FAVORITES || !LOGIN.test(l)) return [...favorites];
  return [...favorites, l];
}
