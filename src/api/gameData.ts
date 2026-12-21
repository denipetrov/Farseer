/**
 * The game's own lists, live from Blizzard through Soulseeker (read daily there, answered
 * from memory; Soulseeker e91aebd, 2026-12-16), so a class, spec, hero talent tree, race or
 * expansion Blizzard adds reaches the site without a deploy:
 *
 * - `GET /classes-and-specs`: every class and its specs, exactly what the filters accept,
 *   each spec with its role, sub-role and hero talent trees. Never fails: before
 *   Soulseeker's first read the names are English and every `heroTalents` empty
 *   (`builtAt: null`).
 * - `GET /races`: every race by Blizzard id, its faction, whether it is allied and the
 *   classes it plays. 503 before Soulseeker's first read.
 * - `GET /expansions`: every expansion, newest first, named in the language asked
 *   (`id` as `expansionId` everywhere: 0 Classic … 11 Midnight). 503 before the first read.
 * - `GET /pvp/tiers`: each ladder family's rated tiers (Unranked, Combatant I … Elite), lowest
 *   first, with their rating bands (Soulseeker 5725779). 503 before the first read.
 * - `GET /site-values`: the limits Soulseeker validates with (`lib/site/siteValues.ts`).
 *
 * The first two are read in English once per visit, before the first page renders, and laid
 * over the built-in tables (`lib/wow/gameData.ts`); names on screen still come from
 * `/i18n/names`. The expansions are read in the page's language.
 */
import { queryOptions } from '@tanstack/react-query';
import type { LocaleCode } from '@/i18n/locales';
import type { SiteValues } from '@/lib/site/siteValues';
import type { SpecRole, SpecSubRole } from '@denipetrov/spirit-link/constants';
import { api } from '.';

interface PlayableHeroTree {
  id: number;
  name: string;
}

interface PlayableSpec {
  id: number;
  /** Soulseeker's slug: the English name, letters only (`beastmastery`) */
  slug: string;
  name: string;
  role: SpecRole;
  /** `melee` or `ranged` for damage specs spirit-link lists; null otherwise */
  subRole: SpecSubRole | null;
  /** The spec's hero talent trees, by id */
  heroTalents: PlayableHeroTree[];
  /** Blizzard's icon (render.worldofwarcraft.com, 56 px); null before Soulseeker's first read */
  iconUrl: string | null;
}

interface PlayableClass {
  id: number;
  slug: string;
  name: string;
  /** The in-game class colour (`#aad372`); null for a class Soulseeker has none for yet */
  color: string | null;
  /** Blizzard's icon (render.worldofwarcraft.com, 56 px); null before Soulseeker's first read */
  iconUrl: string | null;
  specs: PlayableSpec[];
}

export interface ClassesAndSpecsResponse {
  locale: LocaleCode;
  /** When Soulseeker read them from Blizzard; null before its first read */
  builtAt: string | null;
  classes: PlayableClass[];
}

interface PlayableRace {
  /** Blizzard's race id (`raceId`): one per faction for a race both play */
  id: number;
  name: string;
  faction: 'alliance' | 'horde' | 'neutral';
  isAlliedRace: boolean;
  /** Blizzard class ids the race can play (released classes only) */
  classIds: number[];
}

export interface RacesResponse {
  locale: LocaleCode;
  builtAt: string;
  races: PlayableRace[];
}

export interface Expansion {
  /** Blizzard's expansion number, as `expansionId` on raids and seasons */
  id: number;
  /** The encounter journal's id for it */
  journalId: number;
  name: string;
}

export interface ExpansionsResponse {
  locale: LocaleCode;
  builtAt: string;
  /** Newest first */
  expansions: Expansion[];
}

interface PvpTier {
  id: number;
  name: string;
  minRating: number;
  /** Null for the top tier */
  maxRating: number | null;
}

export interface PvpTiersResponse {
  locale: LocaleCode;
  builtAt: string;
  /** Each ladder family's tiers, lowest first; neighbouring bands overlap by 25 */
  brackets: Record<'2v2' | '3v3' | 'rbg' | 'shuffle' | 'blitz', PvpTier[]>;
}

/** Good for a few hours: Soulseeker re-reads Blizzard once a day */
export const GAME_DATA_STALE_MS = 4 * 60 * 60_000;
const KEPT = { staleTime: GAME_DATA_STALE_MS, gcTime: Infinity, retry: 1 } as const;

/** The structure, always in English (slugs, icon file names): names on screen are elsewhere */
export const classesAndSpecsQuery = () =>
  queryOptions({
    queryKey: ['game', 'classes-and-specs'],
    queryFn: ({ signal }) =>
      api.get<ClassesAndSpecsResponse>('/classes-and-specs', { locale: 'en_US' }, signal),
    ...KEPT,
  });

export const racesQuery = () =>
  queryOptions({
    queryKey: ['game', 'races'],
    queryFn: ({ signal }) => api.get<RacesResponse>('/races', { locale: 'en_US' }, signal),
    ...KEPT,
  });

export const expansionsQuery = (locale: LocaleCode) =>
  queryOptions({
    queryKey: ['game', 'expansions', locale],
    queryFn: ({ signal }) => api.get<ExpansionsResponse>('/expansions', { locale }, signal),
    ...KEPT,
  });

/** Soulseeker's own limits: they change only when it is deployed */
export const siteValuesQuery = () =>
  queryOptions({
    queryKey: ['game', 'site-values'],
    queryFn: ({ signal }) => api.get<SiteValues>('/site-values', undefined, signal),
    ...KEPT,
  });

/** In English: the names only tell the ranks apart (`Combatant I` → combatant) */
export const pvpTiersQuery = () =>
  queryOptions({
    queryKey: ['game', 'pvp-tiers'],
    queryFn: ({ signal }) => api.get<PvpTiersResponse>('/pvp/tiers', { locale: 'en_US' }, signal),
    ...KEPT,
  });
