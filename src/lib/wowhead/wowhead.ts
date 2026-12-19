/**
 * Wowhead's tooltip API, the one client for every kind (spells: wowheadSpell.ts, worn gear:
 * wowheadItem.ts, items and achievements by id: wowheadTooltip.ts). It is open to other sites
 * (`Access-Control-Allow-Origin: *`) and answers in the site's language (`locale=<n>`):
 * `https://nether.wowhead.com/tooltip/<kind>/<id>` gives the name, the icon's name and the
 * tooltip's HTML; pictures are on Wowhead's image host.
 *
 * Asked by the browser alone, never through our server.
 */
import type { LocaleSlug } from '@/i18n/locales';
import { wowheadTooltipHtml } from './wowheadTooltipHtml';

const TOOLTIP = 'https://nether.wowhead.com/tooltip';
const ICONS = 'https://wow.zamimg.com/images/wow/icons/large';

/** Wowhead's language numbers (each checked against Ice Form, 198144, 2026-11-27) */
const WOWHEAD_LOCALE: Record<LocaleSlug, number> = {
  en: 0,
  ko: 1,
  fr: 2,
  de: 3,
  cn: 4,
  es: 6,
  ru: 7,
  pt: 8,
};

/** Icon names are file names (`ability_mage_iceform`); anything else is not used */
const ICON_NAME = /^[a-z0-9_-]+$/i;

/** The picture of a Wowhead icon name (56 px, `large`), or undefined for a bad name */
export const wowheadIconUrl = (icon: string): string | undefined =>
  ICON_NAME.test(icon) ? `${ICONS}/${icon.toLowerCase()}.jpg` : undefined;

export interface WowheadTooltip {
  /** The name in the asked language; null when Wowhead gives none */
  name: string | null;
  /** The tooltip, made safe by wowheadTooltipHtml; null when Wowhead gives none */
  html: string | null;
  /** The icon's picture; null when Wowhead gives none */
  icon: string | null;
}

/** Every Wowhead query: the browser's alone (api/useQuery.ts), kept for the whole visit */
export const WOWHEAD_QUERY = {
  meta: { ssr: false },
  staleTime: Infinity,
  gcTime: Infinity,
  retry: 1,
} as const;

/**
 * One tooltip. `raw` is the HTML as sent, to read facts from: never show it. Not aborted when
 * nobody waits any more (no `signal`): an answer is small and kept, so finishing it is cheaper
 * than asking again (aborting cancelled a request for every icon a pointer crossed).
 */
export async function fetchWowhead(
  kind: 'spell' | 'item' | 'achievement',
  id: number,
  locale: LocaleSlug,
  params = '',
): Promise<WowheadTooltip & { raw: string }> {
  const query = `dataEnv=1&locale=${WOWHEAD_LOCALE[locale]}${params && `&${params}`}`;
  const res = await fetch(`${TOOLTIP}/${kind}/${id}?${query}`);
  if (!res.ok) throw new Error(`Wowhead ${kind} ${id}: ${res.status}`);
  const { name, icon, tooltip } = (await res.json()) as Record<string, unknown>;
  const raw = typeof tooltip === 'string' ? tooltip : '';
  return {
    name: typeof name === 'string' && name.trim() ? name.trim() : null,
    html: raw ? wowheadTooltipHtml(raw) : null,
    icon: typeof icon === 'string' ? (wowheadIconUrl(icon) ?? null) : null,
    raw,
  };
}
