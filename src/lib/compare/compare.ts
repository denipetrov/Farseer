/**
 * Character comparison (the user's design, 2026-12-01; PvE too, 2026-12-04): two characters
 * side by side, what they share marked green and what differs red. Each side is given the
 * other's sets, built from its `/pvp/character` (or `/pve/character`) answer: gear by item,
 * enchants by enchantment (PvE: by the enchant's item), gems by item, embellishments by
 * spell, talents by node and the talent picked on it.
 */
import type { PveCharacter } from '@/api/pve';
import { pveSpecId } from '@/lib/pve/character/pveCharacter';
import type { PvpCharacter } from '@/api/pvp';
import { GEAR_SLOT_ORDER, type SlotEnchant } from '@/lib/character/gear';
import type { PvpBracket } from '@/lib/pvp/pvpBoards';
import { blizzardPicks, bracketKind } from '@/lib/pvp/pvpCharacter';

/**
 * What a PvE comparison compares (the user, 2026-12-04): two characters, or two guilds, never
 * one of each. The URL's `kind`: absent for characters, `guild` for guilds.
 */
export type CompareKind = 'character' | 'guild';

export const parseCompareKind = (value: unknown): CompareKind =>
  value === 'guild' ? 'guild' : 'character';

/** One character (or guild) in the comparison's URL: `us/demon-soul/Manongauz` */
export interface CompareRef {
  region: string;
  realm: string;
  name: string;
}

export const formatCompareRef = (c: CompareRef): string => `${c.region}/${c.realm}/${c.name}`;

/** `us/demon-soul/Manongauz` → the character; null for anything else */
export function parseCompareRef(value: unknown): CompareRef | null {
  if (typeof value !== 'string') return null;
  const [region, realm, name, ...rest] = value.split('/');
  if (rest.length || !region || !realm || !name) return null;
  if (!/^[a-z]{2}$/i.test(region) || !/^[a-z0-9-]+$/i.test(realm)) return null;
  return { region: region.toLowerCase(), realm: realm.toLowerCase(), name };
}

export interface CompareSets {
  items: ReadonlySet<number>;
  enchants: ReadonlySet<number>;
  gems: ReadonlySet<number>;
  embellishments: ReadonlySet<number>;
  /** Spec id → `node:spell` of each talent picked in that spec's loadout */
  talents: ReadonlyMap<number, ReadonlySet<string>>;
  /** Spec id → the PvP talents chosen in that spec, by talent id (whatever their slot) */
  pvpTalents: ReadonlyMap<number, ReadonlySet<number>>;
  /** The spec to compare with when the other side shows a spec this one has no loadout for */
  activeSpecId: number | null;
  /** The brackets rated this season: a side shows each either played (rows aligned) */
  bracketKinds: ReadonlySet<PvpBracket>;
  /**
   * False when the two sides play different specs (set by ComparePage): the columns stay
   * side by side and aligned, but gear and talents are not marked (the user, 2026-12-04)
   */
  marks?: boolean;
}

/** Whether two characters play the same spec: unknown (either null) counts as the same */
export const sameActiveSpec = (a: CompareSets, b: CompareSets): boolean =>
  a.activeSpecId == null || b.activeSpecId == null || a.activeSpecId === b.activeSpecId;

/** A picked talent's key: its node, and the talent picked on it (a choice node's matters) */
export const talentKey = (nodeId: number, spellId: number | null | undefined): string =>
  `${nodeId}:${spellId ?? ''}`;

/**
 * A node picked at all, whatever talent: an apex talent compares by this (Blizzard sends it
 * once per tier, each tier its own spell, so its spell says nothing)
 */
export const nodeKey = (nodeId: number): string => `${nodeId}:*`;

/**
 * What a PvP character has, for the other side to compare with. Its embellishments are passed
 * in, as for PvE (`pveCompareSets`): Blizzard names them in the page's language only.
 */
export function compareSets(data: PvpCharacter, embellishments: ReadonlySet<number>): CompareSets {
  const items = new Set<number>();
  const enchants = new Set<number>();
  const gems = new Set<number>();
  for (const it of data.equipment?.items ?? []) {
    items.add(it.item.id);
    for (const e of it.enchantments ?? []) if (e.enchantment_id) enchants.add(e.enchantment_id);
    for (const s of it.sockets ?? []) if (s.item) gems.add(s.item.id);
  }
  const talents = new Map<number, Set<string>>();
  const pvpTalents = new Map<number, Set<number>>();
  for (const s of data.specializations?.specializations ?? []) {
    pvpTalents.set(
      s.specialization.id,
      new Set(
        s.pvpTalentSlots.flatMap((slot) =>
          slot.selected?.talent ? [slot.selected.talent.id] : [],
        ),
      ),
    );
    const l = s.loadout;
    if (!l) continue;
    const picks = blizzardPicks([...l.classTalents, ...l.specTalents, ...l.heroTalents]);
    talents.set(
      s.specialization.id,
      new Set(
        picks.flatMap((p) => [
          talentKey(p.node.id, p.node.entries[0]?.spell?.id),
          nodeKey(p.node.id),
        ]),
      ),
    );
  }
  const bracketKinds = new Set(
    data.brackets.flatMap((b) => {
      const kind = bracketKind(b.bracket);
      return kind ? [kind] : [];
    }),
  );
  return {
    items,
    enchants,
    gems,
    embellishments,
    talents,
    pvpTalents,
    bracketKinds,
    activeSpecId:
      data.specializations?.activeSpecialization?.id ?? data.character.activeSpec?.id ?? null,
  };
}

/**
 * The PvE character's sets (Raider.io's gear and loadout). Its embellishments come from
 * Wowhead's tooltips of its pieces (as GearDetailed reads them), so the page passes them in.
 * No PvP talents or brackets.
 */
export function pveCompareSets(
  data: PveCharacter,
  embellishments: ReadonlySet<number>,
): CompareSets {
  const items = new Set<number>();
  const enchants = new Set<number>();
  const gems = new Set<number>();
  for (const slot of GEAR_SLOT_ORDER) {
    const it = data.gear?.items[slot];
    if (!it) continue;
    if (it.item_id) items.add(it.item_id);
    for (const e of it.enchants_detail ?? []) {
      const key = enchantKey({ id: e.id ?? null, enchantmentId: e.enchantmentId ?? null });
      if (key != null) enchants.add(key);
    }
    for (const g of it.gems_detail ?? []) if (g.id) gems.add(g.id);
  }
  const l = data.talentLoadout;
  const picks = [
    ...(l?.class_talents ?? []),
    ...(l?.spec_talents ?? []),
    ...(l?.hero_talents ?? []),
  ];
  const specId = pveSpecId(data);
  const talents = new Map<number, Set<string>>();
  if (specId != null)
    talents.set(
      specId,
      new Set(
        picks.flatMap((p) => [
          talentKey(p.node.id, p.node.entries[p.entryIndex]?.spell?.id),
          nodeKey(p.node.id),
        ]),
      ),
    );
  return {
    items,
    enchants,
    gems,
    embellishments,
    talents,
    pvpTalents: new Map(),
    bracketKinds: new Set(),
    activeSpecId: specId,
  };
}

/**
 * An enchant's key in the sets: Blizzard's enchantment id (the PvP character's), else the
 * enchant's item (Raider.io's, the PvE character's). One mode compares with itself, so the two
 * sides always use the same kind.
 */
export const enchantKey = (e: Pick<SlotEnchant, 'id' | 'enchantmentId'>): number | null =>
  e.enchantmentId ?? e.id;

/** Same (green) or different (red) */
export type CompareMark = 'same' | 'diff';

export const mark = (other: ReadonlySet<number | string>, key: number | string): CompareMark =>
  other.has(key) ? 'same' : 'diff';

/**
 * The other side's talents to compare a spec with: the same spec's loadout, else the other's
 * active spec's (two specs of one class share the class tree)
 */
export const talentsFor = (other: CompareSets, specId: number): ReadonlySet<string> =>
  other.talents.get(specId) ??
  (other.activeSpecId != null ? other.talents.get(other.activeSpecId) : undefined) ??
  new Set();

/**
 * The other side's PvP talents to compare a spec's with, by talent id (a talent in another
 * slot is the same talent): the same spec's, else the other's active spec's
 */
export const pvpTalentsFor = (other: CompareSets, specId: number): ReadonlySet<number> =>
  other.pvpTalents.get(specId) ??
  (other.activeSpecId != null ? other.pvpTalents.get(other.activeSpecId) : undefined) ??
  new Set();
