/**
 * Live World of Warcraft streams on Twitch, from Soulseeker's `GET /twitch/streams` (the
 * user, 2026-12-07; Soulseeker commit b4cc265): the ten with the most viewers right now in
 * the site's language, filled with English ones when the language has too few (`source`).
 * `featured` logins (the visitor's favorites, `lib/twitch/favorites.ts`) come first when live,
 * whatever their language or game. Twitch has one category for
 * retail, Classic and Forever alike. Soulseeker caches an answer two minutes. Types as
 * Soulseeker's `src/twitch/twitch.types.ts`.
 */
import { queryOptions } from '@tanstack/react-query';
import type { LocaleCode } from '@/i18n/locales';
import { api } from '.';

/** Why a stream is in the answer */
export type TwitchStreamSource =
  /** Asked for in `featured` and live */
  | 'featured'
  /** In the site's language */
  | 'language'
  /** English, filling a language with too few */
  | 'fallback';

export interface TwitchStream {
  /** 1–10 */
  rank: number;
  source: TwitchStreamSource;
  userId: string;
  /** The channel: `twitch.tv/<login>`; the player takes it */
  login: string;
  displayName: string;
  title: string;
  /** Viewers right now */
  viewerCount: number;
  startedAt: string;
  /** ISO 639-1 */
  language: string | null;
  gameName: string | null;
  /** The live preview, 440×248 */
  thumbnailUrl: string | null;
  profileImageUrl: string | null;
  url: string;
  tags: string[];
  isMature: boolean;
}

export interface TwitchStreamsResponse {
  locale: string;
  /** The Twitch language the locale was read as */
  language: string;
  streams: TwitchStream[];
}

/** Soulseeker's cache, and so how often the list can change */
const TWO_MINUTES = 2 * 60_000;

export const twitchStreamsQuery = (locale: LocaleCode, favorites: readonly string[]) => {
  // Sorted, as Soulseeker keys its cache: the same favorites in any order are one answer
  const featured = [...favorites].sort().join(',');
  return queryOptions({
    queryKey: ['twitch', 'streams', locale, featured],
    // Live streams change by the minute and the player needs the browser's address: the
    // browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: ({ signal }) =>
      api.get<TwitchStreamsResponse>(
        '/twitch/streams',
        { locale, featured: featured || undefined },
        signal,
      ),
    staleTime: TWO_MINUTES,
    // Live counts: refreshed while the page is open (paused in a background tab)
    refetchInterval: TWO_MINUTES,
  });
};
