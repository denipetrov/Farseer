/**
 * Hero talent trees, and the mapping from API data to hero talent icons.
 *
 * The API describes a tree in two shapes:
 *   PvP boards, search, PvE page     heroTalents: "Trickster", heroTalentId: 51
 *   PvP character (Blizzard), stats  heroTalentTree / activeHeroTalentTree: { id: 51, name: "Trickster" }
 * Mythic+ characters always have heroTalents: null (and heroTalentId: null).
 *
 * The id is preferred (Blizzard's, which Raider.io shares; names are localised on
 * /pvp/character with a locale). Names are matched loosely ("San'layn" = "sanlayn").
 * Every tree name is unique across classes.
 *
 * The trees, and which spec takes which, are Soulseeker's only (`/classes-and-specs`,
 * Blizzard's, read before the first page renders; `gameData.ts`): a tree Blizzard adds or
 * moves needs no deploy (its icon does). Until they arrive no tree is known.
 *
 * Icons have one look: icons/hero-talents/<class-folder>/<tree-file>.webp, where
 * the file is the name in kebab case without apostrophes ("san-layn" → "sanlayn").
 */
import { iconUrl } from '@/lib/assets/assets';
import { resolveClass, type ClassSlug, type WowClass } from '@/lib/wow/classes';
import { classFolder } from '@/lib/wow/specs';

export interface HeroTree {
  id: number;
  /** English display name */
  name: string;
  classSlug: ClassSlug;
}

/** Letters only, lowercase: "San'layn" → "sanlayn" */
const fold = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '');

let trees: readonly HeroTree[] = [];
const byId = new Map<number, HeroTree>();
const byName = new Map<string, HeroTree>();
/** `<class>/<spec>` slugs → the spec's tree ids */
const bySpec = new Map<string, readonly number[]>();

/** Blizzard's placeholder trees ("Blue [DNT]": do not translate), never a player's */
const PLACEHOLDER = /\[DNT\]/i;

/**
 * Puts Soulseeker's trees in use: each spec's (`/classes-and-specs`), by class.
 *
 * Soulseeker passes Blizzard's spec records on as they are (2026-12-16), which list more
 * than a player can take: four placeholder druid trees (`Yellow [DNT]` …, left out) and the
 * shaman's three trees twice more under new ids (70–75). A class's trees of one name are
 * one tree, its lowest id (the one characters carry, 54–56); the others resolve to it.
 */
export function setHeroTreeTable(
  specs: readonly { classSlug: ClassSlug; slug: string; heroTalents: readonly HeroTreeRef[] }[],
): void {
  const canonical = new Map<string, HeroTree>();
  const aliases = new Map<number, string>();
  for (const sp of specs) {
    for (const h of sp.heroTalents) {
      if (PLACEHOLDER.test(h.name)) continue;
      const key = `${sp.classSlug}/${fold(h.name)}`;
      aliases.set(h.id, key);
      const had = canonical.get(key);
      if (!had || h.id < had.id)
        canonical.set(key, { id: h.id, name: h.name, classSlug: sp.classSlug });
    }
  }
  bySpec.clear();
  for (const sp of specs) {
    const ids = sp.heroTalents.flatMap((h) => {
      const key = aliases.get(h.id);
      return key ? [canonical.get(key)!.id] : [];
    });
    bySpec.set(`${sp.classSlug}/${sp.slug}`, [...new Set(ids)]);
  }
  trees = [...canonical.values()].sort((a, b) => a.id - b.id);
  byId.clear();
  byName.clear();
  for (const h of trees) byName.set(fold(h.name), h);
  for (const [id, key] of aliases) byId.set(id, canonical.get(key)!);
}

/** A tree as Soulseeker lists it under a spec */
export interface HeroTreeRef {
  id: number;
  name: string;
}

/** Every hero talent tree, by id */
export const allHeroTrees = (): readonly HeroTree[] => trees;

/**
 * The trees a spec can take (`mage`, `fire` → their ids), so a tree nobody picked still
 * shows at 0 (the hero talents page; the user, 2026-11-27). Empty when unknown.
 */
export const specHeroTrees = (classSlug: string, specSlug: string): readonly number[] =>
  bySpec.get(`${classSlug}/${specSlug}`) ?? [];

/** Every shape the API uses for a hero talent tree. */
export type HeroTreeInput =
  number | string | { id?: number | null; name?: string | null } | null | undefined;

/** The tree behind any API value, or null if unknown or absent. */
export function resolveHeroTree(input: HeroTreeInput): HeroTree | null {
  if (input == null) return null;
  if (typeof input === 'number') return byId.get(input) ?? null;
  if (typeof input === 'string') return byName.get(fold(input)) ?? null;
  return (
    (input.id != null ? byId.get(input.id) : undefined) ??
    (input.name ? byName.get(fold(input.name)) : undefined) ??
    null
  );
}

/** The class a tree belongs to. */
export const classOfHeroTree = (h: HeroTree): WowClass => resolveClass(h.classSlug)!;

/** Icon file name: "Elune's Chosen" → "elunes-chosen", "Fel-Scarred" → "fel-scarred" */
export const heroTreeFile = (h: HeroTree) =>
  h.name
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z]+/g, '-');

/** Icon URL for an API hero talent value, or undefined if unknown. */
export function heroTreeIconUrl(input: HeroTreeInput): string | undefined {
  const h = resolveHeroTree(input);
  return h
    ? iconUrl(`hero-talents/${classFolder(classOfHeroTree(h))}/${heroTreeFile(h)}`)
    : undefined;
}
