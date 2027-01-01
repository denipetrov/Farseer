import { resolveLocaleSlug, type LocaleSlug } from '@/i18n/locales';
import { DEFAULT_GAME, isGameEnabled, isGameSlug } from './games';

/**
 * The canonical form of an address: `/<game>/<language>/…` (the user's choice, 2026-11-26).
 * Null when it already is one, or for `/` (the index route opens the home).
 *
 * - `/en/pvp/…` (an old link, from before the game) → `/retail/en/pvp/…`
 * - `/pvp/…`, `/character/…` (no game, no language) → `/retail/<preferred>/pvp/…`
 * - `/forever/en/…` while Forever is off → `/retail/en/…`
 * - `/retail/de_DE/…`, `/retail/kr/…` (another spelling of a language) → its slug
 * - `/retail` alone, or `/retail/pvp/…` (no language) → the preferred one put in
 *
 * `preferred` is the language to use when the address names none.
 *
 * `/auth/…` (the Battle.net login's callback) is left alone: its address is registered with
 * Soulseeker exactly, so it can't carry a game or a language.
 *
 * Only an address that would lead somewhere is moved: one whose section (after the game and
 * language) the site has (`SECTIONS`). Any other is left to the router's 404, at once
 * (Search Console, 2026-12-28: Raider.io-shaped `/characters/kr/azshara/<name>` addresses,
 * found somewhere, were sent to a `/retail/en/characters/…` that does not exist).
 */
export const canonicalPath = (pathname: string, preferred: LocaleSlug): string | null =>
  canonicalFix(pathname, preferred)?.path ?? null;

/**
 * `canonicalPath`, and whether the move is permanent (a redirect search engines may follow
 * for good: 308). Only another spelling of a language is: a game or a language put in
 * depends on the defaults and the visitor's preference, and Forever's redirect ends when it
 * opens (307).
 */
/**
 * The site's sections: the folders and pages under `src/routes/$game/$locale/` (a test checks
 * the two agree)
 */
export const SECTIONS: ReadonlySet<string> = new Set([
  'account',
  'character',
  'guild',
  'privacy',
  'pve',
  'pvp',
  'terms',
]);

/**
 * A path segment percent-encoded once: the redirect's `Location` header must be ASCII (a
 * Korean or Chinese name sent raw failed the whole answer with a 500). An already encoded one
 * (`Swamp%20Animals`) is decoded first, so it is not encoded twice.
 */
function encodeSegment(segment: string): string {
  try {
    return encodeURIComponent(decodeURIComponent(segment));
  } catch {
    return encodeURIComponent(segment);
  }
}

export function canonicalFix(
  pathname: string,
  preferred: LocaleSlug,
): { path: string; permanent: boolean } | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0 || segments[0] === 'auth') return null;

  let [first, ...rest] = segments as [string, ...string[]];
  let changed = false;
  let permanent = true;

  if (isGameSlug(first)) {
    if (!isGameEnabled(first)) {
      first = DEFAULT_GAME;
      changed = true;
      permanent = false;
    }
  } else {
    // No game: the default one, in front of everything (the language is checked next)
    rest = [first, ...rest];
    first = DEFAULT_GAME;
    changed = true;
    permanent = false;
  }

  const locale = rest[0] ? resolveLocaleSlug(rest[0]) : null;
  if (!locale) {
    rest = [preferred, ...rest];
    changed = true;
    permanent = false;
  } else if (locale !== rest[0]) {
    rest = [locale, ...rest.slice(1)];
    changed = true;
  }

  if (!changed) return null;
  // Nothing to move to: a section the site doesn't have is a 404 where it stands
  if (rest[1] !== undefined && !SECTIONS.has(rest[1])) return null;
  const trailing = pathname.endsWith('/') && rest.length > 1 ? '/' : '';
  return { path: `/${[first, ...rest].map(encodeSegment).join('/')}${trailing}`, permanent };
}
