/**
 * A character on Blizzard's World of Warcraft Armory (the user's link, 2026-11-30):
 * `https://worldofwarcraft.blizzard.com/<lang>/worldsoul/<region>/armory/character/<realm>/<name>`,
 * in the site's language (Blizzard's site's language codes; English is en-us in the Americas,
 * en-gb elsewhere). Checked for us and eu, en and de, 2026-11-30. China's characters are on
 * no Blizzard armory: none for them.
 */
import type { LocaleSlug } from '@/i18n/locales';

const ARMORY = 'https://worldofwarcraft.blizzard.com';

const REGIONS = new Set(['us', 'eu', 'kr', 'tw']);

/** Blizzard's site's language for ours, by region where it differs */
function armoryLanguage(locale: LocaleSlug, region: string): string {
  const americas = region === 'us';
  switch (locale) {
    case 'en':
      return americas ? 'en-us' : 'en-gb';
    case 'es':
      return americas ? 'es-mx' : 'es-es';
    case 'pt':
      return 'pt-br';
    case 'ko':
      return 'ko-kr';
    case 'cn':
      return 'zh-tw';
    default:
      return `${locale}-${locale}`;
  }
}

/** The character's Armory page, or null for a region it has none in */
export function armoryUrl(
  region: string,
  realm: string,
  name: string,
  locale: LocaleSlug,
): string | null {
  const r = region.toLowerCase();
  if (!REGIONS.has(r)) return null;
  const path = [r, 'armory', 'character', realm.toLowerCase(), name].map(encodeURIComponent);
  return `${ARMORY}/${armoryLanguage(locale, r)}/worldsoul/${path.join('/')}`;
}

/**
 * The guild's Armory page (the user's link, 2026-12-04):
 * `https://worldofwarcraft.blizzard.com/en-gb/worldsoul/eu/armory/guild/tarren-mill/echo`,
 * the name in lower case. Null for a region it has none in (China).
 */
export function armoryGuildUrl(
  region: string,
  realm: string,
  name: string,
  locale: LocaleSlug,
): string | null {
  const r = region.toLowerCase();
  if (!REGIONS.has(r)) return null;
  const path = [r, 'armory', 'guild', realm.toLowerCase(), name.toLowerCase()].map(
    encodeURIComponent,
  );
  return `${ARMORY}/${armoryLanguage(locale, r)}/worldsoul/${path.join('/')}`;
}
