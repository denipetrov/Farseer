import { describe, expect, it } from 'vitest';
import { iconUrl } from '@/lib/assets/assets';
import { allClasses } from '@/lib/wow/classes';
import { allForumCategories } from './forumCategories';
import { forumIcon } from './forumIcons';

describe('forumIcon', () => {
  it('gives every forum an icon whose file exists', () => {
    for (const c of allForumCategories()) {
      const icon = forumIcon(c.id);
      if (icon.kind === 'art') expect(iconUrl(icon.path), icon.path).toBeDefined();
      if (icon.kind === 'glyph') expect(iconUrl(icon.icon), icon.icon).toBeDefined();
    }
  });

  it("gives each class's forum its class", () => {
    const classForums = allForumCategories().filter((c) => c.parentId === 174);
    expect(classForums.map((c) => forumIcon(c.id))).toEqual(
      expect.arrayContaining(allClasses().map((c) => ({ kind: 'class', cls: c.slug }))),
    );
    expect(classForums).toHaveLength(allClasses().length);
  });

  it("falls back to the group's icon, then the News glyph", () => {
    expect(forumIcon(187)).toEqual({ kind: 'art', path: 'game-modes/pvp' }); // War Mode
    expect(forumIcon(296)).toEqual({ kind: 'art', path: 'expansions/vanilla', wide: true }); // Hardcore
    expect(forumIcon(171)).toEqual({ kind: 'art', path: 'expansions/midnight', wide: true });
    expect(forumIcon(173)).toEqual({ kind: 'art', path: 'expansions/midnight', wide: true }); // Oceanic
    expect(forumIcon(13)).toEqual({ kind: 'glyph', icon: 'nav/news' }); // Customer Support
    expect(forumIcon(999_999)).toEqual({ kind: 'glyph', icon: 'nav/news' });
  });
});
