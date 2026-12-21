import { describe, expect, it } from 'vitest';
import type { MplusCutoffAnalysis, MplusRegionCutoffs } from '@/api/pve';
import {
  cutoffHistory,
  factionPopulations,
  keystoneRows,
  scoreAxis,
  validateMplusCutoffsSearch,
} from './mplusCutoffs';

describe('validateMplusCutoffsSearch', () => {
  it('keeps a known region only', () => {
    expect(validateMplusCutoffsSearch({ region: 'eu' })).toEqual({ region: 'eu' });
    expect(validateMplusCutoffsSearch({ region: 'moon' })).toEqual({ region: undefined });
  });
});

describe('factionPopulations', () => {
  it('orders both factions together, Horde, Alliance', () => {
    const populations = [{ faction: 'alliance' }, { faction: 'all' }, { faction: 'horde' }];
    const analysis = { populations } as MplusCutoffAnalysis;
    expect(factionPopulations(analysis).map((p) => p.faction)).toEqual([
      'all',
      'horde',
      'alliance',
    ]);
  });
});

describe('cutoffHistory', () => {
  it('sorts by date and counts the days from the first', () => {
    const analysis = {
      history: [
        { date: '2026-08-22', population: 2, cutoffs: [{ percentile: 1, score: 20 }] },
        { date: '2026-08-19', population: 1, cutoffs: [{ percentile: 1, score: 10 }] },
      ],
    } as MplusCutoffAnalysis;
    expect(cutoffHistory(analysis)).toEqual([
      { date: '2026-08-19', day: 0, scores: { 1: 10 } },
      { date: '2026-08-22', day: 3, scores: { 1: 20 } },
    ]);
  });
});

describe('scoreAxis', () => {
  it('rounds around the scores shown', () => {
    const { from, to, ticks } = scoreAxis(2625, 4131);
    expect(from).toBeLessThanOrEqual(2625);
    expect(to).toBeGreaterThanOrEqual(4131);
    expect(ticks[0]).toBe(from);
    expect(ticks.at(-1)).toBe(to);
    expect(ticks.length).toBeLessThanOrEqual(9);
  });

  it('still spans a step when every score is equal', () => {
    const { from, to } = scoreAxis(1000, 1000);
    expect(to).toBeGreaterThan(from);
  });
});

describe('keystoneRows', () => {
  it('lists the titles awarded, highest first', () => {
    const cutoffs = {
      keystones: {
        keystoneExplorer: { score: 1000, all: { populationFraction: 0.7 } },
        keystoneMyth: { score: 3400, all: { populationFraction: 0.05 } },
        // A title added since: its name from its key
        keystoneTitan: { score: 4000, all: { populationFraction: 0.01 } },
      },
    } as unknown as MplusRegionCutoffs;
    expect(keystoneRows(cutoffs).map((r) => [r.title, r.score, r.all])).toEqual([
      ['Keystone Titan', 4000, 0.01],
      ['Keystone Myth', 3400, 0.05],
      ['Keystone Explorer', 1000, 0.7],
    ]);
    expect(keystoneRows(undefined)).toEqual([]);
  });
});
