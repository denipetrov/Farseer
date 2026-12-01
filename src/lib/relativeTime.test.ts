import { describe, expect, it } from 'vitest';
import { relativeTime } from './relativeTime';

describe('relativeTime', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  it('says how long ago, in the largest whole unit', () => {
    expect(relativeTime('2026-11-29T12:00:00Z', 'en-US', now)).toBe('2 days ago');
    expect(relativeTime('2026-12-01T11:00:00Z', 'en-US', now)).toBe('1 hour ago');
    expect(relativeTime('2026-12-01T11:59:30Z', 'en-US', now)).toBe('30 seconds ago');
  });
});
