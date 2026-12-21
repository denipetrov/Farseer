import { describe, expect, it } from 'vitest';
import { validateMplusArchiveSearch } from './mplusParams';

describe('Mythic+ archive URL checks', () => {
  it('keeps a well-formed season and drops anything else', () => {
    expect(validateMplusArchiveSearch({ season: 'season-tww-3' })).toEqual({
      season: 'season-tww-3',
    });
    expect(validateMplusArchiveSearch({})).toEqual({ season: undefined });
    for (const bad of ['Season 3', '<x>', 7, 'a'.repeat(60)]) {
      expect(validateMplusArchiveSearch({ season: bad }).season).toBeUndefined();
    }
  });
});
