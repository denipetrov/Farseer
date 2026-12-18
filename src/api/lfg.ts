/**
 * Looking for group (Soulseeker 18c86e4, 2026-12-17; types as its `src/lfg/lfg.types.ts`):
 * logged-in players post listings (PvP 2v2/3v3/RBG, Mythic+, raid, guild) as one of their
 * characters, others ask to join as one of theirs, the poster approves or rejects. Anyone,
 * logged in or not, can browse and open listings.
 *
 * - `GET /lfg/listings?type&region&…&page`: newest first, paged; every filter optional.
 * - `GET /lfg/listings/:id`: one listing, as the caller may see it (`viewer`, `pending`).
 * - `POST /lfg/listings`: post one (a Battle.net login; 5 live at most).
 * - `PUT /lfg/listings/:id`: the poster edits it (db9bb97): the whole listing as posted; the
 *   type, poster, bracket, raid and guild stay (422 when changed).
 * - `DELETE /lfg/listings/:id`: the poster removes it.
 * - `POST /lfg/listings/:id/requests`, `DELETE …/requests/mine`: ask to join; withdraw/leave.
 * - `POST /lfg/listings/:id/requests/:requestId/approve` | `reject` (reject also removes).
 * - `GET /lfg/mine`: the caller's listings and the ones they asked to join.
 *
 * Text (`message`, `note`) is cleaned by Soulseeker but is still the players' own: render it
 * as text only, never as HTML.
 */
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '.';
import type { GenderInput } from '@/lib/wow/races';

export type LfgRole = 'tank' | 'healer' | 'dps';
export type LfgFaction = 'alliance' | 'horde';
export type LfgRegion = 'us' | 'eu' | 'kr' | 'tw';
export type LfgDifficulty = 'normal' | 'heroic' | 'mythic';
export type ListingType = 'pvp' | 'mplus' | 'raid' | 'guild';
/** Solo Shuffle and Blitz queue alone: no group to list */
export type ListingBracket = '2v2' | '3v3' | 'rbg';

export const LISTING_TYPES: readonly ListingType[] = ['pvp', 'mplus', 'raid', 'guild'];
export const LISTING_BRACKETS: readonly ListingBracket[] = ['2v2', '3v3', 'rbg'];
export const LFG_REGIONS: readonly LfgRegion[] = ['us', 'eu', 'kr', 'tw'];
export const LFG_ROLES: readonly LfgRole[] = ['tank', 'healer', 'dps'];
export const LFG_DIFFICULTIES: readonly LfgDifficulty[] = ['normal', 'heroic', 'mythic'];
/** The game's languages a listing can name, two-letter codes */
export const LISTING_LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'ko', 'zh'] as const;
export type ListingLanguage = (typeof LISTING_LANGUAGES)[number];
export const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Soulseeker's limits (`lfg.constants.ts`) */
export const LFG_LIMITS = {
  /** Players a PvP group takes besides the poster */
  bracketCapacity: { '2v2': 1, '3v3': 2, rbg: 9 } as Record<ListingBracket, number>,
  maxListingDays: 30,
  maxSlots: 20,
  maxSlotHours: 24,
  messageMax: 500,
  noteMax: 200,
  maxListings: 5,
  maxDungeons: 12,
  /** Raid group size with the poster: 2–30, at most 20 on mythic */
  raidSize: { min: 2, max: 30, mythicMax: 20 },
  keyLevel: { min: 2, max: 40 },
  rating: { min: 0, max: 5000 },
} as const;

/**
 * A character on a listing, read from Blizzard and Raider.io when it was put on it. Every
 * read field is null when its source had nothing or failed.
 */
export interface CharacterCard {
  gender: GenderInput;
  region: LfgRegion;
  realmSlug: string;
  realmName: string;
  characterName: string;
  /** Soulseeker's class slug; null for a class it doesn't know */
  class: string | null;
  /** The active spec's slug (`discipline`) */
  spec: string | null;
  role: LfgRole | null;
  level: number;
  faction: LfgFaction | null;
  race: string | null;
  itemLevel: number | null;
  guild: { name: string; realmSlug: string | null } | null;
  /** PvP listings: this season's rating in the listing's bracket */
  pvpRating: number | null;
  /** Mythic+ and guild listings: the current season's Raider.io score */
  mplusScore: number | null;
  /** Raider.io's colour for it (`#ff8000`) */
  mplusScoreColor: string | null;
  /** Raid listings: on the listing's raid; guild listings: on the current raid (`6/8 H`) */
  raidProgress: { raid: string; summary: string } | null;
  /** When the fields were read; null when neither source answered */
  fetchedAt: string | null;
}

/** A class, or one spec of it, a listing asks for; `spec` null: any spec */
export interface WantedSpec {
  class: string;
  spec: string | null;
}

/** A window the poster can play in, ISO 8601 UTC */
export interface Slot {
  start: string;
  end: string;
}

export interface PvpDetails {
  bracket: ListingBracket;
  minRating: number | null;
}

export interface MplusDetails {
  /** The region's live season when posted */
  season: string;
  /** Empty: any dungeon */
  dungeons: { slug: string; name: string; keyLevel: number | null }[];
  minKeyLevel: number | null;
}

export interface RaidDetails {
  raid: { slug: string; name: string };
  difficulty: LfgDifficulty;
  /** Players in the group, the poster included */
  groupSize: number;
}

export interface GuildDetails {
  guildName: string;
  realmSlug: string;
  days: Weekday[];
  /** `18:30` to `22:00` in `timeZone`; an end before the start runs past midnight */
  hours: { start: string; end: string };
  timeZone: string;
}

export interface RequestView {
  id: string;
  character: CharacterCard;
  /** To the poster, and among approved players; null otherwise */
  battletag: string | null;
  note: string | null;
  requestedAt: string;
  decidedAt: string | null;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected';

interface ListingViewBase {
  id: string;
  region: LfgRegion;
  createdAt: string;
  updatedAt: string;
  /** When it ends (the last window; a guild post's `endsAt`) */
  expiresAt: string;
  owner: { battletag: string; character: CharacterCard };
  language: ListingLanguage | null;
  faction: LfgFaction | null;
  /** Empty: any role */
  roles: LfgRole[];
  /** Empty: any class */
  specs: WantedSpec[];
  message: string;
  /** An invite, always `https://discord.gg/<code>` */
  discordUrl: string | null;
  /** Approved players it takes, the poster aside */
  capacity: number;
  full: boolean;
  approved: RequestView[];
  pendingCount: number;
  /** The poster's only; null for everyone else */
  pending: RequestView[] | null;
  viewer: {
    isOwner: boolean;
    request: { id: string; status: RequestStatus; requestedAt: string } | null;
  };
}

export type ListingView =
  | (ListingViewBase & { type: 'pvp'; details: PvpDetails; slots: Slot[] })
  | (ListingViewBase & { type: 'mplus'; details: MplusDetails; slots: Slot[] })
  | (ListingViewBase & { type: 'raid'; details: RaidDetails; slots: Slot[] })
  | (ListingViewBase & { type: 'guild'; details: GuildDetails; slots: null });

export interface ListingsPage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  listings: ListingView[];
}

export interface MyListingsResponse {
  listings: ListingView[];
  /** Listings the caller asked to join, each with where the request stands */
  requests: ListingView[];
}

/** `GET /lfg/listings`: every filter optional; `bracket`/`dungeon`/`raid`/`difficulty` need their type */
export interface ListingsFilter {
  type?: ListingType;
  region?: LfgRegion;
  language?: ListingLanguage;
  faction?: LfgFaction;
  role?: LfgRole;
  class?: string;
  spec?: string;
  bracket?: ListingBracket;
  dungeon?: string;
  raid?: string;
  difficulty?: LfgDifficulty;
  page?: number;
  pageSize?: number;
}

/** One of the caller's own characters (`/me/characters`) */
export interface OwnCharacter {
  region: LfgRegion;
  realmSlug: string;
  characterName: string;
}

interface CommonBody {
  character: OwnCharacter;
  language: ListingLanguage | null;
  faction: LfgFaction | null;
  roles: LfgRole[];
  specs: WantedSpec[];
  message: string;
  discordUrl: string | null;
}

export type CreateListingBody =
  | (CommonBody & {
      type: 'pvp';
      bracket: ListingBracket;
      minRating: number | null;
      slots: Slot[];
    })
  | (CommonBody & {
      type: 'mplus';
      dungeons: { dungeon: string; keyLevel: number | null }[];
      minKeyLevel: number | null;
      slots: Slot[];
    })
  | (CommonBody & {
      type: 'raid';
      raid: string;
      difficulty: LfgDifficulty;
      groupSize: number;
      slots: Slot[];
    })
  | (CommonBody & {
      type: 'guild';
      guildName: string;
      guildRealmSlug: string;
      days: Weekday[];
      hours: { start: string; end: string };
      timeZone: string;
      endsAt: string;
    });

export interface JoinRequestBody {
  character: OwnCharacter;
  note: string | null;
}

/** Listings change as players post and join: read again after half a minute */
const FRESH = 30_000;

export const lfgListingsQuery = (filter: ListingsFilter) =>
  queryOptions({
    queryKey: ['lfg', 'listings', filter],
    // The answer depends on the viewer (`viewer`, `pendingCount`): the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: ({ signal }) => api.get<ListingsPage>('/lfg/listings', { ...filter }, signal),
    staleTime: FRESH,
  });

export const lfgListingQuery = (id: string) =>
  queryOptions({
    queryKey: ['lfg', 'listing', id],
    // The answer depends on the viewer (`viewer`, `pending`): the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: ({ signal }) =>
      api.get<ListingView>(`/lfg/listings/${encodeURIComponent(id)}`, undefined, signal),
    staleTime: FRESH,
  });

/** Under `me`: dropped on logout with the rest of the account's data */
export const myGroupsQuery = queryOptions({
  queryKey: ['me', 'lfg'],
  // The visitor's account: the browser's alone (api/useQuery.ts)
  meta: { ssr: false },
  queryFn: ({ signal }) => api.get<MyListingsResponse>('/lfg/mine', undefined, signal),
  staleTime: FRESH,
});

const listingPath = (id: string) => `/lfg/listings/${encodeURIComponent(id)}`;

/**
 * The LFG writes. Each keeps the cache in step: a listing it answers replaces that listing's
 * entry; every list (browse pages, My groups) is read again.
 */
export function useLfgActions() {
  const queryClient = useQueryClient();
  const refresh = (listing?: ListingView) => {
    if (listing) queryClient.setQueryData(lfgListingQuery(listing.id).queryKey, listing);
    void queryClient.invalidateQueries({ queryKey: ['lfg', 'listings'] });
    void queryClient.invalidateQueries({ queryKey: myGroupsQuery.queryKey });
  };
  const forget = (id: string) => {
    queryClient.removeQueries({ queryKey: lfgListingQuery(id).queryKey });
    refresh();
  };
  const reread = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: lfgListingQuery(id).queryKey });
    refresh();
  };

  return {
    create: useMutation({
      mutationFn: (body: CreateListingBody) => api.post<ListingView>('/lfg/listings', body),
      onSuccess: refresh,
    }),
    /** `PUT /lfg/listings/:id` (Soulseeker db9bb97): the whole listing; type, poster, bracket,
     * raid and guild can't change (422) */
    edit: useMutation({
      mutationFn: ({ id, body }: { id: string; body: CreateListingBody }) =>
        api.put<ListingView>(listingPath(id), body),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete(listingPath(id)),
      onSuccess: (_, id) => forget(id),
    }),
    join: useMutation({
      mutationFn: ({ id, body }: { id: string; body: JoinRequestBody }) =>
        api.post<unknown>(`${listingPath(id)}/requests`, body),
      onSuccess: (_, { id }) => reread(id),
    }),
    withdraw: useMutation({
      mutationFn: (id: string) => api.delete(`${listingPath(id)}/requests/mine`),
      onSuccess: (_, id) => reread(id),
    }),
    decide: useMutation({
      mutationFn: ({
        id,
        requestId,
        verdict,
      }: {
        id: string;
        requestId: string;
        verdict: 'approve' | 'reject';
      }) =>
        api.post<ListingView>(
          `${listingPath(id)}/requests/${encodeURIComponent(requestId)}/${verdict}`,
          {},
        ),
      onSuccess: refresh,
    }),
  };
}
