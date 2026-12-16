/**
 * The game's lists, live: Soulseeker's classes, specs, hero talent trees, races and rated PvP
 * tiers (Blizzard's, read daily there), and the forum's categories (for the news) laid over the built-in tables, so what Blizzard adds needs no deploy
 * (only its art does). Read once a visit, in English, before the first page renders (the
 * `$locale` route's `beforeLoad`, ahead of the class and spec addresses' checks).
 */
import type { QueryClient } from '@tanstack/react-query';
import {
  classesAndSpecsQuery,
  pvpTiersQuery,
  racesQuery,
  type ClassesAndSpecsResponse,
  type PvpTiersResponse,
  type RacesResponse,
} from '@/api/gameData';
import { forumCategoriesQuery, type ForumCategoriesResponse } from '@/api/news';
import { setForumCategories } from '@/lib/news/forumCategories';
import { setPvpTiers } from '@/lib/pvp/pvpRank';
import { applyLiveClassColors } from './classColors';
import { setClassTable } from './classes';
import { setHeroTreeTable } from './heroTalents';
import { setRaceTable } from './races';
import { setSpecTable } from './specs';

/** Puts Soulseeker's answers in use (and the tests' fixture: `src/test/setup.ts`) */
export function applyGameData({
  classes,
  races,
  pvpTiers,
  forumCategories,
}: {
  classes?: ClassesAndSpecsResponse | null;
  races?: RacesResponse | null;
  pvpTiers?: PvpTiersResponse | null;
  forumCategories?: ForumCategoriesResponse | null;
}): void {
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
}

/** How long the first page waits for them: past it, it renders on the built-in tables */
const WAIT_MS = 4000;

let loading: Promise<void> | null = null;

/**
 * Reads and applies them once a visit; every later call gets the same promise. Never fails:
 * an answer that fails or is late leaves the built-in tables (no hero talent trees, until
 * a late answer arrives and is applied).
 */
export function loadGameData(queryClient: QueryClient): Promise<void> {
  loading ??= (async () => {
    const read = Promise.all([
      queryClient.ensureQueryData(classesAndSpecsQuery()).catch(() => null),
      queryClient.ensureQueryData(racesQuery()).catch(() => null),
      queryClient.ensureQueryData(pvpTiersQuery()).catch(() => null),
      queryClient.ensureQueryData(forumCategoriesQuery()).catch(() => null),
    ]).then(([classes, races, pvpTiers, forumCategories]) =>
      applyGameData({ classes, races, pvpTiers, forumCategories }),
    );
    await Promise.race([read, new Promise((done) => setTimeout(done, WAIT_MS))]);
  })();
  return loading;
}
