import { describe, expect, it } from 'vitest';
import type { ForumPostPreview } from '@/api/news';
import {
  categoryName,
  categoryOptions,
  newsTopics,
  topicAuthors,
  topicUrl,
  validateNewsSearch,
} from './news';

const post = (
  id: number,
  topicId: number,
  author = 'Kaivax',
  postsCount = 10,
): ForumPostPreview => ({
  id,
  topicId,
  topicTitle: `Topic ${topicId}`,
  topicSlug: `topic-${topicId}`,
  url: `https://us.forums.blizzard.com/en/wow/t/topic-${topicId}/${topicId}/${id % 100}`,
  postsCount,
  author,
  categoryId: 171,
  postType: 1,
  createdAt: '2026-12-05T02:24:43.897Z',
});

describe('news URL', () => {
  it('keeps a sub-forum, a page past the first and a post', () => {
    expect(validateNewsSearch({ category: '171', page: '3', post: '31190437' })).toEqual({
      category: 171,
      page: 3,
      post: 31190437,
    });
  });

  it('drops page 1 and anything malformed', () => {
    // Any forum id stays: the list may not be read yet (the page drops a group or unknown one)
    expect(validateNewsSearch({ category: 170 })).toEqual({ category: 170 });
    expect(validateNewsSearch({ category: 'x', page: 1, post: 'x' })).toEqual({});
    expect(validateNewsSearch({ page: -2, post: 1.5 })).toEqual({});
  });
});

describe('news categories', () => {
  it('lists sub-forums under their group, never a group itself', () => {
    const options = categoryOptions();
    expect(options.find((o) => o.value === 171)).toEqual({
      value: 171,
      label: 'General Discussion',
      group: 'Community',
    });
    expect(options.some((o) => o.value === 170)).toBe(false);
  });

  it('names a category, or its id when the list lacks it', () => {
    expect(categoryName(353)).toBe('Midnight: Eclipse PTR');
    expect(categoryName(4242)).toBe('#4242');
  });
});

describe('news topics', () => {
  it('groups a page by topic where its newest post is, keeping every post', () => {
    const topics = newsTopics([
      post(31190437, 1, 'Linxy', 11),
      post(31190252, 2),
      post(31185742, 1, 'Kaivax', 12),
    ]);
    expect(topics.map((t) => t.topicId)).toEqual([1, 2]);
    expect(topics[0]!.posts.map((p) => p.id)).toEqual([31190437, 31185742]);
    expect(topics[0]!.postsCount).toBe(12);
    expect(topicAuthors(topics[0]!)).toEqual(['Linxy', 'Kaivax']);
  });

  it('links a topic, not its post', () => {
    expect(topicUrl('https://us.forums.blizzard.com/en/wow/t/x-y/2437078/11')).toBe(
      'https://us.forums.blizzard.com/en/wow/t/x-y/2437078',
    );
  });
});
