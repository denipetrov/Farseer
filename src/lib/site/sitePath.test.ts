import { describe, expect, it } from 'vitest';
import { SECTIONS, canonicalFix, canonicalPath } from './sitePath';

const at = (path: string) => canonicalPath(path, 'de');

describe('canonical addresses: /<game>/<language>/…', () => {
  it('leaves canonical addresses and / alone', () => {
    expect(at('/')).toBeNull();
    expect(at('/retail/en/pvp')).toBeNull();
    expect(at('/retail/cn/pve/raids/x/hall-of-fame')).toBeNull();
    expect(at('/retail/en')).toBeNull();
  });

  it('leaves the login callback alone: its address is registered exactly', () => {
    expect(at('/auth/callback')).toBeNull();
  });

  it('puts Retail in front of old links that start with a language', () => {
    expect(at('/en/pvp/leaderboards/3v3')).toBe('/retail/en/pvp/leaderboards/3v3');
    expect(at('/ko/pve')).toBe('/retail/ko/pve');
  });

  it('puts Retail and the preferred language in front of bare paths', () => {
    expect(at('/pvp')).toBe('/retail/de/pvp');
    expect(at('/character/eu/draenor/x')).toBe('/retail/de/character/eu/draenor/x');
  });

  it('sends Forever to Retail while it is off', () => {
    expect(at('/forever/en/pvp')).toBe('/retail/en/pvp');
    expect(at('/forever')).toBe('/retail/de');
  });

  it('fixes the language spelling, or adds one when missing', () => {
    expect(at('/retail/de_DE/pvp')).toBe('/retail/de/pvp');
    expect(at('/retail/kr/pvp')).toBe('/retail/ko/pvp');
    expect(at('/retail')).toBe('/retail/de');
    expect(at('/retail/pvp')).toBe('/retail/de/pvp');
  });
});

describe('canonicalFix', () => {
  it('moves another spelling of a language for good', () => {
    expect(canonicalFix('/retail/kr/pvp', 'en')).toEqual({
      path: '/retail/ko/pvp',
      permanent: true,
    });
    expect(canonicalFix('/retail/de_DE/pve', 'en')).toEqual({
      path: '/retail/de/pve',
      permanent: true,
    });
  });

  it('keeps a move that depends on defaults or the visitor temporary', () => {
    expect(canonicalFix('/pvp', 'de')?.permanent).toBe(false);
    expect(canonicalFix('/en/pvp', 'de')?.permanent).toBe(false);
    expect(canonicalFix('/retail', 'de')?.permanent).toBe(false);
    expect(canonicalFix('/forever/en/pvp', 'de')?.permanent).toBe(false);
    expect(canonicalFix('/forever/kr/pvp', 'de')?.permanent).toBe(false);
  });

  it('leaves a canonical address alone', () => {
    expect(canonicalFix('/retail/en/pvp', 'de')).toBeNull();
  });
});

describe('addresses that lead nowhere', () => {
  it('are left to the 404, not moved: a section the site does not have', () => {
    // Search Console, 2026-12-28: Raider.io-shaped addresses on our domain
    expect(at('/characters/eu/blackrock/Rapster')).toBeNull();
    expect(at('/guilds/us/ragnaros/KAMELOTS Old Guard')).toBeNull();
    expect(at('/en/characters/eu/blackrock/Rapster')).toBeNull();
    expect(at('/retail/kr/nowhere')).toBeNull();
  });

  it('still moves a real section, and a bare game or language', () => {
    expect(at('/pvp/character/eu/blackrock/Rapster')).toBe(
      '/retail/de/pvp/character/eu/blackrock/Rapster',
    );
    expect(at('/en')).toBe('/retail/en');
  });

  it('knows every section the routes have', () => {
    const base = '/src/routes/$game/$locale/';
    const routes = Object.keys(import.meta.glob('/src/routes/$game/$locale/**/*.tsx'))
      .map((path) =>
        path
          .slice(base.length)
          .split('/')[0]!
          .replace(/\.tsx$/, ''),
      )
      .filter((name) => name !== 'index' && name !== 'route');
    expect([...SECTIONS].sort()).toEqual([...new Set(routes)].sort());
  });
});

describe('the address moved to', () => {
  it('is percent-encoded once: a Location header must be ASCII', () => {
    expect(at('/pvp/character/kr/azshara/라카힐')).toBe(
      '/retail/de/pvp/character/kr/azshara/%EB%9D%BC%EC%B9%B4%ED%9E%90',
    );
    expect(at('/pve/guild/eu/ravencrest/Swamp Animals')).toBe(
      '/retail/de/pve/guild/eu/ravencrest/Swamp%20Animals',
    );
    expect(at('/pve/guild/eu/ravencrest/Swamp%20Animals')).toBe(
      '/retail/de/pve/guild/eu/ravencrest/Swamp%20Animals',
    );
  });
});
