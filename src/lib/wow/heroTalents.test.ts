import { describe, expect, it } from 'vitest';
import { iconNames } from '@/lib/assets/assets';
import { GAME_DATA } from '@/test/gameData';
import { applyGameData } from './gameData';
import { allClasses } from './classes';
import {
  allHeroTrees,
  heroTreeFile,
  heroTreeIconUrl,
  resolveHeroTree,
  setHeroTreeTable,
} from './heroTalents';
import { classFolder } from './specs';

describe('resolveHeroTree', () => {
  it.each(allHeroTrees().map((h) => [h.name, h.id] as const))('"%s" (id %i)', (name, id) => {
    expect(resolveHeroTree(name)?.id).toBe(id); // PvP boards: heroTalents
    expect(resolveHeroTree(id)?.name).toBe(name);
    expect(resolveHeroTree({ id, name })?.id).toBe(id); // Blizzard heroTalentTree
  });

  it('matches names loosely and prefers the id', () => {
    expect(resolveHeroTree('sanlayn')?.id).toBe(31);
    expect(resolveHeroTree('ELUNES CHOSEN')?.id).toBe(24);
    expect(resolveHeroTree({ id: 31, name: 'San’layn (localised)' })?.id).toBe(31);
  });

  it('returns null for unknown or missing data (Mythic+ has heroTalents: null)', () => {
    for (const input of [null, undefined, '', 'Bard', 999, { id: null, name: null }, {}]) {
      expect(resolveHeroTree(input)).toBeNull();
    }
  });

  it('knows the trees Soulseeker lists (the fixture: 41, by id)', () => {
    expect(allHeroTrees()).toHaveLength(41);
    expect(allHeroTrees().map((h) => h.id)).toEqual(
      [...allHeroTrees().map((h) => h.id)].sort((a, b) => a - b),
    );
  });

  it('leaves out Blizzard’s placeholders and folds the shaman’s repeated ids into one tree', () => {
    expect(resolveHeroTree('Blue [DNT]')).toBeNull();
    expect(resolveHeroTree(9)).toBeNull();
    for (const [id, same] of [
      [70, 55],
      [73, 55],
      [71, 54],
      [75, 56],
    ] as const)
      expect(resolveHeroTree(id)?.id).toBe(same);
  });

  it('takes a tree Soulseeker adds, with no deploy', () => {
    setHeroTreeTable([
      { classSlug: 'mage', slug: 'fire', heroTalents: [{ id: 999, name: 'Emberwright' }] },
    ]);
    expect(resolveHeroTree('Emberwright')).toMatchObject({ id: 999, classSlug: 'mage' });
    // The fixture's trees again, for the other tests
    applyGameData({ classes: GAME_DATA.classesAndSpecs });
    expect(resolveHeroTree('Emberwright')).toBeNull();
  });

  it('has unique ids and names', () => {
    expect(new Set(allHeroTrees().map((h) => h.id)).size).toBe(allHeroTrees().length);
    expect(new Set(allHeroTrees().map((h) => h.name)).size).toBe(allHeroTrees().length);
  });
});

describe('hero talent icons', () => {
  it('builds file names from tree names', () => {
    const file = (name: string) => heroTreeFile(resolveHeroTree(name)!);
    expect(file("San'layn")).toBe('sanlayn');
    expect(file("Elune's Chosen")).toBe('elunes-chosen');
    expect(file('Fel-Scarred')).toBe('fel-scarred');
    expect(file('Rider of the Apocalypse')).toBe('rider-of-the-apocalypse');
  });

  it('every tree has its icon, and every file is a tree of that class', () => {
    for (const h of allHeroTrees()) expect(heroTreeIconUrl(h.id)).toBeDefined();
    for (const c of allClasses()) {
      const files = new Set(
        allHeroTrees()
          .filter((h) => h.classSlug === c.slug)
          .map((h) => heroTreeFile(h)),
      );
      expect(iconNames(`hero-talents/${classFolder(c)}`).filter((n) => !files.has(n))).toEqual([]);
    }
  });

  it('resolves to the class folder', () => {
    expect(heroTreeIconUrl('Trickster')).toMatch(/hero-talents\/rogue\/trickster\.webp/);
    expect(heroTreeIconUrl({ id: 126, name: 'Void-Scarred' })).toMatch(
      /hero-talents\/demon-hunter\/void-scarred\.webp/,
    );
  });
});
