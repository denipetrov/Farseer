import { describe, expect, it } from 'vitest';
import { favoriteLogins, MAX_TWITCH_FAVORITES, toggleFavorite } from './favorites';

describe('favoriteLogins', () => {
  it('keeps valid logins, lowercased, once each', () => {
    expect(favoriteLogins(['Summit1G', 'summit1g', 'guzu', 'not a login', 7, null])).toEqual([
      'summit1g',
      'guzu',
    ]);
  });

  it('keeps at most ten', () => {
    const many = Array.from({ length: 14 }, (_, i) => `streamer_${i}`);
    expect(favoriteLogins(many)).toHaveLength(MAX_TWITCH_FAVORITES);
  });

  it('reads anything else as none', () => {
    expect(favoriteLogins('summit1g')).toEqual([]);
    expect(favoriteLogins(undefined)).toEqual([]);
  });
});

describe('toggleFavorite', () => {
  it('stars and unstars', () => {
    expect(toggleFavorite(['guzu'], 'Summit1g')).toEqual(['guzu', 'summit1g']);
    expect(toggleFavorite(['guzu', 'summit1g'], 'guzu')).toEqual(['summit1g']);
  });

  it('adds none past ten, but still removes', () => {
    const full = Array.from({ length: MAX_TWITCH_FAVORITES }, (_, i) => `streamer_${i}`);
    expect(toggleFavorite(full, 'one_more')).toEqual(full);
    expect(toggleFavorite(full, 'streamer_0')).toHaveLength(MAX_TWITCH_FAVORITES - 1);
  });
});
