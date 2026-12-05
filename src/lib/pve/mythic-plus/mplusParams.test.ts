import { describe, expect, it } from 'vitest';
import { validateArchiveSearch } from './mplusParams';

describe('Mythic+ archive URL checks', () => {
  it('keeps a well-formed season and drops anything else', () => {
    expect(validateArchiveSearch({ season: 'season-tww-3' })).toEqual({ season: 'season-tww-3' });
    expect(validateArchiveSearch({})).toEqual({ season: undefined });
    for (const bad of ['Season 3', '<x>', 7, 'a'.repeat(60)]) {
      expect(validateArchiveSearch({ season: bad }).season).toBeUndefined();
    }
  });
});
