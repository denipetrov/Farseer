/**
 * Wowhead's tooltip of an achievement or an item by id alone (the season rewards' hover
 * cards; the user, 2026-12-08): what it asks, and what it awards. In the site's language;
 * asked for when a card opens, and kept for the visit.
 */
import { queryOptions } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import type { LocaleSlug } from '@/i18n/locales';
import { fetchWowhead, WOWHEAD_QUERY } from './wowhead';

export type WowheadKind = 'achievement' | 'item';

export const wowheadTooltipOptions = (
  kind: WowheadKind,
  id: number | null | undefined,
  locale: LocaleSlug,
  enabled = true,
) =>
  queryOptions({
    ...WOWHEAD_QUERY,
    queryKey: ['wowhead', kind, id, locale],
    queryFn: () => fetchWowhead(kind, id!, locale),
    enabled: !!id && enabled,
  });

/** The tooltip in the site's language; undefined while loading */
export const useWowheadTooltip = (kind: WowheadKind, id: number, locale: LocaleSlug) =>
  useQuery(wowheadTooltipOptions(kind, id, locale));

/**
 * An achievement's name in the site's language (the season rewards; the user, 2026-12-10):
 * Wowhead's, else `english` (Soulseeker's, which is English: so in English nothing is asked).
 * The same request as the tooltip. An item's is `useItemName` (gameItem.ts).
 */
export function useAchievementName(
  id: number | null | undefined,
  english: string,
  locale: LocaleSlug,
): string {
  const named = useQuery(wowheadTooltipOptions('achievement', id, locale, locale !== 'en'));
  return (locale !== 'en' && named.data?.name) || english;
}
