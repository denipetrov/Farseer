import { describe, expect, it } from 'vitest';
import { asRepresentedSpecs, validatePveRepresentationSearch } from './pveRepresentation';

describe('validatePveRepresentationSearch', () => {
  it('keeps valid values and drops the rest', () => {
    expect(
      validatePveRepresentationSearch({ region: 'cn', dungeon: 'altar-of-fangs', role: 'healer' }),
    ).toEqual({ region: 'cn', dungeon: 'altar-of-fangs', role: 'healer' });
    expect(
      validatePveRepresentationSearch({ region: 'mars', dungeon: '<b>', role: 'all' }),
    ).toEqual({ region: undefined, dungeon: undefined, role: undefined });
  });
});

describe('asRepresentedSpecs', () => {
  it('turns a 0–100 percent into a 0–1 share, with no hero talents', () => {
    expect(
      asRepresentedSpecs([
        {
          class: 'paladin',
          spec: 'holy',
          classId: 2,
          specId: 65,
          className: 'Paladin',
          specName: 'Holy',
          role: 'healer',
          count: 365649,
          percent: 9.13,
          rolePercent: 45.66,
        },
      ]),
    ).toEqual([
      {
        class: 'paladin',
        spec: 'holy',
        classId: 2,
        specId: 65,
        count: 365649,
        share: 0.0913,
        heroTalentsClassified: 0,
        heroTalents: [],
      },
    ]);
  });
});
