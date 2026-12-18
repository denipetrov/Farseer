/**
 * Wowhead's tooltip of an achievement or an item by id alone (the season rewards' hover
 * cards; the user, 2026-12-08): what it asks, and what it awards. The same open API as the
 * spells and the worn gear (`nether.wowhead.com/tooltip/<kind>/<id>`, CORS open), in the
 * site's language; asked for when a card opens, and kept for the visit. Its `name` names the
 * rewards in the site's language (the user, 2026-12-10: Soulseeker's names are English).
 */
import { useQuery } from '@/api/useQuery';
import type { LocaleSlug } from '@/i18n/locales';
import { WOWHEAD_LOCALE, wowheadIconUrl } from './wowheadSpell';
import { wowheadTooltipHtml } from './wowheadTooltipHtml';

export type WowheadKind = 'achievement' | 'item';

export interface WowheadTooltip {
  /** The name in the asked language ("Ensemble : armure de guerrier…"); null when Wowhead gives none */
  name: string | null;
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
  const { name, tooltip, icon } = (await res.json()) as {
    name?: unknown;
    tooltip?: unknown;
    icon?: unknown;
  };
  return {
    name: typeof name === 'string' && name.trim() ? name.trim() : null,
    html: typeof tooltip === 'string' && tooltip ? wowheadTooltipHtml(tooltip) : null,
    icon: typeof icon === 'string' ? (wowheadIconUrl(icon) ?? null) : null,
  };
}

/** The tooltip in the site's language; undefined while loading */
export const useWowheadTooltip = (kind: WowheadKind, id: number, locale: LocaleSlug) =>
  useQuery({
    queryKey: ['wowhead', kind, id, locale],
    // Wowhead's tooltips: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: () => fetchTooltip(kind, id, locale),
    staleTime: Infinity,
    retry: 1,
  });

/**
 * An achievement's or item's name in the site's language (the season rewards; the user,
 * 2026-12-10): Wowhead's, else `english` (Soulseeker's, which is English: so in English
 * nothing is asked). The same request as the tooltip and icon, so one fetch serves all three.
 */
export function useWowheadName(
  kind: WowheadKind,
  id: number | null | undefined,
  english: string,
  locale: LocaleSlug,
): string {
  const named = useQuery({
    queryKey: ['wowhead', kind, id, locale],
    // Wowhead's tooltips: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: () => fetchTooltip(kind, id!, locale),
    staleTime: Infinity,
    retry: 1,
    enabled: !!id && locale !== 'en',
  });
  return (locale !== 'en' && named.data?.name) || english;
}
