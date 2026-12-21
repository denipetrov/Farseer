/**
 * News (the user, 2026-12-06; the Blue Tracker as on their reference): Blizzard's forum posts
 * as topics, the forum categories to filter by, and the page's URL.
 */
import type { ForumCategory, ForumPostPreview } from '@/api/news';
import { allForumCategories, forumCategoryById } from './forumCategories';

/** The page's URL, all optional, an invalid value dropped */
export interface NewsSearch {
  /** One forum category (a sub-forum: `/news/categories`); absent: all of them */
  category?: number;
  page?: number;
  /** A post to open on arrival (the home widget's links) */
  post?: number;
}

const positive = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

export const validateNewsSearch = (search: Record<string, unknown>): NewsSearch => {
  const category = positive(search.category);
  const page = positive(search.page);
  return {
    // Any id: the list may not be read yet when the address is checked; one that isn't a
    // sub-forum just lists no posts
    category,
    page: page && page > 1 ? page : undefined,
    post: positive(search.post),
  };
};

/**
 * A category posts can be in: a sub-forum. The groups (Community, PVP…) hold none, and
 * Soulseeker filters by one category exactly, so they are no filter.
 */
export const newsCategory = (id: number): ForumCategory | undefined => {
  const c = forumCategoryById(id);
  return c && c.parentId != null ? c : undefined;
};

/** A post's forum category's name; the id when the list lacks it (a new sub-forum) */
export const categoryName = (id: number): string => forumCategoryById(id)?.name ?? `#${id}`;

/** The filter's options: every sub-forum, under its group, in the forum's order */
export function categoryOptions(): { value: number; label: string; group: string }[] {
  return allForumCategories().flatMap((c) => {
    const group = c.parentId != null ? forumCategoryById(c.parentId) : undefined;
    return group ? [{ value: c.id, label: c.name, group: group.name }] : [];
  });
}

/** A topic Blizzard posted in: its posts on the page, newest first */
export interface NewsTopic {
  topicId: number;
  title: string;
  categoryId: number;
  /** The topic on the forum (its first post) */
  url: string;
  /** Everyone's posts in it */
  postsCount: number;
  posts: ForumPostPreview[];
}

/** The topic's address: a post's without its number (`…/t/<slug>/<topic id>/11` → `…/<topic id>`) */
export const topicUrl = (postUrl: string): string => postUrl.replace(/\/\d+\/?$/, '');

/**
 * The page's posts by topic (a hotfix thread gets several staff posts in a row): one entry a
 * topic, where its newest post is, with every one of its posts on the page, newest first.
 */
export function newsTopics(posts: readonly ForumPostPreview[]): NewsTopic[] {
  const byId = new Map<number, NewsTopic>();
  for (const p of posts) {
    const topic = byId.get(p.topicId);
    if (topic) {
      topic.posts.push(p);
      topic.postsCount = Math.max(topic.postsCount, p.postsCount);
    } else {
      byId.set(p.topicId, {
        topicId: p.topicId,
        title: p.topicTitle,
        categoryId: p.categoryId,
        url: topicUrl(p.url),
        postsCount: p.postsCount,
        posts: [p],
      });
    }
  }
  return [...byId.values()];
}

/** A topic's Blizzard authors, newest first, each once */
export const topicAuthors = (topic: NewsTopic): string[] => [
  ...new Set(topic.posts.map((p) => p.author)),
];
