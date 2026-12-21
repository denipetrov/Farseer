import { describe, expect, it } from 'vitest';
import { splitBattletag } from './battletag';

describe('splitBattletag', () => {
  it('splits the name from the number', () => {
    expect(splitBattletag('Farseer#2187')).toEqual({ name: 'Farseer', number: '#2187' });
  });

  it('keeps a tag without a number whole', () => {
    expect(splitBattletag('Farseer')).toEqual({ name: 'Farseer', number: null });
    expect(splitBattletag('#123')).toEqual({ name: '#123', number: null });
  });
});
