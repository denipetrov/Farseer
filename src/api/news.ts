/**
 * News: Blizzard staff's posts on the US World of Warcraft forums (the Blue Tracker), from
 * Soulseeker's `/news` (the user, 2026-12-06):
 * - `GET /news/forum-posts?page&pageSize&categoryId`: previews, newest first, the latest few
 *   hundred Rankwarden keeps (re-read every few hours; Soulseeker caches a page 5 minutes);
 * - `GET /news/forum-post?id`: one of them in full, read from the forum (cached an hour). Its
 *   `html` is the forum's own: show it only through `forumHtml` (lib/news/forumHtml.ts).
 * - `GET /news/categories`: the forum's categories, in its order (lib/news/forumCategories.ts).
 * Types as Soulseeker's `src/news/news.types.ts`.
 */
import { queryOptions } from '@tanstack/react-query';
import { api, ApiError } from '.';
import { GAME_DATA_STALE_MS } from './gameData';

/** A forum category, as `categoryId` on the posts names it */
export interface ForumCategory {
  id: number;
  name: string;
  slug: string;
  /** The group it sits in; null for a group */
  parentId: number | null;
  /** The forum's badge colour (`#0088cc`); null when it has none */
  color: string | null;
  /** The colour of text drawn on `color` */
  textColor: string | null;
  /** The forum's order, lowest first; null when it gives none */
  position: number | null;
}

export interface ForumCategoriesResponse {
  /** In the forum's order */
  categories: ForumCategory[];
}

/** Read with the game data, and as often; Soulseeker caches the forum's answer */
export const forumCategoriesQuery = () =>
  queryOptions({
    queryKey: ['news', 'categories'],
    queryFn: ({ signal }) => api.get<ForumCategoriesResponse>('/news/categories', {}, signal),
    staleTime: GAME_DATA_STALE_MS,
    gcTime: Infinity,
    retry: 1,
  });

/** A post as the list shows it */
export interface ForumPostPreview {
  /** The post's id on the forum; `/news/forum-post?id=` takes it */
  id: number;
  topicId: number;
  topicTitle: string;
  topicSlug: string;
  /** The post on the forum, absolute */
  url: string;
  /** Posts in the topic, the original included (everyone's, not only Blizzard's) */
  postsCount: number;
  author: string;
  /** The forum category (`/news/categories`) */
  categoryId: number;
  /** Discourse's post type: 1 regular, 2 moderator action, 3 small action, 4 whisper */
  postType: number;
  createdAt: string | null;
}

export interface ForumPostsResponse {
  categoryId: number | null;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  posts: ForumPostPreview[];
}

/** One post in full */
export interface ForumPost extends ForumPostPreview {
  /** Its number in the topic: 1 opens it */
  postNumber: number | null;
  /** Edits included; equal to `createdAt` when never edited */
  updatedAt: string | null;
  /** "Community Manager" */
  authorTitle: string | null;
  /** 120 px, absolute */
  avatarUrl: string | null;
  /** The forum's HTML, NOT sanitized: through `forumHtml` only */
  html: string;
  markdown: string | null;
  replyCount: number | null;
  fetchedAt: string;
}

/** Posts a page (the user, 2026-12-06: 50): the page's, and the widget's, which shares page 1 */
const NEWS_PAGE_SIZE = 50;

export const newsPostsQuery = ({
  page = 1,
  pageSize = NEWS_PAGE_SIZE,
  categoryId,
}: {
  page?: number;
  pageSize?: number;
  categoryId?: number;
}) =>
  queryOptions({
    queryKey: ['news', 'posts', { page, pageSize, categoryId: categoryId ?? null }],
    queryFn: ({ signal }) =>
      api.get<ForumPostsResponse>(
        '/news/forum-posts',
        { page, pageSize, categoryId: categoryId ?? undefined },
        signal,
      ),
    // Soulseeker's own cache is five minutes
    staleTime: 5 * 60_000,
  });

export const newsPostQuery = (id: number) =>
  queryOptions({
    queryKey: ['news', 'post', id],
    queryFn: ({ signal }) => api.get<ForumPost>('/news/forum-post', { id }, signal),
    // A 404 is final: not on the list, or gone from the forum
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
    // An hour upstream; Blizzard edits posts (hotfix notes most of all)
    staleTime: 30 * 60_000,
  });
