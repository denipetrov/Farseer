import { QueryClient } from '@tanstack/react-query';
import { beforeAll, describe, expect, it } from 'vitest';
import { mplusRunQuery } from '@/api/pve';
import { pvpCharacterQuery } from '@/api/pvp';
import { config } from '@/config';
import { loadMessages } from '@/i18n/messages';
import {
  mplusRoleHead,
  mplusRunHead,
  mplusSpecHead,
  pvpCharacterHead,
  pvpLadderSpecHead,
  pvpLadderHead,
} from './routeHeads';
import { pageHead, titleFromSlug, type HeadContext } from './seo';

const site = config.siteUrl;

const ctx = (
  pathname: string,
  params: Record<string, string>,
  queryClient = new QueryClient(),
): HeadContext => ({
  match: { pathname, context: { queryClient } },
  params: { game: 'retail', ...params },
});

type Head = Awaited<ReturnType<typeof pageHead>>;
const title = (head: Head) => head.meta.find((m) => 'title' in m) as { title: string };
const named = (head: Head, key: string) =>
  head.meta.find((m) => ('name' in m && m.name === key) || ('property' in m && m.property === key));
const link = (head: Head, rel: string, hrefLang?: string) =>
  head.links.find((l) => l.rel === rel && l.hrefLang === hrefLang)?.href;

beforeAll(() => loadMessages('de'));

describe('pageHead', () => {
  it('gives the title, description and Open Graph tags in the page language', () => {
    const head = pageHead(ctx('/retail/de/pvp/tier-list', { locale: 'de' }), 'pvpTierList');
    expect(title(head).title).toBe('PvP-Tierliste | Rankwarden');
    expect(named(head, 'description')).toMatchObject({
      content: expect.stringContaining('S bis D'),
    });
    expect(named(head, 'og:title')).toMatchObject({ content: 'PvP-Tierliste' });
    expect(named(head, 'og:locale')).toMatchObject({ content: 'de_DE' });
    expect(named(head, 'robots')).toBeUndefined();
  });

  it('makes the canonical address the path alone, on the site', () => {
    const head = pageHead(ctx('/retail/en/pvp/tier-list', { locale: 'en' }), 'pvpTierList');
    expect(link(head, 'canonical')).toBe(`${site}/retail/en/pvp/tier-list`);
    expect(named(head, 'og:url')).toMatchObject({ content: `${site}/retail/en/pvp/tier-list` });
  });

  it('links the page in every language, Chinese by script, English as the default', () => {
    const head = pageHead(ctx('/retail/en/pvp/tier-list', { locale: 'en' }), 'pvpTierList');
    expect(link(head, 'alternate', 'de')).toBe(`${site}/retail/de/pvp/tier-list`);
    expect(link(head, 'alternate', 'zh-CN')).toBe(`${site}/retail/cn/pvp/tier-list`);
    expect(link(head, 'alternate', 'x-default')).toBe(`${site}/retail/en/pvp/tier-list`);
    expect(head.links.filter((l) => l.rel === 'alternate')).toHaveLength(9);
  });

  it('encodes each path segment once', () => {
    const head = pageHead(
      ctx('/retail/en/pvp/character/eu/tarren-mill/M%C3%A6sk', { locale: 'en' }),
      'pvpTierList',
    );
    expect(link(head, 'canonical')).toBe(
      `${site}/retail/en/pvp/character/eu/tarren-mill/M%C3%A6sk`,
    );
  });

  it('points a duplicate page at the one it copies', () => {
    const head = pageHead(ctx('/retail/en/pve/news', { locale: 'en' }), 'news', {
      canonicalPath: 'pvp/news',
    });
    expect(link(head, 'canonical')).toBe(`${site}/retail/en/pvp/news`);
    expect(link(head, 'alternate', 'ko')).toBe(`${site}/retail/ko/pvp/news`);
  });

  it('keeps personal pages out of search results: a title and noindex only', () => {
    const head = pageHead(ctx('/retail/en/pvp/favorites', { locale: 'en' }), 'favorites', {
      noindex: true,
    });
    expect(head.meta).toEqual([
      { title: 'Favorites | Rankwarden' },
      { name: 'robots', content: 'noindex' },
    ]);
    expect(head.links).toEqual([]);
  });
});

describe('route heads', () => {
  it('names the bracket of a ladder', () => {
    const head = pvpLadderHead(
      ctx('/retail/en/pvp/leaderboards/shuffle', { locale: 'en', bracket: 'shuffle' }),
    );
    expect(title(head).title).toBe('Solo Shuffle Leaderboard | Rankwarden');
  });

  it('names a class, a role and a spec, the whole class for "all"', async () => {
    const role = await mplusRoleHead(
      ctx('/retail/en/pve/mythic-plus/roles/druid/melee', {
        locale: 'en',
        class: 'druid',
        role: 'melee',
      }),
    );
    expect(title(role).title).toBe('Druid Melee DPS Mythic+ Leaderboard | Rankwarden');
    const all = await mplusSpecHead(
      ctx('/retail/en/pve/mythic-plus/archives/specs/mage/all', {
        locale: 'en',
        class: 'mage',
        spec: 'all',
      }),
      true,
    );
    expect(title(all).title).toBe('Mythic+ Archives: Mage | Rankwarden');
  });

  it("takes a character's name from the page's query, else from the address", async () => {
    const params = { locale: 'en', region: 'eu', realm: 'tarren-mill', name: 'maesk' };
    const path = '/retail/en/pvp/character/eu/tarren-mill/maesk';
    const bare = await pvpCharacterHead(ctx(path, params));
    expect(title(bare).title).toBe('maesk-Tarren Mill (EU) PvP Profile | Rankwarden');

    const queryClient = new QueryClient();
    queryClient.setQueryData(pvpCharacterQuery('eu', 'tarren-mill', 'maesk', 'en_US').queryKey, {
      character: { name: 'Mæsk', realm: { id: 1, name: 'Tarren Mill', slug: 'tarren-mill' } },
    } as never);
    const named = await pvpCharacterHead(ctx(path, params, queryClient));
    expect(title(named).title).toBe('Mæsk-Tarren Mill (EU) PvP Profile | Rankwarden');
    expect(named.meta).toContainEqual({ property: 'og:type', content: 'profile' });
  });
  it("names a run's dungeon and level, else says only that it is a run", async () => {
    const params = { locale: 'en', runId: '42' };
    const path = '/retail/en/pve/mythic-plus/run/42';
    const bare = await mplusRunHead(ctx(path, params), 'season-tww-3');
    expect(title(bare).title).toBe('Mythic+ Run | Rankwarden');

    const queryClient = new QueryClient();
    queryClient.setQueryData(mplusRunQuery(42, 'season-tww-3').queryKey, {
      dungeon: { id: 1, name: 'Ara-Kara', slug: 'arakara-city-of-echoes' },
      mythic_level: 18,
    } as never);
    const named = await mplusRunHead(ctx(path, params, queryClient), 'season-tww-3');
    expect(title(named).title).toBe('Ara-Kara +18 Mythic+ Run | Rankwarden');
  });
});

describe('titleFromSlug', () => {
  it('capitalizes each word', () => {
    expect(titleFromSlug('tarren-mill')).toBe('Tarren Mill');
    expect(titleFromSlug('nerubar-palace')).toBe('Nerubar Palace');
  });
});

describe('structured data', () => {
  const ld = (head: Head) =>
    head.meta.flatMap((m) =>
      'script:ld+json' in m ? [m['script:ld+json'] as Record<string, unknown>] : [],
    );

  it("names the site and its logo on the modes' homes", () => {
    const types = ld(pageHead(ctx('/retail/en/pve', { locale: 'en' }), 'pveHome')).map(
      (d) => d['@type'],
    );
    expect(types).toEqual(['WebSite', 'Organization']);
  });

  it('gives a page under a mode its breadcrumb: the home, the parents, the page', async () => {
    const head = await pvpLadderSpecHead(
      ctx('/retail/en/pvp/leaderboards/shuffle/mage/fire', {
        locale: 'en',
        bracket: 'shuffle',
        class: 'mage',
        spec: 'fire',
      }),
    );
    const [crumbs] = ld(head);
    expect(crumbs).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { position: 1, name: 'PvP', item: `${site}/retail/en/pvp` },
        {
          position: 2,
          name: 'Solo Shuffle Leaderboard',
          item: `${site}/retail/en/pvp/leaderboards/shuffle`,
        },
        {
          position: 3,
          name: 'Fire Mage Solo Shuffle Leaderboard',
          item: `${site}/retail/en/pvp/leaderboards/shuffle/mage/fire`,
        },
      ],
    });
  });

  it('ends a duplicate page’s breadcrumb at the page it copies', () => {
    const head = pageHead(ctx('/retail/en/pve/news', { locale: 'en' }), 'news', {
      canonicalPath: 'pvp/news',
    });
    const items = ld(head)[0]!.itemListElement as { item: string }[];
    expect(items.at(-1)!.item).toBe(`${site}/retail/en/pvp/news`);
  });

  it('adds none to legal or noindex pages', () => {
    expect(ld(pageHead(ctx('/retail/en/privacy', { locale: 'en' }), 'privacy'))).toEqual([]);
    expect(
      ld(
        pageHead(ctx('/retail/en/pvp/favorites', { locale: 'en' }), 'favorites', { noindex: true }),
      ),
    ).toEqual([]);
  });
});
