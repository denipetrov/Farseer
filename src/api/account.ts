/**
 * The Battle.net account (SKILLS.md, auth rule 8): who is logged in, their characters, and
 * the login and logout actions. All of it is off unless `config.loginEnabled`.
 */
import type { ProfileStatus } from '@/lib/pvp/profileStatus';
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { useCallback, useSyncExternalStore } from 'react';
import { config } from '@/config';
import { api, auth, apiBaseUrl } from '.';
import {
  CALLBACK_PATH,
  beginLogin,
  redirectUriFor,
  takePendingLogin,
  type CallbackParams,
} from './auth/login';
import { sessionQuery } from './session';

const CLIENT_ID = 'soulseeker-web';

/** One ladder the character stands on this season, as `/pvp/character` names it */
interface MyPvpBracket {
  /** `3v3`, `shuffle-mage-fire`, … */
  bracket: string;
  rating: number;
  previousRating: number | null;
  rank: number | null;
  played: number;
  won: number;
  lost: number;
}

/** One dungeon's best run this season */
interface MyMplusRun {
  dungeon: { id: number; name: string; slug: string; shortName: string | null };
  keystoneRunId: number;
  mythicLevel: number;
  score: number;
  clearTimeMs: number;
  timeRemainingMs: number | null;
  numChests: number | null;
  completedAt: string;
  specId: number | null;
  role: string;
}

/** One of the user's WoW characters, from Blizzard's account profile, crossed with Rankwarden */
export interface MyCharacter {
  region: string;
  /** Blizzard's character id in its region */
  id: number;
  /** Slug, as the character pages take it */
  realm: string;
  realmName: string;
  name: string;
  level: number;
  /** Soulseeker's class slug */
  class: string | null;
  /** English race name */
  race: string | null;
  gender: 'male' | 'female' | null;
  faction: 'alliance' | 'horde' | null;
  /**
   * Its guild: the name and the guild's own realm (Soulseeker 6dd2ee9, read from the
   * character's profile; what a guild listing takes); null when in none or not read
   */
  guild: { name: string; realmSlug: string } | null;
  /** The character pages know it (on a current ladder or board, not hidden): link only then */
  accessible: boolean;
  /** Its current PvP season, ladders highest rating first; null when on none */
  pvp: {
    seasonId: number;
    brackets: MyPvpBracket[];
    /** Not `ok`: its PvP page cannot open (Soulseeker e62eaf6) */
    profileStatus?: ProfileStatus | null;
  } | null;
  /** Its current Mythic+ season; null when not on the board */
  mplus: {
    season: string;
    mythicScore: number;
    previousMythicScore: number | null;
    dungeonsCovered: number;
    isFullyCovered: boolean;
    bestRuns: MyMplusRun[];
  } | null;
}

export interface MyCharactersResponse {
  characters: MyCharacter[];
  /** When Blizzard was last read; null when it never was for this account */
  fetchedAt: string | null;
  /** Blizzard's token for the user ran out (24 h) or Blizzard failed: the last list, log in again */
  stale: boolean;
}

export const myCharactersQuery = queryOptions({
  queryKey: ['me', 'characters'],
  // The visitor's account: the browser's alone (api/useQuery.ts)
  meta: { ssr: false },
  queryFn: ({ signal }) => api.get<MyCharactersResponse>('/me/characters', undefined, signal),
  staleTime: 5 * 60_000,
});

const isUser = (subject: string | null) => !!subject?.startsWith('bnet:');

/** The logged-in user, if any: the token says who, `/session` gives the BattleTag */
export function useAccount() {
  const subject = useSyncExternalStore(auth.subscribe, auth.subject, () => null);
  const loggedIn = config.loginEnabled && isUser(subject);
  const session = useQuery({
    ...sessionQuery,
    queryKey: ['session', subject ?? ''],
    enabled: loggedIn,
  });
  return {
    /** The feature is on (the header shows Log in / the account) */
    enabled: config.loginEnabled,
    loggedIn,
    battletag: loggedIn ? (session.data?.battletag ?? null) : null,
  };
}

const loginDeps = () => ({
  apiBaseUrl,
  clientId: CLIENT_ID,
  origin: window.location.origin,
  storage: (() => {
    try {
      return window.sessionStorage;
    } catch {
      return null;
    }
  })(),
});

/** Starts the login: off to Soulseeker, then Battle.net, then back to this page */
export function useLogin() {
  return useCallback(async () => {
    const { pathname, search, hash } = window.location;
    // "Try again" on the callback page goes back home, not to the used callback
    const here = pathname.startsWith(CALLBACK_PATH) ? '/' : `${pathname}${search}${hash}`;
    window.location.assign(await beginLogin(loginDeps(), here));
  }, []);
}

/** Logs out: revokes the session, drops the account's data, back to anonymous */
export async function logout(queryClient: QueryClient) {
  await auth.logout();
  queryClient.removeQueries({ queryKey: ['me'] });
  queryClient.removeQueries({ queryKey: ['session'] });
}

/**
 * The callback's work: checks the answer, swaps the code for the user's tokens, and gives the
 * page to go back to. Throws `LoginError` (or the token endpoint's `ApiError`).
 */
export async function completeLogin(
  params: CallbackParams,
  queryClient: QueryClient,
): Promise<string> {
  const deps = loginDeps();
  const pending = takePendingLogin(deps.storage, params);
  await auth.exchangeCode(pending.code, pending.verifier, redirectUriFor(deps.origin));
  queryClient.removeQueries({ queryKey: ['me'] });
  return pending.returnTo;
}
