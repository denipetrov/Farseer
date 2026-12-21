import { describe, expect, it } from 'vitest';
import { timeZoneChoices, zoneOffset } from './timeZones';

const WINTER = new Date('2026-01-15T12:00:00Z');

describe('time zones', () => {
  it('reads a zone’s offset', () => {
    expect(zoneOffset('Europe/Berlin', WINTER)).toBe(60);
    expect(zoneOffset('America/New_York', WINTER)).toBe(-300);
    expect(zoneOffset('Asia/Kolkata', WINTER)).toBe(330);
    expect(zoneOffset('UTC', WINTER)).toBe(0);
  });

  it('lists every zone west to east, labelled with its offset, the kept one included', () => {
    const list = timeZoneChoices('Europe/Sofia', WINTER);
    expect(list.length).toBeGreaterThan(100);
    expect(list.find((z) => z.id === 'Europe/Sofia')?.label).toBe('(UTC+02:00) Europe/Sofia');
    expect(list.find((z) => z.id === 'America/New_York')?.label).toBe(
      '(UTC-05:00) America/New York',
    );
    const offsets = list.map((z) => z.offset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });
});
