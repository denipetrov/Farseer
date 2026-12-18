/**
 * The preferences cookie: the preferences that change how a page is drawn, copied from
 * localStorage (`storage.ts`) so the server renders the page as the browser will (the user,
 * 2026-12-18). The favorites lists stay in localStorage only: they are long, and a page
 * shows them after hydrating.
 */
import { defaultPreferences, sanitizePreferences, type Preferences } from './storage';

export const PREFERENCES_COOKIE = 'rw_prefs';

/** What the cookie carries */
export const COOKIE_PREFERENCES = [
  'faction',
  'assetStyle',
  'gameMode',
  'locale',
  'lastPvpCharacter',
  'lastPveCharacter',
  'lastPveGuild',
  'pvpBoardRegions',
  'mplusBoardRegions',
] as const satisfies readonly (keyof Preferences)[];

/** A year: the cookie is written again whenever a preference changes */
const MAX_AGE = 365 * 24 * 60 * 60;

/** The cookie's value: the carried preferences as JSON, URI-encoded */
export function preferencesCookieValue(prefs: Preferences): string {
  const carried = Object.fromEntries(COOKIE_PREFERENCES.map((key) => [key, prefs[key]]));
  return encodeURIComponent(JSON.stringify(carried));
}

/** The `document.cookie` assignment that saves them (`Secure` on https) */
export function preferencesCookie(prefs: Preferences, secure: boolean): string {
  return [
    `${PREFERENCES_COOKIE}=${preferencesCookieValue(prefs)}`,
    'Path=/',
    `Max-Age=${MAX_AGE}`,
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

/**
 * The preferences in a `Cookie` request header: the carried ones checked as storage's are,
 * the rest (and everything, with no or a broken cookie) the defaults
 */
export function preferencesFromCookieHeader(header: string | null | undefined): Preferences {
  const value = header
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PREFERENCES_COOKIE}=`))
    ?.slice(PREFERENCES_COOKIE.length + 1);
  if (!value) return defaultPreferences;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    if (typeof parsed !== 'object' || parsed === null) return defaultPreferences;
    const carried = Object.fromEntries(
      Object.entries(parsed).filter(([key]) =>
        (COOKIE_PREFERENCES as readonly string[]).includes(key),
      ),
    );
    return sanitizePreferences(carried);
  } catch {
    return defaultPreferences;
  }
}

/** The languages of an `Accept-Language` header, most wanted first */
export function acceptedLanguages(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(',')
    .map((part, i) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { tag: tag.trim(), q: q ? Number(q.slice(2)) : 1, i };
    })
    .filter((l) => l.tag && l.tag !== '*' && l.q > 0 && !Number.isNaN(l.q))
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .map((l) => l.tag);
}
