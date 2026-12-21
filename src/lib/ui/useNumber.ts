import { useCallback } from 'react';
import { useI18n } from '@/i18n/useI18n';

/** Numbers as the page's language writes them ("12,345", "12.345"); options for shares, decimals */
export function useNumber(): (n: number, options?: Intl.NumberFormatOptions) => string {
  const lang = useI18n().locale.htmlLang;
  return useCallback((n, options) => n.toLocaleString(lang, options), [lang]);
}
