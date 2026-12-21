import type { Visitor } from '@/preferences/visitor';
import { DEFAULT_LOCALE, localeFromBrowser, type LocaleSlug } from './locales';

/**
 * The language for a URL that names none (`/`, `/pvp`, an old link): the one last chosen,
 * else the browser's when it is one of ours, else English. For redirects (`visitor()`).
 */
export function preferredLocale({ preferences, languages }: Visitor): LocaleSlug {
  return preferences.locale ?? localeFromBrowser(languages) ?? DEFAULT_LOCALE.slug;
}
