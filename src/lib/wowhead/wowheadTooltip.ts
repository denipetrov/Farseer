/**
 * Wowhead's tooltip of an achievement or an item by id alone (the season rewards' hover
 * cards; the user, 2026-12-08): what it asks, and what it awards. The same open API as the
 * spells and the worn gear (`nether.wowhead.com/tooltip/<kind>/<id>`, CORS open), in the
 * site's language; asked for when a card opens, and kept for the visit.
 */
import { useQuery } from '@tanstack/react-query';
import type { LocaleSlug } from '@/i18n/locales';
import { WOWHEAD_LOCALE, wowheadIconUrl } from './wowheadSpell';
import { wowheadTooltipHtml } from './wowheadTooltipHtml';

export type WowheadKind = 'achievement' | 'item';

export interface WowheadTooltip {
  /** The tooltip, made safe by wowheadTooltipHtml; null when Wowhead gives none */
  html: string | null;
  /** The icon's picture (an item's, for the gear tiles); null when Wowhead gives none */
  icon: string | null;
}

async function fetchTooltip(
  kind: WowheadKind,
  id: number,
  locale: LocaleSlug,
): Promise<WowheadTooltip> {
  const url = `https://nether.wowhead.com/tooltip/${kind}/${id}?dataEnv=1&locale=${WOWHEAD_LOCALE[locale]}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Wowhead ${kind} ${id}: ${res.status}`);
  const { tooltip, icon } = (await res.json()) as { tooltip?: unknown; icon?: unknown };
  return {
    html: typeof tooltip === 'string' && tooltip ? wowheadTooltipHtml(tooltip) : null,
    icon: typeof icon === 'string' ? (wowheadIconUrl(icon) ?? null) : null,
  };
}

/** The tooltip in the site's language; undefined while loading */
export const useWowheadTooltip = (kind: WowheadKind, id: number, locale: LocaleSlug) =>
  useQuery({
    queryKey: ['wowhead', kind, id, locale],
    queryFn: () => fetchTooltip(kind, id, locale),
    staleTime: Infinity,
    retry: 1,
  });
