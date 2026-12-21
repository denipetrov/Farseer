/**
 * Item tooltips from Wowhead (the run page's gear; the user, 2026-11-30): the item as it was
 * worn, from its id and the parts Raider.io lists for it (bonus ids for the item level, the
 * track and the stats; its enchant and gems).
 *
 * - The card's tooltip is in the site's language, asked for when it opens.
 * - Its embellishment comes with the gear. Only a piece whose effect the gear does not name (a
 *   run's, or Blizzard could not be asked) has it read from Wowhead's English tooltip: only its
 *   words are known (audit B1, 2026-12-19: German said "Verziert"). Names, icons: gameItem.ts.
 */
import { queryOptions } from '@tanstack/react-query';
import { useQueries, useQuery } from '@/api/useQuery';
import type { MplusRunItem } from '@/api/pve';
import type { LocaleSlug } from '@/i18n/locales';
import type { GearBySlot } from '@/lib/character/gear';
import { fetchWowhead, WOWHEAD_QUERY, type WowheadTooltip } from './wowhead';

/** The item's parts in Wowhead's query: `bonus=a:b&ilvl=…&ench=…&gems=a:b` */
function itemTooltipQuery(item: MplusRunItem): string {
  const parts: string[] = [];
  if (item.bonuses?.length) parts.push(`bonus=${item.bonuses.join(':')}`);
  if (item.item_level) parts.push(`ilvl=${item.item_level}`);
  if (item.enchant) parts.push(`ench=${item.enchant}`);
  if (item.gems?.length) parts.push(`gems=${item.gems.join(':')}`);
  return parts.join('&');
}

interface ItemTooltip extends WowheadTooltip {
  /** The embellishment's spell, when the item is embellished: in the English tooltip only */
  embellishment: number | null;
}

/**
 * An embellished item's embellishment (the user, 2026-11-30): its tooltip says
 * "Unique-Equipped: Embellished (2)", and its "Equip:" line links the embellishment's
 * spell, whose name is the embellishment's ("Arcanoweave Lining", spell 1283697; checked
 * on 11 embellished pieces, 2026-11-30). Read from Wowhead's raw English tooltip (the links
 * are gone once made safe). Null when the item is not embellished.
 */
export function embellishmentSpell(rawTooltip: string): number | null {
  if (!/Embellished/.test(rawTooltip)) return null;
  const equip = /Equip:\s*(?:<!--[^>]*-->)*\s*<a href="(?:\/[a-z]{2})?\/spell=(\d+)/.exec(
    rawTooltip,
  );
  return equip ? Number(equip[1]) : null;
}

const itemTooltipOptions = (item: MplusRunItem | null, locale: LocaleSlug) => {
  const params = item ? itemTooltipQuery(item) : '';
  return queryOptions({
    ...WOWHEAD_QUERY,
    queryKey: ['wowhead', 'item', item?.item_id, params, locale],
    queryFn: async (): Promise<ItemTooltip> => {
      const { raw, ...tooltip } = await fetchWowhead('item', item!.item_id!, locale, params);
      return { ...tooltip, embellishment: locale === 'en' ? embellishmentSpell(raw) : null };
    },
    enabled: !!item?.item_id,
  });
};

/** The item's tooltip and name in the site's language; undefined while loading */
export const useItemTooltip = (item: MplusRunItem | null, locale: LocaleSlug) =>
  useQuery(itemTooltipOptions(item, locale));

/** The bonus id every embellished piece carries, in every language (Soulseeker's finding) */
const EMBELLISHED_BONUS_ID = 8960;

export interface WornEmbellishment {
  spellId: number;
  /** Null when only its spell is known */
  name: string | null;
  /** The name is in the page's language, not English */
  localized?: boolean;
}

/** The embellishments worn, by slot: the gear's own, and Wowhead's where it names no effect */
export function useEmbellishments(items: GearBySlot): Map<string, WornEmbellishment> {
  const slots = Object.keys(items).filter(
    (s) => items[s]?.embellishment || items[s]?.bonuses?.includes(EMBELLISHED_BONUS_ID),
  );
  const unnamed = slots.filter((s) => !items[s]!.embellishment?.spellId);
  const tooltips = useQueries({
    queries: unnamed.map((s) => itemTooltipOptions(items[s]!, 'en')),
  });
  const worn = new Map<string, WornEmbellishment>();
  for (const slot of slots) {
    const own = items[slot]!.embellishment;
    const spellId = own?.spellId ?? tooltips[unnamed.indexOf(slot)]?.data?.embellishment;
    if (spellId) worn.set(slot, { spellId, name: own?.name ?? null, localized: own?.localized });
  }
  return worn;
}
