/**
 * Item tooltips from Wowhead (the run page's gear; the user, 2026-11-30): the item as it was
 * worn, from its id and the parts Raider.io lists for it (bonus ids for the item level, the
 * track and the stats; its enchant and gems). Wowhead's tooltip API is open to other sites,
 * as for spells (wowheadSpell.ts), and answers in the site's language.
 *
 * Asked for when a card opens (or by the detailed gear widget, for every piece); one
 * request an item, its bonuses and language; kept for the visit, and not aborted once sent
 * (see wowheadSpell.ts).
 */
import { queryOptions } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import type { MplusRunItem } from '@/api/pve';
import type { LocaleSlug } from '@/i18n/locales';
import { WOWHEAD_LOCALE, wowheadIconUrl } from './wowheadSpell';
import { wowheadTooltipHtml } from './wowheadTooltipHtml';

const TOOLTIP = 'https://nether.wowhead.com/tooltip/item';

/** The item's parts in Wowhead's query: `bonus=a:b&ilvl=…&ench=…&gems=a:b` */
export function itemTooltipQuery(item: MplusRunItem): string {
  const parts: string[] = [];
  if (item.bonuses?.length) parts.push(`bonus=${item.bonuses.join(':')}`);
  if (item.item_level) parts.push(`ilvl=${item.item_level}`);
  if (item.enchant) parts.push(`ench=${item.enchant}`);
  if (item.gems?.length) parts.push(`gems=${item.gems.join(':')}`);
  return parts.join('&');
}

export interface ItemTooltip {
  /** Wowhead's tooltip, made safe (wowheadTooltipHtml); null when Wowhead gives none */
  html: string | null;
  /** The item's name in the site's language */
  name: string | null;
  /** The item's icon on Wowhead (Blizzard's gear names none: the PvP character's) */
  icon: string | null;
  /** The embellishment's spell, when the item is embellished (`embellishmentSpell`) */
  embellishment: number | null;
}

/**
 * An embellished item's embellishment (the user, 2026-11-30): its tooltip says
 * "Unique-Equipped: Embellished (2)", and its "Equip:" line links the embellishment's
 * spell, whose name is the embellishment's ("Arcanoweave Lining", spell 1283697; checked
 * on 11 embellished pieces, 2026-11-30). Read from Wowhead's raw tooltip (the links are
 * gone once made safe). Null when the item is not embellished.
 */
export function embellishmentSpell(rawTooltip: string): number | null {
  if (!/Embellished/.test(rawTooltip)) return null;
  const equip = /Equip:\s*(?:<!--[^>]*-->)*\s*<a href="\/spell=(\d+)/.exec(rawTooltip);
  return equip ? Number(equip[1]) : null;
}

export const itemTooltipOptions = (item: MplusRunItem | null, locale: LocaleSlug) => {
  const params = item ? itemTooltipQuery(item) : '';
  return queryOptions({
    queryKey: ['wowhead', 'item', item?.item_id, params, locale],
    // Wowhead's tooltips: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: async (): Promise<ItemTooltip> => {
      const url = `${TOOLTIP}/${item!.item_id}?dataEnv=1&locale=${WOWHEAD_LOCALE[locale]}${params ? `&${params}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Wowhead item ${item!.item_id}: ${res.status}`);
      const { tooltip, name, icon } = (await res.json()) as {
        tooltip?: unknown;
        name?: unknown;
        icon?: unknown;
      };
      const raw = typeof tooltip === 'string' ? tooltip : '';
      return {
        html: raw ? wowheadTooltipHtml(raw) : null,
        name: typeof name === 'string' && name.trim() ? name : null,
        icon: typeof icon === 'string' ? (wowheadIconUrl(icon) ?? null) : null,
        embellishment: embellishmentSpell(raw),
      };
    },
    enabled: !!item?.item_id,
    staleTime: Infinity,
    retry: 1,
  });
};

/** The item's tooltip, name and embellishment; undefined while loading */
export const useItemTooltip = (item: MplusRunItem | null, locale: LocaleSlug) =>
  useQuery(itemTooltipOptions(item, locale));
