import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { readPreferences, defaultPreferences, type Preferences } from './storage';
import { acceptedLanguages, preferencesFromCookieHeader } from './cookie';

/** What redirects and the first render go by: the saved preferences and the browser's languages */
export interface Visitor {
  preferences: Preferences;
  /** The browser's languages, most wanted first */
  languages: readonly string[];
}

/**
 * The visitor's preferences: on the server from the request (the preferences cookie,
 * `Accept-Language`), in the browser from localStorage and `navigator.languages`. For route
 * `beforeLoad`s and loaders; components use `usePreferences()`.
 *
 * An isomorphic function: the build keeps each side's half only, so the browser's bundle never
 * imports the server's request helpers (Start's import protection warns when it does).
 */
const readVisitor = createIsomorphicFn()
  .server((): Visitor => {
    try {
      return {
        preferences: preferencesFromCookieHeader(getRequestHeader('cookie')),
        languages: acceptedLanguages(getRequestHeader('accept-language')),
      };
    } catch {
      // Outside a request (no headers to read)
      return { preferences: defaultPreferences, languages: [] };
    }
  })
  .client((): Visitor => ({
    preferences: readPreferences(),
    languages: typeof navigator !== 'undefined' ? (navigator.languages ?? []) : [],
  }));

/** Async, as its callers have always awaited it */
export async function visitor(): Promise<Visitor> {
  return readVisitor();
}
