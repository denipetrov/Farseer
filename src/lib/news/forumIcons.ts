/**
 * Each forum's icon, in place of the reference's thumbnails (the user, 2026-12-06: our own
 * icons mapped to the forums: a class's forum its class, PvP's the PvP art, and so on). A
 * forum not listed takes its group's icon; one with neither, the News glyph.
 */
import { FORUM_CATEGORY_BY_ID } from '@/data/forum-categories';
import type { ClassSlug } from '@/lib/wow/classes';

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

const cls = (c: ClassSlug): ForumIcon => ({ kind: 'class', cls: c });
const art = (path: string): ForumIcon => ({ kind: 'art', path });
const logo = (path: string): ForumIcon => ({ kind: 'art', path, wide: true });
const glyph = (icon: string): ForumIcon => ({ kind: 'glyph', icon });

/*
 * The expansions in use today: Midnight (retail), MoP Classic, TBC Classic. A new expansion
 * or Classic progression re-points these (SKILLS.md, News).
 */
const MIDNIGHT = logo('expansions/midnight');
const FOREVER = logo('expansions/forever');
const CLASSIC = logo('expansions/vanilla');

/** By forum id (`src/data/forum-categories.ts`); groups cover their forums */
const ICONS: Record<number, ForumIcon> = {
  // Classes
  175: cls('deathknight'),
  176: cls('demonhunter'),
  177: cls('druid'),
  178: cls('hunter'),
  179: cls('mage'),
  180: cls('monk'),
  181: cls('paladin'),
  182: cls('priest'),
  183: cls('rogue'),
  184: cls('shaman'),
  185: cls('warlock'),
  186: cls('warrior'),
  275: cls('evoker'),
  // PVP: the group and War Mode the PvP art; Arenas 3v3, Battlegrounds rated battlegrounds
  20: art('game-modes/pvp'),
  21: art('pvp/brackets/3v3'),
  22: art('pvp/brackets/rbg'),
  // Gameplay
  40: art('game-modes/pve'),
  41: glyph('nav/gear'),
  42: glyph('nav/hall-of-fame'),
  // WoW: Forever, its beta included
  346: FOREVER,
  349: FOREVER,
  // The current game: General Discussion and its Oceanic one (the user, 2026-12-06), its PTRs
  // and bug report
  171: MIDNIGHT,
  173: MIDNIGHT,
  351: MIDNIGHT,
  353: MIDNIGHT,
  17: MIDNIGHT,
  // WoW Classic: the original logo; its expansions their own
  197: CLASSIC,
  254: logo('expansions/mop'),
  335: logo('expansions/tbc'),
  // In Development: the TBC Classic PTR
  350: logo('expansions/tbc'),
};

const NEWS = glyph('nav/news');

export function forumIcon(id: number): ForumIcon {
  const own = ICONS[id];
  if (own) return own;
  const parent = FORUM_CATEGORY_BY_ID.get(id)?.parentId;
  return (parent != null && ICONS[parent]) || NEWS;
}
