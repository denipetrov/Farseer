/**
 * A page's head tags for search engines and link previews (route `head()`s, SEO step 2):
 *
 * - the title, `<page> | Rankwarden`, and the description, in the page's language
 *   (`meta.<page>.title` / `.description` in the message files);
 * - the canonical address: the page's path on `config.siteUrl`, without its search params
 *   (filters, regions and pages are views of one page);
 * - the same page in every language (`hreflang`, plus `x-default`: English);
 * - Open Graph and Twitter card tags, for link previews;
 * - `noindex` for pages that are personal or short-lived (account, favorites, listings):
 *   their title only.
 *
 * Titles that name something (a character, a guild, a spec) take it from the query the page
 * renders (`headQuery`): on the server it is awaited (through the shared cache, so the page
 * itself does not fetch it again); in the browser the cache's answer is used if there is
 * one, else the address's own words.
 */
import type { FetchQueryOptions, QueryClient, QueryKey } from '@tanstack/react-query';
import { config } from '@/config';
import { gameNamesQuery, type GameNamesResponse } from '@/api/gameNames';
import { loadQuery, SERVER_WAIT_MS } from '@/api/useQuery';
import {
  DEFAULT_LOCALE,
  LOCALES,
  localeBySlug,
  resolveLocaleSlug,
  type Locale,
  type LocaleSlug,
} from '@/i18n/locales';
import en from '@/i18n/messages/en.json';
import { translator, type MessageKey, type MessageParams, type Translate } from '@/i18n/messages';
import { resolveClass } from '@/lib/wow/classes';
import { resolveSpec } from '@/lib/wow/specs';

export const SITE_NAME = 'Rankwarden';

/** Each language's `hreflang`: the language alone (the text serves every country), Chinese by script */
export const HREFLANG: Readonly<Record<LocaleSlug, string>> = {
  en: 'en',
  es: 'es',
  pt: 'pt',
  fr: 'fr',
  de: 'de',
  ru: 'ru',
  ko: 'ko',
  cn: 'zh-CN',
};

/** A page with head text: `meta.<page>.title` in the message files */
export type MetaPage = {
  [K in MessageKey]: K extends `meta.${infer P}.title` ? P : never;
}[MessageKey];

/** What a route's `head()` is given, as far as these helpers read it */
export interface HeadContext {
  match: { pathname: string; context: unknown };
  params: Record<string, string | undefined>;
}

type MetaTag =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  // JSON-LD, rendered by `HeadContent` as an escaped script; `name?: never` only lets it pass
  // as a meta tag's props, which is how `head()` is typed
  | { 'script:ld+json': Record<string, unknown>; name?: never };
type LinkTag = { rel: string; href: string; hrefLang?: string };

export interface PageOptions {
  /** The title's and description's `{placeholders}` */
  params?: MessageParams;
  /** Personal or short-lived: kept out of search results */
  noindex?: boolean;
  /**
   * The canonical path after `/<game>/<lang>/`, when another page has the same content
   * (`pvp/news` for PvE's News)
   */
  canonicalPath?: string;
  /** Open Graph type: `profile` for a character */
  type?: 'website' | 'profile';
  /**
   * The pages between the mode's home and this one in its breadcrumb (a spec ladder's
   * bracket ladder); the home and the page itself are added
   */
  crumbs?: Crumb[];
}

/** A page in a breadcrumb: its name, and its path after `/<game>/<lang>/` */
export interface Crumb {
  name: string;
  path: string;
}

/** The site's logo for structured data (Google asks for 112 px or more) */
const LOGO_PATH = '/apple-touch-icon.png';

/** The page's language, from the address */
export const headLocale = (ctx: HeadContext): Locale =>
  localeBySlug(resolveLocaleSlug(ctx.params.locale) ?? DEFAULT_LOCALE.slug);

/** The front end's text in the page's language (loaded by the `$locale` route's loader) */
export const headT = (ctx: HeadContext): Translate => translator(headLocale(ctx).slug);

const encodeSegment = (segment: string) => {
  try {
    return encodeURIComponent(decodeURIComponent(segment));
  } catch {
    return encodeURIComponent(segment);
  }
};

/** The page's absolute address in a language: `<site>/<game>/<lang>/<rest>` */
function addressIn(ctx: HeadContext, slug: LocaleSlug, canonicalPath?: string): string {
  const [game = '', , ...rest] = ctx.match.pathname.split('/').filter(Boolean);
  const tail = canonicalPath ?? rest.map(encodeSegment).join('/');
  return `${config.siteUrl}/${encodeSegment(game)}/${slug}${tail ? `/${tail}` : ''}`;
}

/** The head tags of a page (see the module's comment) */
export function pageHead(
  ctx: HeadContext,
  page: MetaPage,
  { params, noindex = false, canonicalPath, type = 'website', crumbs = [] }: PageOptions = {},
): { meta: MetaTag[]; links: LinkTag[] } {
  const locale = headLocale(ctx);
  const t = translator(locale.slug);
  const title = t(`meta.${page}.title` as MessageKey, params);
  const fullTitle = `${title} | ${SITE_NAME}`;
  if (noindex) {
    return { meta: [{ title: fullTitle }, { name: 'robots', content: 'noindex' }], links: [] };
  }

  const descriptionKey = `meta.${page}.description`;
  const description = descriptionKey in en ? t(descriptionKey as MessageKey, params) : undefined;
  const canonical = addressIn(ctx, locale.slug, canonicalPath);
  const meta: MetaTag[] = [
    { title: fullTitle },
    ...(description ? [{ name: 'description', content: description }] : []),
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:type', content: type },
    { property: 'og:title', content: title },
    ...(description ? [{ property: 'og:description', content: description }] : []),
    { property: 'og:url', content: canonical },
    { property: 'og:locale', content: locale.code },
    ...LOCALES.filter((l) => l.slug !== locale.slug).map((l) => ({
      property: 'og:locale:alternate',
      content: l.code,
    })),
    { name: 'twitter:card', content: 'summary' },
    ...structuredData(ctx, locale, page, title, crumbs, canonicalPath),
  ];
  const links: LinkTag[] = [
    { rel: 'canonical', href: canonical },
    ...LOCALES.map((l) => ({
      rel: 'alternate',
      hrefLang: HREFLANG[l.slug],
      href: addressIn(ctx, l.slug, canonicalPath),
    })),
    {
      rel: 'alternate',
      hrefLang: 'x-default',
      href: addressIn(ctx, DEFAULT_LOCALE.slug, canonicalPath),
    },
  ];
  return { meta, links };
}

/**
 * The page's JSON-LD: the site's name and logo on the modes' homes (`WebSite`,
 * `Organization`); a `BreadcrumbList` on the pages under them (the mode's home, `crumbs`,
 * the page). Nothing about characters or guilds: Google's profile markup is for real people
 * and organizations, not game characters.
 */
function structuredData(
  ctx: HeadContext,
  locale: Locale,
  page: MetaPage,
  title: string,
  crumbs: readonly Crumb[],
  canonicalPath: string | undefined,
): MetaTag[] {
  const [game = '', , mode, ...rest] = ctx.match.pathname.split('/').filter(Boolean);
  if (mode !== 'pvp' && mode !== 'pve') return [];
  const at = (path: string) => `${config.siteUrl}/${encodeSegment(game)}/${locale.slug}/${path}`;
  if (page === 'pvpHome' || page === 'pveHome') {
    return [
      {
        'script:ld+json': {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${config.siteUrl}/`,
          inLanguage: locale.htmlLang,
        },
      },
      {
        'script:ld+json': {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: SITE_NAME,
          url: `${config.siteUrl}/`,
          logo: `${config.siteUrl}${LOGO_PATH}`,
        },
      },
    ];
  }
  if (!rest.length) return [];
  const t = translator(locale.slug);
  const trail: Crumb[] = [
    { name: t(`account.${mode}`), path: mode },
    ...crumbs,
    { name: title, path: canonicalPath ?? [mode, ...rest].map(encodeSegment).join('/') },
  ];
  return [
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          item: at(c.path),
        })),
      },
    },
  ];
}

/**
 * A query's answer for a page's title: on the server awaited (at most `SERVER_WAIT_MS`,
 * through the shared cache, into the request's cache the page renders from); in the
 * browser, the cache's answer if any. Undefined when there is none (the title then uses the
 * address's words).
 */
export async function headQuery<T, TKey extends QueryKey>(
  ctx: HeadContext,
  options: FetchQueryOptions<T, Error, T, TKey>,
): Promise<T | undefined> {
  const queryClient = (ctx.match.context as { queryClient?: QueryClient }).queryClient;
  if (!queryClient) return undefined;
  if (!import.meta.env.SSR) return queryClient.getQueryData<T>(options.queryKey);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((done) => {
    timer = setTimeout(() => done(undefined), SERVER_WAIT_MS);
  });
  try {
    return await Promise.race([loadQuery(queryClient, options).catch(() => undefined), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The game's names in the page's language (`/i18n/names`), when available */
export const headNames = (ctx: HeadContext): Promise<GameNamesResponse | undefined> =>
  headQuery(ctx, gameNamesQuery(headLocale(ctx).code));

/** A class's name in the page's language, from its slug; the slug when unknown */
export function className(names: GameNamesResponse | undefined, slug: string): string {
  const cls = resolveClass(slug);
  if (!cls) return slug;
  return names?.classes[String(cls.id)] || cls.name;
}

/** A spec's name in the page's language, from its and its class's slugs */
export function specName(
  names: GameNamesResponse | undefined,
  classSlug: string,
  slug: string,
): string {
  const spec = resolveSpec(slug, classSlug);
  if (!spec) return slug;
  return names?.specs[String(spec.id)] || spec.name;
}

/** A name from its slug, for when the name itself is not at hand: `tarren-mill` → `Tarren Mill` */
export const titleFromSlug = (slug: string): string =>
  slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

/** A region for a title: `eu` → `EU` */
export const regionCode = (region: string): string => region.toUpperCase();
