/**
 * An item's name and icon in the site's language: Soulseeker's (Blizzard's, many items in one
 * request: `api/itemsAndSpells.ts`), and Wowhead's only for what that has none of or could not
 * read. Wowhead's tooltips are asked for when a card opens (`wowheadItem.ts`,
 * `wowheadTooltip.ts`).
 */
import { itemRecordQuery } from '@/api/itemsAndSpells';
import { useQuery } from '@/api/useQuery';
import { useI18n } from '@/i18n/useI18n';
import { wowheadTooltipOptions } from './wowheadTooltip';

interface GameItem {
  name: string | null;
  icon: string | null;
}

/** Nulls while loading, and without an id */
export function useGameItem(id: number | null | undefined): GameItem {
  const { locale } = useI18n();
  const record = useQuery(itemRecordQuery(id, locale.code));
  const { name = null, iconUrl = null } = record.data ?? {};
  const lacking = record.isError || (record.isSuccess && !(name && iconUrl));
  const wowhead = useQuery(wowheadTooltipOptions('item', id, locale.slug, lacking)).data;
  return { name: name ?? wowhead?.name ?? null, icon: iconUrl ?? wowhead?.icon ?? null };
}

/** The name alone; nothing is asked in English, the language `english` is in */
export function useItemName(id: number | null | undefined, english: string): string {
  const { locale } = useI18n();
  return useGameItem(locale.slug === 'en' ? null : id).name ?? english;
}
