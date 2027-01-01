import { describe, expect, it } from 'vitest';
import { config } from '@/config';
import {
  pagePaths,
  parseSitemapPath,
  profilePath,
  robotsTxt,
  sitemapFiles,
  sitemapIndex,
  urlset,
} from './sitemap';

const site = config.siteUrl;

describe('pagePaths', () => {
  const paths = pagePaths([{ slug: 'nerubar-palace', bosses: ['ulgrax-the-devourer'] }]);

  it('lists the boards, every class and spec ladder, and every raid and boss', () => {
    expect(paths).toEqual(
      expect.arrayContaining([
        'pvp',
        'pve',
        'pvp/leaderboards/shuffle',
        'pvp/leaderboards/3v3/mage/all',
        'pvp/leaderboards/rbg/mage/fire',
        'pve/mythic-plus/specs/druid/all',
        'pve/mythic-plus/specs/druid/guardian',
        'pve/mythic-plus/roles/druid/melee',
        'pve/raids/nerubar-palace/bosses',
        'pve/raids/nerubar-palace/hall-of-fame',
        'pve/raids/nerubar-palace/bosses/ulgrax-the-devourer',
        'privacy',
      ]),
    );
  });

  it('leaves out duplicates, personal pages and redirects', () => {
    expect(paths).not.toContain('pve/news');
    expect(paths).not.toContain('pve/mythic-plus/roles/druid/all');
    expect(paths).not.toContain('pvp/favorites');
    expect(paths).not.toContain('pvp/compare');
    expect(paths).not.toContain('pvp/leaderboards');
    expect(paths.some((p) => p.includes('/lfg/'))).toBe(false);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('gives no role a class does not play', () => {
    expect(paths).not.toContain('pve/mythic-plus/roles/mage/tank');
  });
});

describe('profilePath', () => {
  it('encodes the realm and name', () => {
    expect(
      profilePath({ kind: 'pve/guild', region: 'us', realm: 'illidan', name: 'Melee Mechanics' }),
    ).toBe('pve/guild/us/illidan/Melee%20Mechanics');
  });
});

describe('urlset', () => {
  it('lists each page in its language with every language as an alternate', () => {
    const xml = urlset('retail', 'de', ['pvp/tier-list']);
    expect(xml).toContain(`<loc>${site}/retail/de/pvp/tier-list</loc>`);
    expect(xml).toContain(`hreflang="zh-CN" href="${site}/retail/cn/pvp/tier-list"`);
    expect(xml).toContain(`hreflang="x-default" href="${site}/retail/en/pvp/tier-list"`);
    expect(xml.match(/<xhtml:link /g)).toHaveLength(9);
  });

  it('escapes what XML must', () => {
    expect(urlset('retail', 'en', ["pvp/character/eu/a&b/O'x"])).toContain(
      `<loc>${site}/retail/en/pvp/character/eu/a&amp;b/O&apos;x</loc>`,
    );
  });
});

describe('the index and robots.txt', () => {
  it('lists two sitemaps per language of each open game', () => {
    expect(sitemapFiles()).toHaveLength(16);
    expect(sitemapIndex()).toContain(`<loc>${site}/sitemaps/retail/ko/profiles.xml</loc>`);
    expect(sitemapIndex()).not.toContain('/forever/');
  });

  it('points robots.txt at the index and keeps crawlers off the login return', () => {
    expect(robotsTxt()).toContain(`Sitemap: ${site}/sitemap.xml`);
    expect(robotsTxt()).toContain('Disallow: /auth/');
  });

  it('slows every crawler but the search engines down, keeping all off the login return', () => {
    const groups = robotsTxt().split('\n\n');
    // Google and Bing share one group, with no delay
    expect(groups[0]).toBe('User-agent: Googlebot\nUser-agent: bingbot\nDisallow: /auth/');
    // Everyone else: GPTBot, ClaudeBot and the rest fall to * and wait 5 s a page
    expect(groups.find((g) => g.startsWith('User-agent: *'))).toBe(
      'User-agent: *\nDisallow: /auth/\nCrawl-delay: 5',
    );
    expect(robotsTxt()).not.toContain('ClaudeBot');
  });

  it('accepts only real sitemap addresses', () => {
    expect(parseSitemapPath('/sitemaps/retail/cn/pages.xml')).toEqual({
      game: 'retail',
      lang: 'cn',
      kind: 'pages',
    });
    expect(parseSitemapPath('/sitemaps/retail/xx/pages.xml')).toBeNull();
    expect(parseSitemapPath('/sitemaps/forever/en/pages.xml')).toBeNull();
    expect(parseSitemapPath('/sitemaps/retail/en/other.xml')).toBeNull();
  });
});
