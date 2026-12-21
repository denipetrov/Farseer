/**
 * A character's gear, as the detailed gear widget reads it (the user's design, 2026-11-30):
 * the paper doll's slots, the tier set worn, the gems socketed and the secondary stats.
 * Gear is Raider.io's (a run's, or `/pve/character`'s); stats are Blizzard's (`/pvp/character`
 * only: Raider.io has none).
 */
import type { MplusRunItem } from '@/api/pve';

/** Gear by slot: `head`, `finger1`, `mainhand`, … (Raider.io's keys) */
export type GearBySlot = Partial<Record<string, MplusRunItem>>;

/** The game's character window: left column, right column, weapons below */
export const PAPERDOLL = {
  left: ['head', 'neck', 'shoulder', 'back', 'chest', 'shirt', 'tabard', 'wrist'],
  right: ['hands', 'waist', 'legs', 'feet', 'finger1', 'finger2', 'trinket1', 'trinket2'],
  weapons: ['mainhand', 'offhand'],
} as const;

export type GearSlot =
  | (typeof PAPERDOLL.left)[number]
  | (typeof PAPERDOLL.right)[number]
  | (typeof PAPERDOLL.weapons)[number];

export const GEAR_SLOT_ORDER: readonly GearSlot[] = [
  ...PAPERDOLL.left,
  ...PAPERDOLL.right,
  ...PAPERDOLL.weapons,
];

/**
 * Gear from `/pve/character`, ready for Wowhead's tooltip: it names its gems only in
 * `gems_detail` (their ids are the gems' items), so `gems` is filled from there. A run's
 * gear already has `gems` (and `enchant`, which the character's lacks: its tooltips show no
 * enchant).
 */
export function withGemIds(items: GearBySlot): GearBySlot {
  return Object.fromEntries(
    Object.entries(items).map(([slot, item]) => [
      slot,
      item && !item.gems?.length && item.gems_detail?.some((g) => g.id)
        ? { ...item, gems: item.gems_detail.flatMap((g) => (g.id ? [g.id] : [])) }
        : item,
    ]),
  );
}

/** A full tier set: the bonuses come at 2 and 4 of 5 pieces */
export const TIER_SET_SIZE = 5;

/** The set pieces worn, in paper doll order */
export const tierPieces = (items: GearBySlot): { slot: GearSlot; item: MplusRunItem }[] =>
  GEAR_SLOT_ORDER.flatMap((slot) => {
    const item = items[slot];
    return item?.tier ? [{ slot, item }] : [];
  });

export interface GemCount {
  /** The gem's item id (Wowhead names it); null when Raider.io gives none */
  id: number | null;
  icon: string | null;
  /** Raider.io's text for it: its stats ("16 Crit & 7 Vers") */
  stats: string;
  count: number;
}

/** The gems socketed, one entry per kind, the most used first */
export function gemCounts(items: GearBySlot): GemCount[] {
  const byKey = new Map<string, GemCount>();
  for (const slot of GEAR_SLOT_ORDER)
    for (const gem of items[slot]?.gems_detail ?? []) {
      const key = gem.id != null ? String(gem.id) : gem.name;
      const seen = byKey.get(key);
      if (seen) seen.count++;
      else
        byKey.set(key, { id: gem.id ?? null, icon: gem.icon ?? null, stats: gem.name, count: 1 });
    }
  return [...byKey.values()].sort((a, b) => b.count - a.count);
}

/** The secondary stats, in the game's order */
type StatKey = 'crit' | 'haste' | 'mastery' | 'versatility';

export interface GearStat {
  key: StatKey;
  /** The rating from gear ("843") */
  rating: number;
  /** Its effect, in percent ("27.33") */
  percent: number;
}

/** A rated stat as Blizzard gives it (`/pvp/character` `statistics`) */
interface RatedStat {
  rating?: number | null;
  value?: number | null;
}

/** The tertiary stats, shown smaller under the secondary ones (the user, 2026-12-01) */
const MINOR_STAT_KEYS = ['speed', 'lifesteal', 'avoidance'] as const;
type MinorStatKey = (typeof MINOR_STAT_KEYS)[number];

export interface MinorStat {
  key: MinorStatKey;
  rating: number;
  percent: number;
}

/** `/pvp/character`'s `statistics`, the part the stats read */
export interface PvpStatistics {
  speed?: RatedStat | null;
  lifesteal?: RatedStat | null;
  avoidance?: RatedStat | null;
  meleeCrit?: RatedStat | null;
  meleeHaste?: RatedStat | null;
  mastery?: RatedStat | null;
  versatility?: number | null;
  versatilityDamageDoneBonus?: number | null;
}

/**
 * Blizzard's tertiary stats (Speed, Leech, Avoidance), all three always, nothing as 0: the
 * smaller row under the secondary stats
 */
export function pvpMinorStats(stats: PvpStatistics | null | undefined): MinorStat[] {
  if (!stats) return [];
  return MINOR_STAT_KEYS.map((key) => ({
    key,
    rating: stats[key]?.rating ?? 0,
    percent: stats[key]?.value ?? 0,
  }));
}

/**
 * Blizzard's statistics as the four secondary stats (for the PvP character: Raider.io has
 * no stats). Versatility's percent is its damage done bonus. A stat Blizzard leaves out is
 * left out.
 */
export function pvpGearStats(stats: PvpStatistics | null | undefined): GearStat[] {
  if (!stats) return [];
  const rated = (key: StatKey, s: RatedStat | null | undefined): GearStat[] =>
    s?.rating != null && s.value != null ? [{ key, rating: s.rating, percent: s.value }] : [];
  return [
    ...rated('crit', stats.meleeCrit),
    ...rated('haste', stats.meleeHaste),
    ...rated('mastery', stats.mastery),
    ...(stats.versatility != null && stats.versatilityDamageDoneBonus != null
      ? [
          {
            key: 'versatility' as const,
            rating: stats.versatility,
            percent: stats.versatilityDamageDoneBonus,
          },
        ]
      : []),
  ];
}

/**
 * A game string without its colour codes: Raider.io passes some names on as the game
 * writes them ("|cnIQ4:Ancient Hash'ey Battle Art|r", "|cFF00FF00…|r")
 */
export const gameText = (text: string): string =>
  text
    .replace(/\|cn[^:|]*:/g, '')
    .replace(/\|c[0-9a-f]{8}/gi, '')
    .replace(/\|r/g, '')
    .trim();

export interface SlotEnchant {
  slot: GearSlot;
  /** The enchant's item (its scroll, kit or oil): Wowhead names it and has its tooltip */
  id: number | null;
  /** Raider.io's English name ("Enchant Helm - Empowered Hex of Leeching") */
  name: string;
  icon: string | null;
  /** Blizzard's enchantment id, when there is no `id` (enchantments.ts finds the item) */
  enchantmentId: number | null;
  /** The enchanted piece: its tooltip (which lists the enchant) when there is no `id` */
  piece: MplusRunItem;
}

/** Every enchant worn, in paper doll order (a piece may have more than one) */
export const slotEnchants = (items: GearBySlot): SlotEnchant[] =>
  GEAR_SLOT_ORDER.flatMap((slot) =>
    (items[slot]?.enchants_detail ?? []).map((e) => ({
      slot,
      id: e.id ?? null,
      name: gameText(e.name),
      icon: e.icon ?? null,
      enchantmentId: e.enchantmentId ?? null,
      piece: items[slot]!,
    })),
  );

/**
 * An enchant's own name, without the "Enchant Helm - " its item is named with (the slot is
 * shown beside it); names without one ("Rite of the Hash'ey", armor kits) are left whole
 */
export const enchantShortName = (name: string): string => {
  const at = name.indexOf(' - ');
  return at > 0 ? name.slice(at + 3) : name;
};

/** An item's quality by Blizzard's number (`item_quality`), as `data-quality` colours it */
export const GEAR_QUALITY: readonly string[] = [
  'poor',
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'artifact',
  'heirloom',
];
