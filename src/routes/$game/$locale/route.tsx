import { loadQuery } from '@/api/useQuery';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';
import { expansionsQuery } from '@/api/gameData';
import { gameNamesQuery } from '@/api/gameNames';
import { DEFAULT_LOCALE, localeBySlug, resolveLocaleSlug } from '@/i18n/locales';
import { loadMessages } from '@/i18n/messages';
import { scriptFontLinks } from '@/lib/site/scriptFonts';
import { loadGameData } from '@/lib/wow/gameData';
import { usePreferences } from '@/preferences/PreferencesProvider';

/**
 * Every page lives under its game and language: `/retail/en/pvp`, `/retail/de/pve/…`.
 *
 * - Addresses are made canonical by the root route before this runs (`canonicalPath`: a
 *   missing game or language, another spelling of a language, a game not open yet).
 * - Before rendering, the language's own text is loaded (no flash of English); its game
 *   names (`/i18n/names`) are fetched in the background, English until they arrive.
 * - The game's lists (classes, specs, hero talent trees, races: Soulseeker's, Blizzard's) are
 *   read once a visit before anything else, here in `beforeLoad`, ahead of the class and spec
 *   addresses' checks (`loadGameData`); the expansions' names come with the language's text.
 * - The URL's language is remembered (`<html lang>` follows it: `__root.tsx`).
 */
export const Route = createFileRoute('/$game/$locale')({
  beforeLoad: async ({ params, context }) => {
    // The root route has made the address canonical already
    const slug = resolveLocaleSlug(params.locale) ?? DEFAULT_LOCALE.slug;
    await loadGameData(context.queryClient);
    return { locale: localeBySlug(slug) };
  },
  loader: async ({ context }) => {
    void loadQuery(context.queryClient, gameNamesQuery(context.locale.code)).catch(() => null);
    await Promise.all([
      loadMessages(context.locale.slug),
      // Names the menus' and filters' expansions: without them, their logos alone
      loadQuery(context.queryClient, expansionsQuery(context.locale.code), {
        ensure: true,
      }).catch(() => null),
    ]);
  },
  head: ({ params }) => ({
    links: scriptFontLinks(resolveLocaleSlug(params.locale) ?? DEFAULT_LOCALE.slug),
  }),
  component: LocaleLayout,
});

function LocaleLayout() {
  const { locale } = Route.useRouteContext();
  const { preferences, setPreference } = usePreferences();

  // `<html lang>` follows the URL in the document itself (`__root.tsx`)
  useEffect(() => {
    if (preferences.locale !== locale.slug) setPreference('locale', locale.slug);
  }, [locale, preferences.locale, setPreference]);

  return <Outlet />;
}
