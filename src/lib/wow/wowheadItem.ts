/**
 * Item tooltips from Wowhead (the run page's gear; the user, 2026-11-30): the item as it was
 * worn, from its id and the parts Raider.io lists for it (bonus ids for the item level, the
 * track and the stats; its enchant and gems). Wowhead's tooltip API is open to other sites,
 * as for spells (wowheadSpell.ts), and answers in the site's language.
 *
 * Asked for when a card opens; one request an item, its bonuses and language; kept for the
 * visit, and not aborted once sent (see wowheadSpell.ts).
 */
import { useQuery } from '@tanstack/react-query';
import type { MplusRunItem } from '@/api/pve';
import type { LocaleSlug } from '@/i18n/locales';
import { WOWHEAD_LOCALE } from './wowheadSpell';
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

/** The item's tooltip, made safe (wowheadTooltipHtml); null when Wowhead gives none */
export function useItemTooltip(item: MplusRunItem | null, locale: LocaleSlug) {
  const params = item ? itemTooltipQuery(item) : '';
  return useQuery({
    queryKey: ['wowhead', 'item', item?.item_id, params, locale],
    queryFn: async () => {
      const url = `${TOOLTIP}/${item!.item_id}?dataEnv=1&locale=${WOWHEAD_LOCALE[locale]}${params ? `&${params}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Wowhead item ${item!.item_id}: ${res.status}`);
      const { tooltip } = (await res.json()) as { tooltip?: unknown };
      return typeof tooltip === 'string' ? wowheadTooltipHtml(tooltip) : null;
    },
    enabled: !!item?.item_id,
    staleTime: Infinity,
    retry: 1,
  });
}
