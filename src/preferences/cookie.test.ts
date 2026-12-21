import { describe, expect, it } from 'vitest';
import {
  acceptedLanguages,
  preferencesCookie,
  preferencesCookieValue,
  preferencesFromCookieHeader,
  PREFERENCES_COOKIE,
} from './cookie';
import { defaultPreferences, type Preferences } from './storage';

const chosen: Preferences = {
  ...defaultPreferences,
  faction: 'alliance',
  gameMode: 'pve',
  locale: 'de',
  lastPveCharacter: { region: 'eu', realm: 'tarren-mill', name: 'Ätherwind' },
  pvpBoardRegions: { shuffle: 'eu' },
  pvpFavorites: [{ region: 'us', realm: 'illidan', name: 'Someone' }],
  twitchFavorites: ['streamer'],
};

const header = (prefs: Preferences, others = 'a=1; b=2') =>
  `${others}; ${PREFERENCES_COOKIE}=${preferencesCookieValue(prefs)}; c=3`;

describe('preferences cookie', () => {
  it('carries the render preferences, not the favorites', () => {
    expect(preferencesFromCookieHeader(header(chosen))).toEqual({
      ...chosen,
      pvpFavorites: [],
      twitchFavorites: [],
    });
  });

  it('gives the defaults with no cookie, or a broken one', () => {
    expect(preferencesFromCookieHeader(undefined)).toEqual(defaultPreferences);
    expect(preferencesFromCookieHeader('a=1')).toEqual(defaultPreferences);
    expect(preferencesFromCookieHeader(`${PREFERENCES_COOKIE}=%7Bnope`)).toEqual(
      defaultPreferences,
    );
    expect(preferencesFromCookieHeader(`${PREFERENCES_COOKIE}=1`)).toEqual(defaultPreferences);
  });

  it('checks each value as storage does', () => {
    const value = encodeURIComponent(
      JSON.stringify({ faction: 'scourge', gameMode: 'pve', pvpFavorites: [{ x: 1 }] }),
    );
    expect(preferencesFromCookieHeader(`${PREFERENCES_COOKIE}=${value}`)).toEqual({
      ...defaultPreferences,
      gameMode: 'pve',
    });
  });

  it('is a site-wide, year-long, same-site cookie, secure on https', () => {
    const cookie = preferencesCookie(chosen, true);
    expect(cookie).toMatch(new RegExp(`^${PREFERENCES_COOKIE}=[^;\\s]+; `));
    expect(cookie).toContain('Path=/; Max-Age=31536000; SameSite=Lax; Secure');
    expect(preferencesCookie(chosen, false)).not.toContain('Secure');
  });

  it('stays small', () => {
    expect(preferencesCookie(chosen, true).length).toBeLessThan(1024);
  });
});

describe('acceptedLanguages', () => {
  it('orders by quality, keeping the header order on ties', () => {
    expect(acceptedLanguages('fr;q=0.5, de-DE,de;q=0.9, en;q=0.9, *;q=0.1')).toEqual([
      'de-DE',
      'de',
      'en',
      'fr',
    ]);
  });

  it('drops refused and broken entries', () => {
    expect(acceptedLanguages('ko;q=0, ru;q=abc, pt-BR')).toEqual(['pt-BR']);
    expect(acceptedLanguages(undefined)).toEqual([]);
  });
});
