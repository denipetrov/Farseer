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
 */
export async function visitor(): Promise<Visitor> {
  if (import.meta.env.SSR) {
    try {
      const { getRequestHeader } = await import('@tanstack/react-start/server');
      return {
        preferences: preferencesFromCookieHeader(getRequestHeader('cookie')),
        languages: acceptedLanguages(getRequestHeader('accept-language')),
      };
    } catch {
      // Outside a request (no headers to read)
      return { preferences: defaultPreferences, languages: [] };
    }
  }
  return {
    preferences: readPreferences(),
    languages: typeof navigator !== 'undefined' ? (navigator.languages ?? []) : [],
  };
}
