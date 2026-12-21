/**
 * The World of Warcraft forum's categories (us.forums.blizzard.com/en/wow), live from
 * Soulseeker's `GET /news/categories` (read from the forum, in its order), keyed by the id
 * on each post's `categoryId`. Read once a visit with the game data (`lib/wow/gameData.ts`), so
 * a forum Blizzard opens needs no deploy; only a new icon does (`forumIcons.ts`).
 */
import type { ForumCategory } from '@/api/news';

let list: readonly ForumCategory[] = [];
let byId: ReadonlyMap<number, ForumCategory> = new Map();

/** Puts Soulseeker's answer in use (and the tests' fixture: `src/test/setup.ts`) */
export function setForumCategories(categories: readonly ForumCategory[]): void {
  list = categories;
  byId = new Map(categories.map((c) => [c.id, c]));
}

/** Every category, groups and sub-forums, in the forum's order */
export const allForumCategories = (): readonly ForumCategory[] => list;

export const forumCategoryById = (id: number): ForumCategory | undefined => byId.get(id);
