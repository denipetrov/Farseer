import { useMemo } from 'react';
import { useI18n } from '@/i18n/useI18n';
import { useNow, useTimeZone } from './clock';
import { relativeTime } from './relativeTime';

/**
 * Dates and times in the page's language, drawn with the page's clock and zone (`clock.ts`):
 * the server's while the page hydrates, the browser's after. Use these in render instead of
 * `toLocaleString`, `Intl.DateTimeFormat` or `relativeTime` with the live clock.
 */
export interface Dates {
  /** Epoch ms the page is drawn at */
  now: number;
  /** "3 weeks ago", "in 2 days" */
  ago: (iso: string) => string;
  /** The date and time, as the language writes them (a tooltip under `ago`) */
  dateTime: (iso: string) => string;
  /** With these fields; a `timeZone` here wins (UTC for dates Soulseeker gives as UTC days) */
  format: (date: string | number | Date, options: Intl.DateTimeFormatOptions) => string;
}

export function useDates(): Dates {
  const { locale } = useI18n();
  const now = useNow();
  const timeZone = useTimeZone();
  const lang = locale.htmlLang;
  return useMemo(() => {
    // While on the server's clock (a zone is given), the time of day on a 24-hour clock:
    // Node's and the browsers' locale data write day periods differently (Node 24's Korean
    // "PM", Edge's "오후"), and those differences break hydration. The browser's own style
    // after.
    const base: Intl.DateTimeFormatOptions = timeZone ? { timeZone, hourCycle: 'h23' } : {};
    return {
      now,
      ago: (iso) => relativeTime(iso, lang, now),
      dateTime: (iso) => new Date(iso).toLocaleString(lang, base),
      format: (date, options) =>
        new Intl.DateTimeFormat(lang, { ...base, ...options }).format(new Date(date)),
    };
  }, [now, timeZone, lang]);
}
