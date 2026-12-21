/**
 * Spell tooltips and names from Wowhead (the user's choice for PvP talents, 2026-11-27), in
 * the site's language: asked for when a card opens.
 *
 * Each spell is asked for once: rows sharing a talent share one query (one request per
 * spell and language), and the answer is kept between visits for 7 days (spellCache.ts),
 * so a page asks Wowhead only for talents it has not seen. The pictures themselves are
 * kept by the browser's own cache.
 */
import { useQuery } from '@/api/useQuery';
import type { LocaleSlug } from '@/i18n/locales';
import { readSpell, writeSpell, type CachedSpell } from './spellCache';
import { fetchWowhead, WOWHEAD_QUERY } from './wowhead';

async function fetchSpell(spellId: number, locale: LocaleSlug): Promise<CachedSpell> {
  const { icon, name, html } = await fetchWowhead('spell', spellId, locale);
  const spell = { icon, name, html };
  writeSpell(locale, spellId, spell);
  return spell;
}

/** A spell's icon, name and tooltip in the site's language; undefined while loading */
export function useSpellTooltip(spellId: number | null, locale: LocaleSlug) {
  return useQuery({
    ...WOWHEAD_QUERY,
    queryKey: ['wowhead', 'spell', spellId, locale],
    queryFn: () => fetchSpell(spellId!, locale),
    enabled: spellId != null,
    // Seen in the last 7 days: shown at once, and not asked for again (its staleTime)
    initialData: () => (spellId != null ? readSpell(locale, spellId) : undefined),
    initialDataUpdatedAt: () => (spellId != null ? readSpell(locale, spellId)?.at : undefined),
    // On a language change, keep the icon (the same in every language) while the new one loads
    placeholderData: (previous) => previous,
  });
}
