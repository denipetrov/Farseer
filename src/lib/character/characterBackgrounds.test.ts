import { describe, expect, it } from 'vitest';
import { characterBackgroundUrl } from './characterBackgrounds';
import { allClasses } from '@/lib/wow/classes';

describe('characterBackgroundUrl', () => {
  it('has a scene for every class', () => {
    expect(
      allClasses()
        .filter((c) => !characterBackgroundUrl(c.id))
        .map((c) => c.slug),
    ).toEqual([]);
  });

  it('matches the user’s file names by letters (deathknight)', () => {
    expect(characterBackgroundUrl(6)).toMatch(/deathknight/);
    expect(characterBackgroundUrl('Demon Hunter')).toMatch(/demonhunter/);
  });

  it('is undefined for an unknown class', () => {
    expect(characterBackgroundUrl(999)).toBeUndefined();
    expect(characterBackgroundUrl(null)).toBeUndefined();
  });
});
