import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  redirect,
  Scripts,
  ScriptOnce,
  useMatch,
  useParams,
} from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { config } from '@/config';
import { usePveCatalogue } from '@/api/pve';
import { usePvpSeasons } from '@/api/pvp';
import { AppLayout } from '@/components/layout/AppLayout/AppLayout';
import { Page, PageTitle, Muted } from '@/components/pages/Page/Page';
import { DEFAULT_LOCALE, localeBySlug, resolveLocaleSlug } from '@/i18n/locales';
import { preferredLocale } from '@/i18n/preferredLocale';
import { useI18n } from '@/i18n/useI18n';
import { liveClassColorCss, SHEET_ID } from '@/lib/wow/classColors';
import { canonicalFix } from '@/lib/site/sitePath';
import { drawVisitSeed } from '@/lib/site/visitSeed';
import { SERVER_TIME_ZONE } from '@/lib/ui/clock';
import { PreferencesProvider } from '@/preferences/PreferencesProvider';
import { defaultPreferences } from '@/preferences/storage';
import { visitor } from '@/preferences/visitor';
import { useGameMode } from '@/preferences/useGameMode';
// Site-wide CSS, in order: tokens (custom properties), global rules, game colours, icon sizing
import tokensCss from '@/styles/tokens.css?url';
import globalCss from '@/styles/global.css?url';
import gameColorsCss from '@/styles/gameColors.css?url';
import iconOpticsCss from '@/styles/iconOptics.css?url';

export interface RouterContext {
  queryClient: QueryClient;
}

const Devtools = import.meta.env.DEV
  ? lazy(async () => {
      const [{ TanStackRouterDevtools }, { ReactQueryDevtools }] = await Promise.all([
        import('@tanstack/react-router-devtools'),
        import('@tanstack/react-query-devtools'),
      ]);
      return {
        default: () => (
          <>
            {/* Bottom left, beside React Query's button: bottom right is the back-to-top button */}
            <TanStackRouterDevtools
              position="bottom-left"
              toggleButtonProps={{ style: { left: '84px' } }}
            />
            <ReactQueryDevtools buttonPosition="bottom-left" />
          </>
        ),
      };
    })
  : () => null;

export const Route = createRootRouteWithContext<RouterContext>()({
  /**
   * Every page lives under its game and language: `/retail/en/pvp/…`. Any other address (an
   * old `/en/pvp/…` link, `/pvp`, `/forever/…` while Forever is off, `/retail/de_DE/…`) is
   * redirected to its canonical form (`canonicalFix`). Here, not in a child route: a path
   * that matches no route would never reach a child's checks. `/` is the index route's own.
   */
  beforeLoad: async ({ location }) => {
    const fix = canonicalFix(location.pathname, preferredLocale(await visitor()));
    if (fix) {
      throw redirect({
        href: `${fix.path}${location.searchStr}`,
        replace: true,
        // A language's other spelling moved for good; the rest depends on defaults (307)
        statusCode: fix.permanent ? 308 : 307,
      });
    }
  },
  /**
   * The visit's seed (`visitSeed.ts`), the server's clock (`clock.ts`) and the preferences it
   * rendered with (the cookie's, `PreferencesProvider`): set by the server, carried to the
   * browser with the page, and kept for the whole visit (never reloaded)
   */
  loader: async () => ({
    preferences: (await visitor()).preferences,
    visitSeed: drawVisitSeed(),
    // The clock and zone the page is drawn with until it hydrates (`lib/ui/clock.ts`)
    renderedAt: Date.now(),
    timeZone: SERVER_TIME_ZONE,
  }),
  staleTime: Infinity,
  shouldReload: false,
  head: () => ({
    meta: [
      { charSet: 'UTF-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { name: 'color-scheme', content: 'dark' },
      // AdSense site ownership. The ad and analytics scripts load from src/lib/google.
      ...(config.adsenseClientId
        ? [{ name: 'google-adsense-account', content: config.adsenseClientId }]
        : []),
      { title: 'Rankwarden' },
    ],
    links: [
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'stylesheet', href: tokensCss },
      { rel: 'stylesheet', href: globalCss },
      { rel: 'stylesheet', href: gameColorsCss },
      { rel: 'stylesheet', href: iconOpticsCss },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
  errorComponent: ({ error }) => <ErrorPage error={error} />,
});

/**
 * The browser's runtime config, as the server read it (`config.ts`): set before the app's
 * scripts run, so the browser renders exactly what the server did. `<` is escaped so no value
 * can close the script.
 */
const CONFIG_SCRIPT = `window.__FARSEER_CONFIG__=${JSON.stringify(config).replace(/</g, '\\u003c')};`;

/**
 * The saved faction, applied before first paint: the server already renders the cookie's, so
 * this only matters for a visitor whose cookie is not written yet (it is on their first page)
 */
const FACTION_SCRIPT = `try{var f=JSON.parse(localStorage.getItem('farseer:preferences')||'{}').faction;document.documentElement.dataset.faction=f==='alliance'?'alliance':'horde'}catch(e){document.documentElement.dataset.faction='horde'}`;

/**
 * The HTML document, rendered by the server for every page. `lang` follows the URL's
 * language, `data-faction` the preferences cookie; the faction script and
 * `PreferencesProvider` may change it in the browser, so React is told not to mind.
 */
function RootDocument({ children }: { children: ReactNode }) {
  const { locale } = useParams({ strict: false });
  const lang = localeBySlug(resolveLocaleSlug(locale) ?? DEFAULT_LOCALE.slug).htmlLang;
  const preferences =
    useMatch({ from: '__root__', shouldThrow: false })?.loaderData?.preferences ??
    defaultPreferences;
  // Colours of classes added since the last deploy (the lists are in use before any render)
  const classColors = liveClassColorCss();
  return (
    <html lang={lang} data-faction={preferences.faction} suppressHydrationWarning>
      <head>
        <HeadContent />
        {classColors && <style id={SHEET_ID} dangerouslySetInnerHTML={{ __html: classColors }} />}
        <ScriptOnce>{CONFIG_SCRIPT}</ScriptOnce>
        <ScriptOnce>{FACTION_SCRIPT}</ScriptOnce>
      </head>
      <body>
        {/* A column: header, content, footer (global.css) */}
        <div id="root">
          <PreferencesProvider initial={preferences}>{children}</PreferencesProvider>
        </div>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  const { t } = useI18n();
  return (
    <Page>
      <PageTitle>{t('page.notFound.title')}</PageTitle>
      <Muted>{t('page.notFound.text')}</Muted>
    </Page>
  );
}

function ErrorPage({ error }: { error: unknown }) {
  const { t } = useI18n();
  return (
    <Page>
      <PageTitle>{t('page.error.title')}</PageTitle>
      <Muted>{error instanceof Error ? error.message : String(error)}</Muted>
    </Page>
  );
}

function RootLayout() {
  const [mode] = useGameMode();
  // Raids and Mythic+ seasons: needed across the PvE side (menu, pages), fetched on entering it
  usePveCatalogue(mode === 'pve');
  // PvP seasons (names, dates, title cutoffs): fetched on entering the PvP side
  usePvpSeasons(mode === 'pvp');
  return (
    <>
      <AppLayout>
        <Outlet />
      </AppLayout>
      <Suspense>
        <Devtools />
      </Suspense>
    </>
  );
}
