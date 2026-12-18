/**
 * Playable races, and the mapping from API race/gender data to race icons.
 *
 * The API describes race in several shapes, depending on the source:
 *   PvP leaderboard         race: "Night Elf", raceId: 4,      gender: "female"
 *   PvP character, Blizzard race: { id: 4, name: "Night Elf" }, gender: "FEMALE" | { type: "FEMALE" }
 *   Mythic+ boards          raceId: 4, raceName: "Night Elf",  no gender
 *   PvE character, search   race / raceName: "Night Elf", raceId: 4, gender: "male" | absent
 *
 * The race id is preferred: it is Blizzard's and does not depend on the locale.
 * Names are English (Soulseeker answers en_US) and are matched loosely ("Mag'har Orc",
 * "magharorc" and "maghar-orc" are the same).
 *
 * Every Soulseeker answer that names a race also carries Blizzard's id (`raceId`).
 *
 * The ids and factions are Soulseeker's (`/races`, Blizzard's, read before the first page
 * renders; `gameData.ts`), laid over the built-in list below, which also names each race's
 * art: a race Blizzard adds, or a new id for one (a faction's own), needs no deploy (its
 * portraits and crest do). Faction-specific variants share one race: Pandaren 24/25/26,
 * Dracthyr 52/70, Earthen 84/85, Haranir 86/91. Never read the faction from
 * these ids: Raider.io's Mythic+ data sends 24 for both sides, and 52, 84 and 86
 * for both too (checked 2026-11-19). The API sends the faction itself.
 */
import { ASSET_STYLES, iconUrl, styledAssetUrl, type AssetStyle } from '@/lib/assets/assets';
import { resolveFaction, type FactionInput } from '@/lib/wow/factions';
import type { Faction } from '@/styles/palette';

export type Gender = 'male' | 'female';

/** The art's name for a race (`nightelf`); a race added since: its name, letters only */
export type RaceSlug = string;

export interface Race {
  slug: RaceSlug;
  /** English display name, as the API sends it */
  name: string;
  /** Blizzard race ids */
  ids: readonly number[];
  /** Icon file base name per style, when it differs from `slug` */
  iconName?: Partial<Record<AssetStyle, string>>;
  /**
   * The only faction that can play this race. Undefined for races both factions
   * play (Pandaren, Dracthyr, Earthen, Haranir).
   */
  faction?: Faction;
  /** Crest file base name, when it differs from `slug` ("forsaken" for Undead) */
  crestName?: string;
}

/** The races known before Soulseeker's list arrives, with their art's names */
const SEED: readonly Race[] = [
  { slug: 'human', name: 'Human', ids: [1], faction: 'alliance' },
  { slug: 'orc', name: 'Orc', ids: [2], faction: 'horde' },
  { slug: 'dwarf', name: 'Dwarf', ids: [3], faction: 'alliance' },
  { slug: 'nightelf', name: 'Night Elf', ids: [4], faction: 'alliance' },
  { slug: 'undead', name: 'Undead', ids: [5], faction: 'horde', crestName: 'forsaken' },
  { slug: 'tauren', name: 'Tauren', ids: [6], faction: 'horde' },
  { slug: 'gnome', name: 'Gnome', ids: [7], faction: 'alliance' },
  { slug: 'troll', name: 'Troll', ids: [8], faction: 'horde' },
  { slug: 'goblin', name: 'Goblin', ids: [9], faction: 'horde' },
  { slug: 'bloodelf', name: 'Blood Elf', ids: [10], faction: 'horde' },
  { slug: 'draenei', name: 'Draenei', ids: [11], faction: 'alliance' },
  { slug: 'worgen', name: 'Worgen', ids: [22], faction: 'alliance' },
  { slug: 'pandaren', name: 'Pandaren', ids: [24, 25, 26], iconName: { modern: 'panda' } },
  { slug: 'nightborne', name: 'Nightborne', ids: [27], faction: 'horde' },
  { slug: 'highmountain', name: 'Highmountain Tauren', ids: [28], faction: 'horde' },
  { slug: 'voidelf', name: 'Void Elf', ids: [29], faction: 'alliance' },
  { slug: 'lightforged', name: 'Lightforged Draenei', ids: [30], faction: 'alliance' },
  {
    slug: 'zandalaritroll',
    name: 'Zandalari Troll',
    ids: [31],
    faction: 'horde',
    crestName: 'zandalari',
  },
  { slug: 'kultiranhuman', name: 'Kul Tiran', ids: [32], faction: 'alliance' },
  {
    slug: 'darkirondwarf',
    name: 'Dark Iron Dwarf',
    ids: [34],
    faction: 'alliance',
    crestName: 'darkiron',
  },
  { slug: 'vulpera', name: 'Vulpera', ids: [35], faction: 'horde' },
  { slug: 'maghar', name: "Mag'har Orc", ids: [36], faction: 'horde' },
  { slug: 'mechagnome', name: 'Mechagnome', ids: [37], faction: 'alliance' },
  { slug: 'dracthyr', name: 'Dracthyr', ids: [52, 70] },
  { slug: 'earthen', name: 'Earthen', ids: [84, 85] },
  { slug: 'haranir', name: 'Haranir', ids: [86, 91] },
];

/** Letters only, lowercase: "Mag'har Orc" → "magharorc" */
const fold = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

let races: readonly Race[] = SEED;
const byId = new Map<number, Race>();
const byName = new Map<string, Race>();

/** A race as Soulseeker lists it: one entry per id */
export interface RaceRecord {
  id: number;
  /** English */
  name: string;
  faction: 'alliance' | 'horde' | 'neutral';
}

/**
 * Puts Soulseeker's races in use over the built-in list. Each id joins the race of the same
 * id or English name (its art), else starts a race of its own (no art yet). A race's
 * faction is the one its ids share, none when both factions play it.
 */
export function setRaceTable(list: readonly RaceRecord[]): void {
  const fromSeed = (r: Race): Race => ({ ...r, ids: [...r.ids] });
  const merged = SEED.map(fromSeed);
  const find = (rec: RaceRecord) =>
    merged.find((r) => r.ids.includes(rec.id)) ??
    merged.find((r) => fold(r.name) === fold(rec.name) || r.slug === fold(rec.name));
  const sides = new Map<Race, Set<string>>();
  for (const rec of list) {
    let race = find(rec);
    if (!race) {
      race = { slug: fold(rec.name), name: rec.name, ids: [] };
      merged.push(race);
    }
    if (!race.ids.includes(rec.id)) (race.ids as number[]).push(rec.id);
    if (rec.faction !== 'neutral') sides.set(race, (sides.get(race) ?? new Set()).add(rec.faction));
  }
  for (const [race, set] of sides) {
    const only = set.size === 1 ? ([...set][0] as Faction) : undefined;
    if (only) race.faction = only;
    else delete race.faction;
  }
  races = merged;
  byId.clear();
  byName.clear();
  for (const race of races) {
    race.ids.forEach((id) => byId.set(id, race));
    byName.set(fold(race.name), race);
    byName.set(race.slug, race);
  }
}
setRaceTable([]);

/** Every race */
export const allRaces = (): readonly Race[] => races;

/** Every shape the API uses for a race. */
export type RaceInput =
  number | string | { id?: number | null; name?: string | null } | null | undefined;

/** Every shape the API uses for a gender. */
export type GenderInput = string | { type?: string | null } | null | undefined;

/** The race behind any API race value, or null if unknown. */
export function resolveRace(input: RaceInput): Race | null {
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

/** "male" | "MALE" | { type: "MALE" } → "male"; anything else → null. */
export function resolveGender(input: GenderInput): Gender | null {
  const raw = typeof input === 'string' ? input : input?.type;
  const g = raw?.trim().toLowerCase();
  return g === 'male' || g === 'female' ? g : null;
}

export interface RaceIconOptions {
  style: AssetStyle;
  /**
   * Used when the data has no gender (Mythic+ boards). Every icon is gendered,
   * so one must be picked; pass null to get no icon instead.
   */
  fallbackGender?: Gender | null;
  /**
   * The character's faction. Portraits are framed in faction colours, so a race both
   * factions play has one file per faction; this picks it (Alliance when unknown or
   * neutral). Ignored for single-faction races.
   */
  faction?: FactionInput;
}

/**
 * The faction whose portrait frame a race is drawn with: its own faction, or for a
 * race both factions play the given one, Alliance when that is unknown or neutral.
 */
export function raceIconFaction(race: Race, faction?: FactionInput): Faction {
  return race.faction ?? resolveFaction(faction)?.slug ?? 'alliance';
}

/**
 * Portrait file name (no extension) for a race in one style:
 * `<name>-<gender>`, plus `-<faction>` for a race both factions play.
 */
export function raceIconFileName(
  race: Race,
  style: AssetStyle,
  gender: Gender,
  faction?: Faction,
): string {
  const base = `${race.iconName?.[style] ?? race.slug}-${gender}`;
  return race.faction ? base : `${base}-${faction ?? 'alliance'}`;
}

/**
 * Icon URL for an API race + gender, in the chosen style (falling back to the
 * other style when that one has no file). Undefined when the race is unknown,
 * or the gender is unknown and `fallbackGender` is null.
 */
export function raceIconUrl(
  race: RaceInput,
  gender: GenderInput,
  { style, fallbackGender = 'male', faction }: RaceIconOptions,
): string | undefined {
  const r = resolveRace(race);
  const g = resolveGender(gender) ?? fallbackGender;
  if (!r || !g) return undefined;

  // The file name can differ per style (Pandaren is "panda" in modern), so the
  // fallback to the other style asks for that style's own name.
  const f = raceIconFaction(r, faction);
  const other = ASSET_STYLES.find((s) => s !== style)!;
  return (
    styledAssetUrl('races', style, raceIconFileName(r, style, g, f)) ??
    styledAssetUrl('races', other, raceIconFileName(r, other, g, f))
  );
}

/**
 * Crest URL for an API race. Crests have one look (no modern/classic) and live in
 * icons/races/crests/<faction>/<name>-crest.webp.
 *
 * A single-faction race always uses its own faction's folder, whatever `faction`
 * says. A race both factions play uses `faction` when given, otherwise whichever
 * folder has the crest (today both folders hold the same art for these races).
 * Undefined when the race is unknown.
 */
export function raceCrestUrl(race: RaceInput, faction?: FactionInput): string | undefined {
  const r = resolveRace(race);
  if (!r) return undefined;
  const file = `${r.crestName ?? r.slug}-crest`;
  const preferred = r.faction ?? resolveFaction(faction)?.slug;
  const order: Faction[] = preferred === 'horde' ? ['horde', 'alliance'] : ['alliance', 'horde'];
  return (
    iconUrl(`races/crests/${order[0]}/${file}`) ??
    (r.faction ? undefined : iconUrl(`races/crests/${order[1]}/${file}`))
  );
}
