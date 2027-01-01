/**
 * `robots.txt` and the sitemaps (SEO, 2026-12-18): which pages search engines are told about,
 * and how. Served by the server (`server/sitemap.ts`); this module only builds the text.
 *
 * - `/sitemap.xml`: the index, two sitemaps per language and game.
 * - `/sitemaps/<game>/<lang>/pages.xml`: every indexable page that is not a profile: the
 *   homes, boards, stats, tier lists, every class's and spec's ladder and board, every raid's
 *   and boss's rankings, legal pages.
 * - `/sitemaps/<game>/<lang>/profiles.xml`: the characters and guilds at the top of the
 *   boards (the rest are found through links).
 *
 * Each address lists its page in every language (`xhtml:link` alternates, as the pages'
 * own `hreflang`). Left out: `noindex` pages, redirects, PvE News (its canonical is PvP's),
 * a class's `roles/<class>/all` (the same as `specs/<class>/all`), finished seasons'
 * class, role and spec boards (thin; reached through the archive pages), and search params.
 */
import { PVP_BRACKETS } from '@/api/pvp';
import { config } from '@/config';
import { LOCALES, type LocaleSlug } from '@/i18n/locales';
import { allClasses } from '@/lib/wow/classes';
import { classRoleKinds, roleSlug } from '@/lib/wow/roles';
import { allSpecs } from '@/lib/wow/specs';
import { GAMES } from './games';
import { HREFLANG } from './seo';

/** A raid and its bosses' slugs, for their pages */
export interface SitemapRaid {
  slug: string;
  bosses: readonly string[];
}

/** A profile's address parts */
export interface SitemapProfile {
  kind: 'pvp/character' | 'pve/character' | 'pve/guild';
  region: string;
  realm: string;
  name: string;
}

const STATIC_PAGES = [
  'pvp',
  'pvp/stats/cutoffs',
  'pvp/stats/representation',
  'pvp/stats/hero-talents',
  'pvp/tier-list',
  'pvp/fotm',
  'pvp/seasons',
  'pvp/archives',
  'pvp/news',
  'pvp/lfg',
  'pve',
  'pve/mythic-plus/characters',
  'pve/mythic-plus/runs',
  'pve/mythic-plus/archives/characters',
  'pve/mythic-plus/archives/runs',
  'pve/mythic-plus/archives/stats/compositions',
  'pve/mythic-plus/archives/stats/cutoffs',
  'pve/mythic-plus/archives/stats/representation',
  'pve/stats/mythic-plus/representation',
  'pve/stats/mythic-plus/compositions',
  'pve/stats/mythic-plus/cutoffs',
  'pve/tier-list',
  'pve/seasons',
  'pve/lfg',
  'privacy',
  'terms',
];

/** Every page of `pages.xml`, as the path after `/<game>/<lang>/` */
export function pagePaths(raids: readonly SitemapRaid[]): string[] {
  const classes = allClasses();
  const specs = allSpecs();
  const classBoards = classes.flatMap((c) => [
    `${c.slug}/all`,
    ...specs.filter((s) => s.classSlug === c.slug).map((s) => `${c.slug}/${s.slug}`),
  ]);
  return [
    ...STATIC_PAGES,
    ...PVP_BRACKETS.flatMap((b) => [
      `pvp/leaderboards/${b}`,
      ...classBoards.map((p) => `pvp/leaderboards/${b}/${p}`),
    ]),
    ...classBoards.map((p) => `pve/mythic-plus/specs/${p}`),
    ...classes.flatMap((c) =>
      classRoleKinds(c.slug).map((k) => `pve/mythic-plus/roles/${c.slug}/${roleSlug(k)}`),
    ),
    ...raids.flatMap((r) => [
      `pve/raids/${r.slug}/bosses`,
      `pve/raids/${r.slug}/hall-of-fame`,
      ...r.bosses.map((b) => `pve/raids/${r.slug}/bosses/${b}`),
    ]),
  ];
}

/** A profile's path after `/<game>/<lang>/` (each part encoded) */
export const profilePath = (p: SitemapProfile): string =>
  [p.kind, p.region, p.realm, p.name].map((s, i) => (i ? encodeURIComponent(s) : s)).join('/');

/** The games with pages (Forever redirects to Retail until it opens) */
const sitemapGames = (): string[] => GAMES.filter((g) => g.enabled).map((g) => g.slug);

const escapeXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const address = (game: string, lang: string, path: string) =>
  `${config.siteUrl}/${game}/${lang}/${path}`;

/** A sitemap of `paths` in one language, each with its page in every language */
export function urlset(game: string, lang: LocaleSlug, paths: readonly string[]): string {
  const urls = paths.map((path) => {
    const links = [
      ...LOCALES.map((l) => [HREFLANG[l.slug], address(game, l.slug, path)] as const),
      ['x-default', address(game, 'en', path)] as const,
    ].map(
      ([hreflang, href]) =>
        `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(href)}"/>`,
    );
    return `<url><loc>${escapeXml(address(game, lang, path))}</loc>${links.join('')}</url>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  );
}

/** The sitemaps' own addresses, for the index */
export const sitemapFiles = (): string[] =>
  sitemapGames().flatMap((game) =>
    LOCALES.flatMap((l) =>
      ['pages', 'profiles'].map((kind) => `/sitemaps/${game}/${l.slug}/${kind}.xml`),
    ),
  );

/** `/sitemap.xml` */
export const sitemapIndex = (): string =>
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  sitemapFiles()
    .map((f) => `<sitemap><loc>${escapeXml(config.siteUrl + f)}</loc></sitemap>`)
    .join('\n') +
  '\n</sitemapindex>\n';

/**
 * Seconds every crawler but the search engines is asked to wait between pages.
 *
 * Crawlers are most of the site's traffic, and a character page costs a server render here and
 * about 13 Blizzard requests in Soulseeker. On 26 Dec 2026 ClaudeBot alone read ~370 pages a
 * minute until the pods ran out of heap; on 1 Jan 2027 GPTBot (~42 a minute), ClaudeBot (~29,
 * under a 2 s delay), Reflectionbot and MJ12bot were 97% of requests, kept Farseer and Soulseeker
 * scaled out, and filled both nodes' memory until a Farseer pod was evicted. 5 s is 12 pages a
 * minute per crawler: the whole site still within weeks, without the cluster growing for them.
 */
export const CRAWL_DELAY_SECONDS = 5;

/**
 * Search engines, left without a delay so indexing is not slowed: Google ignores `Crawl-delay`
 * anyway, Bing honours it. Their traffic is small (~5 pages a minute).
 */
export const UNDELAYED_CRAWLERS = ['Googlebot', 'bingbot'] as const;

/**
 * `/robots.txt`: everything but the login's return, and where the sitemaps are. A crawler reads
 * only the most specific group naming it, so each group repeats the Disallow; every crawler not
 * named (GPTBot, ClaudeBot, Reflectionbot, MJ12bot, ...) falls to `*` and its delay.
 */
export const robotsTxt = (): string =>
  [
    ...UNDELAYED_CRAWLERS.map((agent) => `User-agent: ${agent}`),
    'Disallow: /auth/',
    '',
    'User-agent: *',
    'Disallow: /auth/',
    `Crawl-delay: ${CRAWL_DELAY_SECONDS}`,
    '',
    `Sitemap: ${config.siteUrl}/sitemap.xml`,
    '',
  ].join('\n');

/** `/sitemaps/<game>/<lang>/<kind>.xml` → its parts; null for any other path */
export function parseSitemapPath(
  pathname: string,
): { game: string; lang: LocaleSlug; kind: 'pages' | 'profiles' } | null {
  const m = /^\/sitemaps\/([a-z]+)\/([a-z]+)\/(pages|profiles)\.xml$/.exec(pathname);
  if (!m) return null;
  const [, game, lang, kind] = m;
  if (!sitemapGames().includes(game!)) return null;
  if (!LOCALES.some((l) => l.slug === lang)) return null;
  return { game: game!, lang: lang as LocaleSlug, kind: kind as 'pages' | 'profiles' };
}
