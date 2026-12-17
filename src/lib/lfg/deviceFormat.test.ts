import { describe, expect, it } from 'vitest';
import {
  deviceDate,
  deviceHour12,
  fallbackDate,
  from12,
  parseTime,
  to12,
  toTime,
} from './deviceFormat';

describe('device date and time format', () => {
  it('writes a date in the locale’s own order, dd/mm/yyyy as the fallback', () => {
    expect(deviceDate('2026-12-18', 'en-GB')).toBe('18/12/2026');
    expect(deviceDate('2026-12-18', 'en-US')).toBe('12/18/2026');
    expect(deviceDate('2026-12-18', 'de-DE')).toBe('18.12.2026');
    expect(deviceDate('nope')).toBe('');
    expect(fallbackDate(new Date(2026, 0, 5))).toBe('05/01/2026');
  });

  it('reads the clock: 12 hours in the US, 24 in most of Europe', () => {
    expect(deviceHour12('en-US')).toBe(true);
    expect(deviceHour12('en-GB')).toBe(false);
    expect(deviceHour12('de-DE')).toBe(false);
  });

  it('moves between the 24- and 12-hour clocks', () => {
    expect(parseTime('19:30')).toEqual({ hour: 19, minute: 30 });
    expect(parseTime('')).toBeNull();
    expect(toTime(7, 5)).toBe('07:05');
    expect(to12(0)).toEqual({ hour: 12, pm: false });
    expect(to12(12)).toEqual({ hour: 12, pm: true });
    expect(to12(19)).toEqual({ hour: 7, pm: true });
    expect(from12(12, false)).toBe(0);
    expect(from12(12, true)).toBe(12);
    expect(from12(7, true)).toBe(19);
  });
});
