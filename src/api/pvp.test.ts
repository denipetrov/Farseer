import { describe, expect, it } from 'vitest';
import { currentPvpSeason, type PvpSeason } from './pvp';

const season = (seasonId: number, current: boolean): PvpSeason => ({
  seasonId,
  name: null,
  current,
  brackets: [],
  regions: {},
});

describe('currentPvpSeason', () => {
  it('is the live season, wherever it is in the list', () => {
    expect(currentPvpSeason([season(41, false), season(42, true)])?.seasonId).toBe(42);
    expect(currentPvpSeason([season(42, true), season(41, false)])?.seasonId).toBe(42);
  });

  it('is the new season while the old one is still live in another region', () => {
    const rollover = [season(43, true), season(42, true), season(41, false)];
    expect(currentPvpSeason(rollover)?.seasonId).toBe(43);
    expect(currentPvpSeason(rollover.reverse())?.seasonId).toBe(43);
  });

  it('is nothing between seasons, or before the list loads', () => {
    expect(currentPvpSeason([season(42, false)])).toBeUndefined();
    expect(currentPvpSeason(undefined)).toBeUndefined();
  });
});
