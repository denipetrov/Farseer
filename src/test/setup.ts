/**
 * Every test file starts with the game's lists as Soulseeker answered them on 2026-12-16
 * (`gameData.json`: `/classes-and-specs`, `/races`, `/expansions` in English and
 * `/news/categories`), as the site
 * does before its first page renders (`lib/wow/gameData.ts`).
 */
import { applyGameData } from '@/lib/wow/gameData';
import { GAME_DATA } from './gameData';

applyGameData({
  classes: GAME_DATA.classesAndSpecs,
  races: GAME_DATA.races,
  forumCategories: GAME_DATA.forumCategories,
});
