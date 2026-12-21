/**
 * Each forum's icon, in place of the reference's thumbnails (the user, 2026-12-06: our own
 * icons mapped to the forums: a class's forum its class, PvP's the PvP art, and so on).
 *
 * Read from the forum's name wherever it says enough, so a forum Blizzard opens (a PTR, a new
 * class) needs no deploy (audit H3, 2026-12-19): ids only where the name cannot tell. A forum
 * that matches nothing takes its group's icon, else the News glyph.
 */
import { resolveClass, type ClassSlug } from '@/lib/wow/classes';
import { EXPANSION_ART } from '@/lib/wow/expansionArt';
import { forumCategoryById } from './forumCategories';

export type ForumIcon =
  /** A class, in the visitor's icon style */
  | { kind: 'class'; cls: ClassSlug }
  /**
   * One of our image files, by its path under `icons/` (`game-modes/pvp`). `wide`: an
   * expansion's logo, a wordmark across the middle of its square file, cropped to it as the
   * menu does
   */
  | { kind: 'art'; path: string; wide?: boolean }
  /** A single-colour SVG under `icons/` (`nav/news`) */
  | { kind: 'glyph'; icon: string };

const art = (path: string): ForumIcon => ({ kind: 'art', path });
const logo = (path: string): ForumIcon => ({ kind: 'art', path, wide: true });
const glyph = (icon: string): ForumIcon => ({ kind: 'glyph', icon });

/** The group of the PTR and beta forums: the live game's, unless their name says another */
const IN_DEVELOPMENT = 23;
/** The live game's own forums: General Discussion, its Oceanic one, and the bug report */
const CURRENT = new Set([171, 173, 17]);

const BY_ID: Readonly<Record<number, ForumIcon>> = {
  // PVP: the group and War Mode the PvP art; Arenas 3v3, Battlegrounds rated battlegrounds
  20: art('game-modes/pvp'),
  21: art('pvp/brackets/3v3'),
  22: art('pvp/brackets/rbg'),
  // Gameplay: Dungeons, Raids and Scenarios; Transmogrification; Achievements
  40: art('game-modes/pve'),
  41: glyph('nav/gear'),
  42: glyph('nav/hall-of-fame'),
};

/** Games and expansions a forum's name can give, the first match first */
const BY_NAME: readonly [RegExp, ForumIcon][] = [
  [/\bForever\b/i, logo('expansions/forever')],
  [/\bBurning Crusade\b/i, logo('expansions/tbc')],
  [/\bLich King\b/i, logo('expansions/wotlk')],
  [/\bCataclysm\b/i, logo('expansions/cataclysm')],
  [/\bMists of Pandaria\b/i, logo('expansions/mop')],
  [/\bWarlords of Draenor\b/i, logo('expansions/wod')],
  [/\bLast Titan\b/i, logo('expansions/tlt')],
  // WoW Classic itself: the original logo
  [/\bClassic\b/i, logo('expansions/vanilla')],
];

const NEWS = glyph('nav/news');

/** A forum's icon; `currentExpansion` is the live game's expansion id (`/expansions`) */
export function forumIcon(id: number, currentExpansion?: number): ForumIcon {
  const forum = forumCategoryById(id);
  if (!forum) return NEWS;
  const own = ownIcon(id, forum.name);
  if (own) return own;
  if (CURRENT.has(id) || forum.parentId === IN_DEVELOPMENT) {
    const current = currentExpansion != null && EXPANSION_ART[currentExpansion];
    return current ? logo(current) : NEWS;
  }
  const parent = forum.parentId != null ? forumCategoryById(forum.parentId) : undefined;
  return (parent && ownIcon(parent.id, parent.name)) ?? NEWS;
}

function ownIcon(id: number, name: string): ForumIcon | undefined {
  if (BY_ID[id]) return BY_ID[id];
  const cls = resolveClass(name);
  if (cls) return { kind: 'class', cls: cls.slug };
  return BY_NAME.find(([pattern]) => pattern.test(name))?.[1];
}
