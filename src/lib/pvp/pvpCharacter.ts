/**
 * The PvP character (`/pvp/character`, Blizzard's data; the user's design, 2026-12-01): its
 * answer read for the widgets the site already has (gear, talent trees) and for the
 * character's own sections (season stats, Rank 1 titles, experience, season history).
 */
import type { MplusRunItem, MplusTalentPick } from '@/api/pve';
import type {
  BlizzardItem,
  BlizzardTalent,
  PvpCharacterBracket,
  PvpCutoffs,
  PvpHistoryEntry,
} from '@/api/pvp';
import { gameText, type GearBySlot } from '@/lib/character/gear';
import { rankOfHistoryEntry, type PvpRank } from './pvpRank';

// ---------------------------------------------------------------- gear

const QUALITY: Record<string, number> = {
  POOR: 0,
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
  ARTIFACT: 6,
  HEIRLOOM: 7,
};

/** Blizzard's slot types as Raider.io's keys: `FINGER_1` → `finger1`, `MAIN_HAND` → `mainhand` */
export const blizzardSlot = (type: string): string => type.toLowerCase().replace(/_/g, '');

/**
 * Blizzard's "Enchanted: Enchant Helm - Empowered Blessing of Speed |A:Professions-…|a" as
 * the enchant's name: without "Enchanted: " (the widget says it) and the quality's atlas
 * markup
 */
export const blizzardEnchantName = (display: string): string =>
  gameText(display.replace(/\|A:[^|]*\|a/g, '').replace(/^Enchanted:\s*/, ''));

/**
 * Blizzard's equipment in the gear widgets' shape (Raider.io's fields): bonuses, enchant and
 * gems for Wowhead's tooltip, the gems' stats, the enchants' names, the quality, and the
 * tier set (a set of five pieces, its bonuses at 2 and 4). Blizzard names no icons: the
 * widgets take them from Wowhead.
 */
export function blizzardGear(items: readonly BlizzardItem[] | null | undefined): GearBySlot {
  const bySlot: GearBySlot = {};
  for (const it of items ?? []) {
    const gems = (it.sockets ?? []).flatMap((s) => (s.item ? [s.item] : []));
    const enchant = it.enchantments?.find((e) => e.enchantment_id);
    const tierSet =
      (it.set?.items?.length ?? 0) >= 5 &&
      (it.set?.effects ?? []).some((e) => e.required_count === 4);
    const item: MplusRunItem = {
      item_id: it.item.id,
      name: it.name,
      item_level: it.level?.value,
      item_quality: QUALITY[it.quality?.type ?? ''] ?? 1,
      bonuses: it.bonus_list,
      enchant: enchant?.enchantment_id,
      gems: gems.map((g) => g.id),
      gems_detail: (it.sockets ?? []).flatMap((s) =>
        s.item ? [{ id: s.item.id, name: gameText(s.display_string ?? s.item.name) }] : [],
      ),
      enchants_detail: (it.enchantments ?? []).flatMap((e) =>
        e.display_string
          ? [{ name: blizzardEnchantName(e.display_string), enchantmentId: e.enchantment_id }]
          : [],
      ),
      ...(tierSet && it.set?.item_set ? { tier: String(it.set.item_set.id) } : {}),
    };
    bySlot[blizzardSlot(it.slot.type)] = item;
  }
  return bySlot;
}

// ---------------------------------------------------------------- talents

/**
 * A Blizzard loadout as picks the talent trees read (Raider.io's shape): `id` is the tree's
 * node; a choice node's talent is named by its spell (the tree matches by it); a tiered
 * node (an apex talent) comes once per tier, its ranks added up (1 + 1 + 2 = "4/4").
 * Checked against a Paladin's three loadouts, 2026-12-01: 46 of 47 choices named.
 */
export function blizzardPicks(talents: readonly BlizzardTalent[]): MplusTalentPick[] {
  const byNode = new Map<number, MplusTalentPick>();
  for (const t of talents) {
    const seen = byNode.get(t.id);
    if (seen) {
      seen.rank += t.rank;
      continue;
    }
    const spell = t.tooltip?.spell_tooltip?.spell;
    byNode.set(t.id, {
      node: {
        id: t.id,
        posX: 0,
        subTreeId: 0,
        type: 0,
        entries: [{ spell: spell ? { id: spell.id, name: spell.name, icon: null } : null }],
      },
      entryIndex: 0,
      rank: t.rank,
      grantedNode: (t.default_points ?? 0) > 0,
    });
  }
  return [...byNode.values()];
}

// ---------------------------------------------------------------- season stats

export type BracketFamily = 'arena' | 'shuffle' | 'blitz';

/** A ladder kind, as the stats title it (and its picture: icons/pvp/brackets/<kind>.webp) */
export type BracketKind = '2v2' | '3v3' | 'rbg' | 'shuffle' | 'blitz';

/** The left menu's order (the user, 2026-12-01) */
const KIND_ORDER: readonly BracketKind[] = ['shuffle', '3v3', '2v2', 'blitz', 'rbg'];

export interface BracketGroup {
  kind: BracketKind;
  rows: PvpCharacterBracket[];
}

export const bracketFamily = (bracket: string): BracketFamily =>
  bracket.startsWith('shuffle') ? 'shuffle' : bracket.startsWith('blitz') ? 'blitz' : 'arena';

/** A ladder's kind: `shuffle-paladin-holy` → `shuffle`; null for one the stats don't show */
export const bracketKind = (bracket: string): BracketKind | null => {
  const kind = bracket.split('-')[0] as BracketKind;
  return KIND_ORDER.includes(kind) ? kind : null;
};

/**
 * The season's ladders as the stats show them (the user, 2026-12-01: each bracket under its
 * own title), in the left menu's order: Solo Shuffle, 3v3, 2v2, Blitz, RBG; Shuffle and Blitz a row per spec, the
 * highest rating first. Empty groups are left out.
 */
export function bracketGroups(brackets: readonly PvpCharacterBracket[]): BracketGroup[] {
  return KIND_ORDER.map((kind) => ({
    kind,
    rows: brackets
      .filter((b) => bracketKind(b.bracket) === kind)
      .sort((a, b) => b.rating - a.rating),
  })).filter((g) => g.rows.length);
}

/** Wins, losses and the share won: Solo Shuffle counts rounds */
export function bracketRecord(b: PvpCharacterBracket): {
  won: number;
  lost: number;
  share: number | null;
} {
  const { won, lost } = b.rounds ?? b;
  return { won, lost, share: won + lost ? won / (won + lost) : null };
}

// ---------------------------------------------------------------- titles and history

/** Rank 1 titles' ladders, as the titles group them */
export type RankOneFamily = 'arena' | 'shuffle' | 'blitz' | 'rbg' | 'other';

/**
 * A Rank 1 title's ladder: its `bracket`, else its name's ("Dread Gladiator: …" is an arena
 * title, "… Legend: …" Solo Shuffle's, "Hero of the Alliance: …" RBG's). Seasons Rankwarden
 * has no rewards for come without a bracket: the user found one listed apart as "Rank 1".
 */
export const rankOneFamily = (bracket: string | null, name = ''): RankOneFamily =>
  bracket === '2v2' || bracket === '3v3'
    ? 'arena'
    : bracket === 'shuffle' || bracket === 'blitz' || bracket === 'rbg'
      ? bracket
      : /^Hero of the /.test(name)
        ? 'rbg'
        : /Gladiator:/.test(name)
          ? 'arena'
          : /Legend:/.test(name)
            ? 'shuffle'
            : 'other';

/**
 * The account's Rank 1 titles by ladder (arena, Solo Shuffle, Blitz, RBG, other), the
 * newest first, as the game's achievements are account-wide
 */
export function rankOneTitles(
  history: readonly PvpHistoryEntry[],
): { family: RankOneFamily; titles: PvpHistoryEntry[] }[] {
  const order: RankOneFamily[] = ['shuffle', 'arena', 'blitz', 'rbg', 'other'];
  return order
    .map((family) => ({
      family,
      titles: history.filter(
        (h) => h.tier === 'rank-one' && rankOneFamily(h.bracket, h.name) === family,
      ),
    }))
    .filter((g) => g.titles.length);
}

/** What the experience counts: Rank 1 by ladder, the top titles, then the rated tiers */
export type ExperienceKey =
  | 'rank-one-shuffle'
  | 'rank-one-arena'
  | 'rank-one-blitz'
  | 'rank-one-rbg'
  | 'gladiator'
  | 'legend'
  | 'strategist'
  | 'battle-mender'
  | RatedTier;

/** The rated tiers, lowest first: a season counts once, at the highest it reached */
const RATED_TIERS = ['combatant', 'challenger', 'rival', 'duelist', 'elite'] as const;
type RatedTier = (typeof RATED_TIERS)[number];
const isRated = (tier: string): tier is RatedTier =>
  (RATED_TIERS as readonly string[]).includes(tier);

/**
 * The PvP ranks, highest first: Rank 1 in the left menu's order of ladders (Shuffle, arena,
 * Blitz, RBG), then the rest. Also the order of a season's rewards (seasonRewards.ts).
 */
export const EXPERIENCE_ORDER: readonly ExperienceKey[] = [
  'rank-one-shuffle',
  'rank-one-arena',
  'rank-one-blitz',
  'rank-one-rbg',
  'gladiator',
  'legend',
  'strategist',
  'battle-mender',
  'elite',
  'duelist',
  'rival',
  'challenger',
  'combatant',
];

/**
 * The character's PvP experience, counted (the user's design, 2026-12-01: "group the highest
 * ranks"):
 * - Rank 1 by ladder, Gladiator, Legend, Strategist and Battle Mender: each title (one per
 *   ladder and season; the account's, as achievements are account-wide);
 * - Elite, Duelist, Rival, Challenger, Combatant: each season once, at the highest it
 *   reached (a season's Duelist, Rival, Challenger and Combatant are one Duelist), the
 *   character's own titles first, else the account's (as the season history shows them).
 * Keys never earned are left out.
 */
export function experienceCounts(
  history: readonly PvpHistoryEntry[],
): { key: ExperienceKey; count: number }[] {
  const counts = new Map<ExperienceKey, number>();
  const add = (key: ExperienceKey) => counts.set(key, (counts.get(key) ?? 0) + 1);
  const seasons = new Map<string, PvpHistoryEntry[]>();
  for (const h of history) {
    if (h.tier === 'rank-one') {
      const family = rankOneFamily(h.bracket, h.name);
      add(family === 'other' ? 'rank-one-arena' : (`rank-one-${family}` as ExperienceKey));
    } else if (
      h.tier === 'gladiator' ||
      h.tier === 'legend' ||
      h.tier === 'strategist' ||
      h.tier === 'battle-mender'
    ) {
      add(h.tier);
    } else if (isRated(h.tier) && h.seasonNumber != null) {
      const key = `${h.expansion ?? ''}|${h.seasonNumber}`;
      seasons.set(key, [...(seasons.get(key) ?? []), h]);
    }
  }
  for (const entries of seasons.values()) {
    const own = entries.filter((e) => e.earnedByThisCharacter);
    const pool = own.length ? own : entries;
    const top = pool
      .map((e) => e.tier as RatedTier)
      .reduce((a, b) => (RATED_TIERS.indexOf(b) > RATED_TIERS.indexOf(a) ? b : a));
    add(top);
  }
  return EXPERIENCE_ORDER.flatMap((key) =>
    counts.has(key) ? [{ key, count: counts.get(key)! }] : [],
  );
}

export interface HistorySeason {
  seasonNumber: number | null;
  /** The best title of the season; `rank` is its icon and colour */
  best: PvpHistoryEntry;
  rank: PvpRank;
}

export interface HistoryExpansion {
  /** `Midnight`, `The War Within`; null for names that give none (`Season 14`) */
  expansion: string | null;
  seasons: HistorySeason[];
}

/**
 * The character's seasons, by expansion, the newest first: each season's best title (this
 * character's own; the account's when only other characters earned one). Titles that give
 * no season are left out.
 */
export function seasonHistory(history: readonly PvpHistoryEntry[]): HistoryExpansion[] {
  const seasons = new Map<string, PvpHistoryEntry[]>();
  for (const h of history) {
    if (h.seasonNumber == null) continue;
    const key = `${h.expansion ?? ''}|${h.seasonNumber}`;
    seasons.set(key, [...(seasons.get(key) ?? []), h]);
  }
  const best = (entries: PvpHistoryEntry[]) => {
    const own = entries.filter((e) => e.earnedByThisCharacter);
    let top: { entry: PvpHistoryEntry; rank: PvpRank } | null = null;
    for (const entry of own.length ? own : entries) {
      const rank = rankOfHistoryEntry(entry);
      if (rank && (!top || rank.icon > top.rank.icon)) top = { entry, rank };
    }
    return top;
  };
  const byExpansion = new Map<string | null, HistorySeason[]>();
  // History is newest first, so expansions and seasons keep that order
  for (const entries of seasons.values()) {
    const top = best(entries);
    if (!top) continue;
    const expansion = top.entry.expansion;
    byExpansion.set(expansion, [
      ...(byExpansion.get(expansion) ?? []),
      { seasonNumber: top.entry.seasonNumber, best: top.entry, rank: top.rank },
    ]);
  }
  return [...byExpansion].map(([expansion, list]) => ({
    expansion,
    seasons: [...list].sort((a, b) => (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0)),
  }));
}

/** The season-end titles each ladder family earns (Battle Mender: Blitz's healers) */
const FAMILY_TITLES: Record<BracketFamily, readonly string[]> = {
  arena: ['gladiator'],
  shuffle: ['legend'],
  blitz: ['strategist', 'battle-mender'],
};

/**
 * The history a ladder's rank reads (rankForRating): a season's top title lifts only its own
 * ladder's Elite rating (Gladiator: arenas, Legend: Solo Shuffle, Strategist and Battle
 * Mender: Blitz), and a Rank 1 title only its own ladder's. Without this, a Battle Mender
 * showed every Elite ladder as Gladiator (the user's reference showed Elite, 2026-12-01).
 */
export function ladderHistory(
  history: readonly PvpHistoryEntry[],
  bracket: string,
): PvpHistoryEntry[] {
  const family = bracketFamily(bracket);
  return history.filter((h) => {
    if (h.tier === 'rank-one') {
      const r1 = rankOneFamily(h.bracket, h.name);
      return family === 'arena' ? r1 === 'arena' || r1 === 'rbg' : r1 === family;
    }
    const top = Object.values(FAMILY_TITLES).flat();
    return !top.includes(h.tier) || FAMILY_TITLES[family].includes(h.tier);
  });
}

/**
 * The rating a ladder's Rank 1 range starts at this season (`/pvp/cutoffs`): 3v3's and RBG's
 * one (RBG's per faction where the titles differ), Shuffle's and Blitz's the spec's own.
 * Null for 2v2 (no title) or when unknown.
 */
export function rankOneCutoff(
  b: PvpCharacterBracket,
  cutoffs: PvpCutoffs | undefined,
  faction: 'alliance' | 'horde' | null,
): number | null {
  if (!cutoffs) return null;
  const kind = bracketKind(b.bracket);
  if (kind === '3v3') return cutoffs.cutoff?.rating ?? null;
  if (kind === 'rbg')
    return (
      (faction && cutoffs.cutoff?.factions?.[faction]?.rating) || (cutoffs.cutoff?.rating ?? null)
    );
  if (kind === 'shuffle' || kind === 'blitz') {
    // Blitz's titles are per faction too (Marshal / Warlord)
    const spec = cutoffs.specs.find((s) => s.specId === b.specialization?.id)?.cutoff;
    return (faction && spec?.factions?.[faction]?.rating) || (spec?.rating ?? null);
  }
  return null;
}
