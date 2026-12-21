/** Soulseeker's game lists on 2026-12-16, in English: the tests' (`setup.ts`) */
import type { ClassesAndSpecsResponse, ExpansionsResponse, RacesResponse } from '@/api/gameData';
import type { ForumCategoriesResponse } from '@/api/news';
import fixture from './gameData.json';

export const GAME_DATA = fixture as unknown as {
  classesAndSpecs: ClassesAndSpecsResponse;
  races: RacesResponse;
  expansions: ExpansionsResponse;
  /** `/news/categories`: the hand list the site kept until Soulseeker 5725779 */
  forumCategories: ForumCategoriesResponse;
};
