/**
 * The visitor's favorite characters and guilds (the user, 2026-12-15): starred next to their
 * names on the boards and on their pages, kept in the preferences (localStorage, so they sync
 * across tabs), and read back whole from Soulseeker (`POST /pvp/favorites`,
 * `POST /pve/favorites`) on the Favorites pages. Three lists, each at most fifty (Soulseeker's
 * limit), in the order starred: PvP characters, PvE characters, and guilds (PvE only).
 */
import type { CharacterRef } from '@/preferences/storage';

/** Soulseeker's `MAX_FAVORITES`, per list */
export const MAX_FAVORITES = 50;

/** A favorite guild: Raider.io's id (what Soulseeker takes), and its page's address */
export interface FavoriteGuild extends CharacterRef {
  id: number;
}

export type FavoriteKind = 'pvp' | 'pve' | 'guild';

const isText = (v: unknown, max = 64): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;

/**
 * A character as Soulseeker keys it: `region/realmSlug/name`, the name NFC-normalised and
 * lowercased (Soulseeker's `mplusCharacterKey`). Two spellings of one name are one favorite,
 * and the answers' `key` and `notFound` match it.
 */
export const characterKey = (c: CharacterRef): string =>
  `${c.region.toLowerCase()}/${c.realm.toLowerCase()}/${c.name.normalize('NFC').toLowerCase()}`;

/** Stored characters, cleaned: well-formed only, once each, at most fifty (the first kept) */
export function favoriteCharacters(v: unknown): CharacterRef[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const list: CharacterRef[] = [];
  for (const item of v as unknown[]) {
    const r = item as Partial<CharacterRef> | null;
    if (!r || !isText(r.region, 4) || !isText(r.realm) || !isText(r.name)) continue;
    const ref = { region: r.region, realm: r.realm, name: r.name };
    const key = characterKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(ref);
    if (list.length === MAX_FAVORITES) break;
  }
  return list;
}

/** Stored guilds, cleaned: a positive id and a page address, once each, at most fifty */
export function favoriteGuilds(v: unknown): FavoriteGuild[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<number>();
  const list: FavoriteGuild[] = [];
  for (const item of v as unknown[]) {
    const g = item as Partial<FavoriteGuild> | null;
    if (!g || !Number.isInteger(g.id) || g.id! <= 0 || seen.has(g.id!)) continue;
    if (!isText(g.region, 4) || !isText(g.realm) || !isText(g.name)) continue;
    seen.add(g.id!);
    list.push({ id: g.id!, region: g.region, realm: g.realm, name: g.name });
    if (list.length === MAX_FAVORITES) break;
  }
  return list;
}

export const hasCharacter = (list: readonly CharacterRef[], c: CharacterRef) => {
  const key = characterKey(c);
  return list.some((f) => characterKey(f) === key);
};

/** Starred or unstarred; a new one when fifty are starred already changes nothing */
export function toggleCharacter(list: readonly CharacterRef[], c: CharacterRef): CharacterRef[] {
  const key = characterKey(c);
  if (list.some((f) => characterKey(f) === key)) return list.filter((f) => characterKey(f) !== key);
  if (list.length >= MAX_FAVORITES) return [...list];
  return [...list, { region: c.region, realm: c.realm, name: c.name }];
}

/** The same for guilds, by id */
export function toggleGuild(list: readonly FavoriteGuild[], g: FavoriteGuild): FavoriteGuild[] {
  if (list.some((f) => f.id === g.id)) return list.filter((f) => f.id !== g.id);
  if (list.length >= MAX_FAVORITES) return [...list];
  return [...list, { id: g.id, region: g.region, realm: g.realm, name: g.name }];
}
