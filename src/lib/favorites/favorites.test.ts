import { describe, expect, it } from 'vitest';
import {
  MAX_FAVORITES,
  characterKey,
  favoriteCharacters,
  favoriteGuilds,
  hasCharacter,
  toggleCharacter,
  toggleGuild,
} from './favorites';

const biba = { region: 'eu', realm: 'kazzak', name: 'Biba' };
const echo = { id: 1047044, region: 'eu', realm: 'tarren-mill', name: 'Echo' };

describe('favorites', () => {
  it('keys a character as Soulseeker does: the name NFC-normalised and lowercased', () => {
    expect(characterKey(biba)).toBe('eu/kazzak/biba');
    // "Lúnà" typed with combining accents is the same favorite
    expect(characterKey({ region: 'EU', realm: 'kazzak', name: 'Lúnà' })).toBe(
      characterKey({ region: 'eu', realm: 'kazzak', name: 'Lúnà' }),
    );
  });

  it('stars and unstars a character, whatever the case of its name', () => {
    const on = toggleCharacter([], biba);
    expect(on).toEqual([biba]);
    expect(hasCharacter(on, { ...biba, name: 'BIBA' })).toBe(true);
    expect(toggleCharacter(on, { ...biba, name: 'biba' })).toEqual([]);
  });

  it('adds nothing once fifty are starred, but still takes one off', () => {
    const full = Array.from({ length: MAX_FAVORITES }, (_, i) => ({ ...biba, name: `C${i}` }));
    expect(toggleCharacter(full, biba)).toHaveLength(MAX_FAVORITES);
    expect(toggleCharacter(full, full[0]!)).toHaveLength(MAX_FAVORITES - 1);
    const guilds = Array.from({ length: MAX_FAVORITES }, (_, i) => ({ ...echo, id: i + 1 }));
    expect(toggleGuild(guilds, { ...echo, id: 999 })).toHaveLength(MAX_FAVORITES);
  });

  it('stars and unstars a guild by its id', () => {
    expect(toggleGuild([], echo)).toEqual([echo]);
    expect(toggleGuild([echo], { ...echo, name: 'Renamed' })).toEqual([]);
  });

  it('cleans what storage holds: well-formed, once each, nothing else kept', () => {
    expect(
      favoriteCharacters([
        { ...biba, junk: 1 },
        { ...biba, name: 'BIBA' },
        { region: 'eu', realm: '', name: 'X' },
        'Biba',
        null,
      ]),
    ).toEqual([biba]);
    expect(favoriteCharacters('nope')).toEqual([]);
    expect(
      favoriteGuilds([echo, { ...echo }, { ...echo, id: -1 }, { ...echo, id: 1.5 }, { id: 2 }]),
    ).toEqual([echo]);
  });
});
