import { describe, expect, it } from 'vitest';
import { allSpecs } from '@/lib/wow/specs';
import { talentBackgroundUrl } from './talentBackgrounds';

describe('talentBackgroundUrl', () => {
  it('has a background for every spec', () => {
    const missing = allSpecs()
      .filter((sp) => !talentBackgroundUrl(sp.id))
      .map((sp) => `${sp.classSlug}/${sp.slug}`);
    expect(missing).toEqual([]);
  });

  it('matches the user’s file names by letters (beast-mastery, deathknight)', () => {
    expect(talentBackgroundUrl(253)).toMatch(/beast-mastery/);
    expect(talentBackgroundUrl(250)).toMatch(/deathknight\/blood/);
  });

  it('is undefined for an unknown spec', () => {
    expect(talentBackgroundUrl(1)).toBeUndefined();
    expect(talentBackgroundUrl(null)).toBeUndefined();
  });
});
