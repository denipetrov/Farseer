/**
 * Dates and times as the device writes them (the user, 2026-12-17): the browser's own locale
 * (`Intl` with no locale, which follows the device's language), not the site's language.
 * Browsers don't expose the system's regional settings beyond that. Where the locale can't be
 * read: dd/mm/yyyy and a 24-hour clock.
 */

/** `2026-12-18` (as `<input type="date">` and the form hold it) → a local Date at noon */
const dateOf = (iso: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12) : null;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** dd/mm/yyyy: when the device's format can't be read */
export const fallbackDate = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

/** A form date (`2026-12-18`) in the device's numeric date format; '' when not a date */
export function deviceDate(iso: string, locale?: string): string {
  const d = dateOf(iso);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return fallbackDate(d);
  }
}

/** Whether the device writes a 12-hour clock (with AM/PM); false (24 h) when unknown */
export function deviceHour12(locale?: string): boolean {
  try {
    const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return cycle === 'h11' || cycle === 'h12';
  } catch {
    return false;
  }
}

/** The device's words for AM and PM ('AM' / 'PM' when unknown) */
export function dayPeriods(locale?: string): [string, string] {
  const period = (hour: number) => {
    try {
      return new Intl.DateTimeFormat(locale, { hour: 'numeric', hour12: true })
        .formatToParts(new Date(2026, 0, 1, hour))
        .find((p) => p.type === 'dayPeriod')?.value;
    } catch {
      return undefined;
    }
  };
  return [period(9) ?? 'AM', period(21) ?? 'PM'];
}

/** `19:30` → its hour, minute; null when not a time */
export function parseTime(time: string): { hour: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

export const toTime = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

/** A 24-hour hour → the 12-hour clock's hour (12, 1…11) and whether it is PM */
export const to12 = (hour: number) => ({ hour: hour % 12 || 12, pm: hour >= 12 });

/** The 12-hour clock's hour and AM/PM → the 24-hour hour */
export const from12 = (hour: number, pm: boolean) => (hour % 12) + (pm ? 12 : 0);

/** `19:00` on the device's clock (`7:00 PM` or `19:00`), words in `lang`; as given when not a time */
export function deviceTime(time: string, lang?: string): string {
  const t = parseTime(time);
  if (!t) return time;
  try {
    return new Intl.DateTimeFormat(lang, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: deviceHour12(),
    }).format(new Date(2026, 0, 1, t.hour, t.minute));
  } catch {
    return toTime(t.hour, t.minute);
  }
}

/** A moment (ISO) as a date and time, words in `lang`, on the device's clock */
export const deviceDateTime = (iso: string, lang?: string): string =>
  new Date(iso).toLocaleString(lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: deviceHour12(),
  });
