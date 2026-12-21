/** Twitch's addresses for the streams widget (`components/twitch/TwitchWidget`) */

/** Twitch's World of Warcraft category (retail, Classic and Forever together) */
export const TWITCH_WOW_DIRECTORY = 'https://www.twitch.tv/directory/category/world-of-warcraft';

/**
 * Twitch's embedded player for a channel, playing at once with the sound off (browsers allow
 * only muted autoplay; the visitor turns it on in the player). `parent` is the page's host name: Twitch plays
 * only on the sites it names (rankwarden.gg, localhost in development).
 */
export function playerUrl(login: string, parent: string): string {
  const q = new URLSearchParams({ channel: login, parent, autoplay: 'true', muted: 'true' });
  return `https://player.twitch.tv/?${q}`;
}
