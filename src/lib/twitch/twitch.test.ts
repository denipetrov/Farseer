import { describe, expect, it } from 'vitest';
import { playerUrl } from './twitch';

describe('playerUrl', () => {
  it('names the channel and the page that embeds it', () => {
    const url = new URL(playerUrl('some_streamer', 'rankwarden.gg'));
    expect(url.origin).toBe('https://player.twitch.tv');
    expect(url.searchParams.get('channel')).toBe('some_streamer');
    expect(url.searchParams.get('parent')).toBe('rankwarden.gg');
    expect(url.searchParams.get('autoplay')).toBe('true');
    expect(url.searchParams.get('muted')).toBe('true');
  });
});
