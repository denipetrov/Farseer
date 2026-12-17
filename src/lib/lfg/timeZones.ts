/**
 * Every time zone the browser knows (IANA names), for a guild's schedule (the user,
 * 2026-12-17: a dropdown of all of them), each with its UTC offset now, west to east.
 */

export interface TimeZoneChoice {
  /** `Europe/Berlin` */
  id: string;
  /** `(UTC+01:00) Europe/Berlin` */
  label: string;
  /** Minutes east of UTC now */
  offset: number;
}

/** A zone's offset from UTC at `at`, in minutes; 0 when the browser can't say */
export function zoneOffset(zone: string, at = new Date()): number {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    const m = part && /GMT([+-])(\d{2}):(\d{2})/.exec(part);
    return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  } catch {
    return 0;
  }
}

const formatOffset = (minutes: number) => {
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
};

/**
 * The browser's time zones (`Intl.supportedValuesOf`), with `keep` (the current value) always
 * among them; only `keep` and UTC where the browser can't list them.
 */
export function timeZoneChoices(keep?: string, at = new Date()): TimeZoneChoice[] {
  let zones: string[];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = [];
  }
  const all = new Set([...zones, 'UTC', ...(keep ? [keep] : [])]);
  return [...all]
    .map((id) => {
      const offset = zoneOffset(id, at);
      return { id, offset, label: `(${formatOffset(offset)}) ${id.replace(/_/g, ' ')}` };
    })
    .sort((a, b) => a.offset - b.offset || a.id.localeCompare(b.id));
}
