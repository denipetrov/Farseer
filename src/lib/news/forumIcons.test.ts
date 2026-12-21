import { afterEach, describe, expect, it } from 'vitest';
import { iconUrl } from '@/lib/assets/assets';
import { allClasses } from '@/lib/wow/classes';
import { GAME_DATA } from '@/test/gameData';
import { allForumCategories, setForumCategories } from './forumCategories';
import { forumIcon } from './forumIcons';

const MIDNIGHT = 11;
const logo = (name: string) => ({ kind: 'art', path: `expansions/${name}`, wide: true });
const forums = GAME_DATA.forumCategories.categories;

afterEach(() => setForumCategories(forums));

describe('forumIcon', () => {
  it('gives every forum an icon whose file exists', () => {
    for (const c of allForumCategories()) {
      const icon = forumIcon(c.id, MIDNIGHT);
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
    expect(forumIcon(302)).toEqual(logo('vanilla')); // Season of Discovery
    expect(forumIcon(13)).toEqual({ kind: 'glyph', icon: 'nav/news' }); // Customer Support
    expect(forumIcon(999_999)).toEqual({ kind: 'glyph', icon: 'nav/news' });
  });

  it('reads the game from the name', () => {
    expect(forumIcon(254)).toEqual(logo('mop'));
    expect(forumIcon(335)).toEqual(logo('tbc'));
    expect(forumIcon(352)).toEqual(logo('forever')); // its bug report
    expect(forumIcon(296)).toEqual(logo('vanilla')); // Hardcore
  });

  it('follows the live expansion', () => {
    expect(forumIcon(171, MIDNIGHT)).toEqual(logo('midnight'));
    expect(forumIcon(173, MIDNIGHT)).toEqual(logo('midnight')); // Oceanic
    expect(forumIcon(171, 12)).toEqual(logo('tlt'));
  });

  it('gives a PTR forum opened later the right logo', () => {
    const ptr = (id: number, name: string) => ({ ...forums[0]!, id, name, parentId: 23 });
    setForumCategories([
      ...forums,
      ptr(900, 'Burning Crusade Classic Sunwell PTR'),
      ptr(901, 'WoW Forever PTR'),
      ptr(902, 'Midnight: Something New PTR'),
    ]);
    expect(forumIcon(900, MIDNIGHT)).toEqual(logo('tbc'));
    expect(forumIcon(901, MIDNIGHT)).toEqual(logo('forever'));
    expect(forumIcon(902, MIDNIGHT)).toEqual(logo('midnight'));
  });
});
