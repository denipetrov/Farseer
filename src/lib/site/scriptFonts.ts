/**
 * The handwriting fonts of the footer's line and the homes' slogans in Korean and Chinese,
 * linked only on pages in those languages (`$locale` route's head). Their `@font-face` lists
 * (one per Unicode subset: ~90 each) were 190 KB of render-blocking CSS on every page when
 * imported with the footer (measured 2026-12-18). Caveat, for every other language, is small
 * and stays imported where it is used.
 */
import nanumPenScript from '@fontsource/nanum-pen-script/400.css?url';
import maShanZheng from '@fontsource/ma-shan-zheng/400.css?url';
import type { LocaleSlug } from '@/i18n/locales';

const SCRIPT_FONT: Partial<Record<LocaleSlug, string>> = { ko: nanumPenScript, cn: maShanZheng };

/** The stylesheet a language's handwriting needs, if any */
export const scriptFontLinks = (locale: LocaleSlug): { rel: string; href: string }[] => {
  const href = SCRIPT_FONT[locale];
  return href ? [{ rel: 'stylesheet', href }] : [];
};
