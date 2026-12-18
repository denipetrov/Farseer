/**
 * The game's enchantments (the user, 2026-12-01: a PvP character's enchants should open the
 * enchant's own tooltip). Blizzard names an enchant by its enchantment id (`enchantment_id`,
 * 7991), which Wowhead has no tooltip for; Raidbots' copy of the game's data maps it to the
 * enchant's item (its scroll, kit or oil: 243981 "Enchant Helm - Empowered Blessing of
 * Speed"), whose Wowhead tooltip the PvE gear already shows (Raider.io names that item).
 * `https://www.raidbots.com/static/data/live/enchantments.json`: open to other sites,
 * ~35 KB compressed. Checked 2026-12-01: every enchant on a PvP character found.
 */
import { queryOptions } from '@tanstack/react-query';

const ENCHANTMENTS_URL = 'https://www.raidbots.com/static/data/live/enchantments.json';

export interface EnchantItem {
  /** The enchant's item: Wowhead's tooltip and name */
  itemId: number;
  itemName: string | null;
  itemIcon: string | null;
}

/** Enchantment id → the enchant's item; asked for once a visit */
export const enchantmentsQuery = () =>
  queryOptions({
    queryKey: ['raidbots', 'enchantments'],
    // Raidbots' table, megabytes: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: async (): Promise<Map<number, EnchantItem>> => {
      const res = await fetch(ENCHANTMENTS_URL);
      if (!res.ok) throw new Error(`Raidbots enchantments: ${res.status}`);
      return enchantmentMap(await res.json());
    },
    staleTime: 60 * 60_000,
    gcTime: Infinity,
    retry: 1,
  });

/** Raidbots' list as enchantment id → item (entries without an item are left out) */
export function enchantmentMap(list: unknown): Map<number, EnchantItem> {
  const map = new Map<number, EnchantItem>();
  if (!Array.isArray(list)) return map;
  for (const e of list as {
    id?: unknown;
    itemId?: unknown;
    itemName?: unknown;
    itemIcon?: unknown;
  }[]) {
    if (typeof e.id !== 'number' || typeof e.itemId !== 'number' || !e.itemId) continue;
    map.set(e.id, {
      itemId: e.itemId,
      itemName: typeof e.itemName === 'string' ? e.itemName : null,
      itemIcon: typeof e.itemIcon === 'string' ? e.itemIcon : null,
    });
  }
  return map;
}
