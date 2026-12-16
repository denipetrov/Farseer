/**
 * Playable classes, and the mapping from API class data to class icons and colours.
 *
 * The API describes class in several shapes, depending on the source:
 *   PvP leaderboards, stats   class: "deathknight", classId: 6    (Soulseeker slug)
 *   Mythic+ boards            classId: 6, className: "Death Knight"
 *   PvP character, Blizzard   class: { id: 6, name: "Death Knight" }
 *   PvE character, search     class / className: "Death Knight"
 *   Not enriched yet          class: null
 *
 * The id is preferred when there is one; names and slugs are matched loosely
 * ("Death Knight", "deathknight" and "death-knight" are the same).
 * The list is Soulseeker's (`/classes-and-specs`, Blizzard's, read at start; `gameData.ts`)
 * over a built-in seed.
 */
import { styledAssetUrl, type AssetStyle } from '@/lib/assets/assets';

/** Soulseeker's slug: the English name, letters only (`deathknight`); also the icon file name */
export type ClassSlug = string;

export interface WowClass {
  /** Soulseeker's slug; also the icon file name */
  slug: ClassSlug;
  /** English display name, as the API sends it */
  name: string;
  /** Blizzard class id */
  id: number;
  /** Blizzard's icon, for a class with no art of its own (`/classes-and-specs`) */
  iconUrl?: string | null;
  /** Its colour, for a class palette.ts lacks (`/classes-and-specs`; `classColors.ts`) */
  color?: string | null;
}

/**
 * The classes known before Soulseeker's list arrives (`/classes-and-specs`), and its floor:
 * a class Blizzard adds is laid over them at start (`setClassTable`), so it needs no deploy
 * (its icons and colour do).
 */
const SEED: readonly WowClass[] = [
  { slug: 'warrior', name: 'Warrior', id: 1 },
  { slug: 'paladin', name: 'Paladin', id: 2 },
  { slug: 'hunter', name: 'Hunter', id: 3 },
  { slug: 'rogue', name: 'Rogue', id: 4 },
  { slug: 'priest', name: 'Priest', id: 5 },
  { slug: 'deathknight', name: 'Death Knight', id: 6 },
  { slug: 'shaman', name: 'Shaman', id: 7 },
  { slug: 'mage', name: 'Mage', id: 8 },
  { slug: 'warlock', name: 'Warlock', id: 9 },
  { slug: 'monk', name: 'Monk', id: 10 },
  { slug: 'druid', name: 'Druid', id: 11 },
  { slug: 'demonhunter', name: 'Demon Hunter', id: 12 },
  { slug: 'evoker', name: 'Evoker', id: 13 },
];

/** Letters only, lowercase: "Death Knight" → "deathknight" */
const fold = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

let classes: readonly WowClass[] = [];
const byId = new Map<number, WowClass>();
const byName = new Map<string, WowClass>();

/**
 * Puts a class list in use, laid over the seed by id (Soulseeker's, at start; the tests'
 * fixture). Read through functions, never a copied constant, so callers see the live list.
 */
export function setClassTable(list: readonly WowClass[]): void {
  const merged = new Map(SEED.map((c) => [c.id, c]));
  for (const c of list) {
    merged.set(c.id, {
      slug: c.slug,
      name: c.name,
      id: c.id,
      iconUrl: c.iconUrl ?? null,
      color: c.color ?? null,
    });
  }
  classes = [...merged.values()].sort((a, b) => a.id - b.id);
  byId.clear();
  byName.clear();
  for (const c of classes) {
    byId.set(c.id, c);
    byName.set(fold(c.name), c);
    byName.set(c.slug, c);
  }
}
setClassTable([]);

/** Every class, by Blizzard id */
export const allClasses = (): readonly WowClass[] => classes;

/** Every shape the API uses for a class. */
export type ClassInput =
  number | string | { id?: number | null; name?: string | null } | null | undefined;

/** The class behind any API class value, or null if unknown. */
export function resolveClass(input: ClassInput): WowClass | null {
  if (input == null) return null;
  if (typeof input === 'number') return byId.get(input) ?? null;
  if (typeof input === 'string') {
    const asId = Number(input);
    if (input.trim() !== '' && Number.isInteger(asId)) return byId.get(asId) ?? null;
    return byName.get(fold(input)) ?? null;
  }
  return (
    (input.id != null ? byId.get(input.id) : undefined) ??
    (input.name ? byName.get(fold(input.name)) : undefined) ??
    null
  );
}

/**
 * How much of a class icon file its art fills, per style. Modern files are an 88 px canvas
 * with the round icon 63 px wide in the middle (every class, measured 2026-11-24); classic
 * files are filled edge to edge. `<ClassIcon>` scales by this so both match other icons.
 */
export const CLASS_ICON_ART_FILL: Readonly<Record<AssetStyle, number>> = {
  modern: 63 / 88,
  classic: 1,
};

/**
 * Icon URL for an API class value, in the chosen style (falling back to the other style when
 * that one has no file, then to Blizzard's icon for a class with no art yet). Undefined when
 * the class is unknown.
 */
export function classIconUrl(input: ClassInput, { style }: { style: AssetStyle }) {
  const c = resolveClass(input);
  return c ? (styledAssetUrl('classes', style, c.slug) ?? c.iconUrl ?? undefined) : undefined;
}

/**
 * The class colour as a CSS var reference (`var(--color-class-death-knight)`),
 * so it can be overridden like any token. Undefined when the class is unknown.
 */
export function classColorVar(input: ClassInput): string | undefined {
  const key = classColorKey(input);
  return key ? `var(--color-class-${key})` : undefined;
}

/**
 * The class colour's name (`death-knight`), for `data-class-color` (gameColors.css colours
 * the element). Undefined when the class is unknown.
 */
export function classColorKey(input: ClassInput): string | undefined {
  const c = resolveClass(input);
  // The English name in kebab case, as gameColors.css names them; a class added since gets
  // its rule from Soulseeker's colour (classColors.ts)
  return c ? c.name.toLowerCase().replace(/[^a-z]+/g, '-') : undefined;
}
