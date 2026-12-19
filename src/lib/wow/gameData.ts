/**
 * The game's lists, live: Soulseeker's classes, specs, hero talent trees, races and rated PvP
 * tiers (Blizzard's, read daily there), the forum's categories (for the news) and Soulseeker's
 * own limits (`siteValues.ts`) laid over
 * the built-in tables, so what Blizzard adds needs no deploy (only its art does). In English,
 * before a page renders (the `$locale` route's `beforeLoad`, ahead of the class and spec
 * addresses' checks).
 *
 * - The server reads them into its own cache, again hourly, for every page it renders.
 * - Each page carries the lists it was drawn with (`gameDataSnapshot`, `router.tsx`), and the
 *   browser puts them in use before its first render (`adoptGameData`): the same tables as
 *   the server, so hydration matches, and no second read.
 * - A browser that starts without them (none in the page) reads them itself. An open tab
 *   reads them again when a page is opened hours later (`GAME_DATA_STALE_MS`), in the background.
 */
import type { QueryClient } from '@tanstack/react-query';
import { createQueryClient } from '@/api/queryClient';
import {
  classesAndSpecsQuery,
  GAME_DATA_STALE_MS,
  pvpTiersQuery,
  racesQuery,
  siteValuesQuery,
  type ClassesAndSpecsResponse,
  type PvpTiersResponse,
  type RacesResponse,
} from '@/api/gameData';
import { forumCategoriesQuery, type ForumCategoriesResponse } from '@/api/news';
import { setForumCategories } from '@/lib/news/forumCategories';
import { setPvpTiers } from '@/lib/pvp/pvpRank';
import { setSiteValues, type SiteValues } from '@/lib/site/siteValues';
import { applyLiveClassColors } from './classColors';
import { setClassTable } from './classes';
import { setHeroTreeTable } from './heroTalents';
import { setRaceTable } from './races';
import { setSpecTable } from './specs';

/** Soulseeker's answers; a missing or null one leaves its built-in table */
export interface GameData {
  classes?: ClassesAndSpecsResponse | null;
  races?: RacesResponse | null;
  pvpTiers?: PvpTiersResponse | null;
  forumCategories?: ForumCategoriesResponse | null;
  siteValues?: SiteValues | null;
}

/** What is in use now, as last applied: what a page the server renders is drawn with */
let applied: GameData = {};

/** Puts Soulseeker's answers in use (and the tests' fixture: `src/test/setup.ts`) */
export function applyGameData(data: GameData): void {
  const { classes, races, pvpTiers, forumCategories, siteValues } = data;
  applied = {
    classes: classes ?? applied.classes,
    races: races ?? applied.races,
    pvpTiers: pvpTiers ?? applied.pvpTiers,
    forumCategories: forumCategories ?? applied.forumCategories,
    siteValues: siteValues ?? applied.siteValues,
  };
  if (classes) {
    setClassTable(classes.classes);
    applyLiveClassColors();
    const specs = classes.classes.flatMap((c) =>
      c.specs.map((sp) => ({ ...sp, classSlug: c.slug })),
    );
    setSpecTable(specs);
    // Before Soulseeker's first read from Blizzard every spec lists no tree: keep what is known
    if (specs.some((sp) => sp.heroTalents.length > 0)) setHeroTreeTable(specs);
  }
  if (races) setRaceTable(races.races);
  if (pvpTiers) setPvpTiers(pvpTiers.brackets);
  if (forumCategories) setForumCategories(forumCategories.categories);
  if (siteValues) setSiteValues(siteValues);
}

/** How long the first page waits for them: past it, it renders on the built-in tables */
const WAIT_MS = 4000;

/** How long the server keeps them before reading them again (Soulseeker reads them daily) */
const SERVER_REFRESH_MS = 60 * 60_000;

/** The server's own cache for them, shared by every request (never a visitor's cache) */
let serverCache: QueryClient | null = null;

let loading: Promise<void> | null = null;
/** The browser: when it last had them, or last asked (epoch ms) */
let readAt = 0;

/** The lists in use, for the page being rendered to carry to the browser */
export const gameDataSnapshot = (): GameData => applied;

/** The browser: the lists the server drew the page with, in use before the first render */
export function adoptGameData(data: GameData | undefined): void {
  if (!data?.classes) return; // none in the page: read them as usual
  applyGameData(data);
  loading = Promise.resolve();
  readAt = Date.now();
}

function read(queryClient: QueryClient, staleTime?: number): Promise<void> {
  const fresh = staleTime === undefined ? {} : { staleTime };
  return Promise.all([
    queryClient.fetchQuery({ ...classesAndSpecsQuery(), ...fresh }).catch(() => null),
    queryClient.fetchQuery({ ...racesQuery(), ...fresh }).catch(() => null),
    queryClient.fetchQuery({ ...pvpTiersQuery(), ...fresh }).catch(() => null),
    queryClient.fetchQuery({ ...forumCategoriesQuery(), ...fresh }).catch(() => null),
    queryClient.fetchQuery({ ...siteValuesQuery(), ...fresh }).catch(() => null),
  ]).then(([classes, races, pvpTiers, forumCategories, siteValues]) => {
    // The server re-applies only what changed
    if (
      classes === applied.classes &&
      races === applied.races &&
      pvpTiers === applied.pvpTiers &&
      forumCategories === applied.forumCategories &&
      siteValues === applied.siteValues
    ) {
      return;
    }
    applyGameData({ classes, races, pvpTiers, forumCategories, siteValues });
  });
}

const waitAtMost = (work: Promise<void>) =>
  Promise.race([work, new Promise<void>((done) => setTimeout(done, WAIT_MS))]);

/**
 * Puts them in use before a page renders. Never fails: an answer that fails or is late leaves
 * the tables as they were (the built-in ones at first, until a late answer arrives).
 *
 * - The server: from its own cache, read again once an hour old.
 * - The browser: once, through the page's cache, and every later call gets the same promise;
 *   once they are hours old, the next page reads them again without waiting for them.
 */
export function loadGameData(queryClient: QueryClient): Promise<void> {
  if (import.meta.env.SSR) {
    serverCache ??= createQueryClient();
    return waitAtMost(read(serverCache, SERVER_REFRESH_MS));
  }
  if (!loading) {
    loading = waitAtMost(read(queryClient));
    readAt = Date.now();
  } else if (Date.now() - readAt > GAME_DATA_STALE_MS) {
    readAt = Date.now();
    void read(queryClient);
  }
  return loading;
}
