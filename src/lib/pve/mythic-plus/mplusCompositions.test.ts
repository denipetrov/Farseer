import { describe, expect, it } from 'vitest';
import type { MplusComposition } from '@/api/pve';
import {
  compositionColors,
  matchingCompositions,
  validateMplusCompositionsSearch,
} from './mplusCompositions';

describe('validateMplusCompositionsSearch', () => {
  it('keeps valid values and drops the default top', () => {
    expect(
      validateMplusCompositionsSearch({ region: 'eu', dungeon: 'murder-row', top: 100 }),
    ).toEqual({ region: 'eu', dungeon: 'murder-row', top: 100 });
    expect(validateMplusCompositionsSearch({ top: 1000 }).top).toBeUndefined();
    expect(validateMplusCompositionsSearch({ top: 7, region: 'moon' })).toEqual({
      region: undefined,
      dungeon: undefined,
      top: undefined,
      class: undefined,
      spec: undefined,
    });
  });

  it('takes a class and its spec, in the canonical spelling; no spec without a class', () => {
    expect(validateMplusCompositionsSearch({ class: 'death-knight', spec: 'blood' })).toMatchObject(
      {
        class: 'deathknight',
        spec: 'blood',
      },
    );
    expect(validateMplusCompositionsSearch({ spec: 'blood' }).spec).toBeUndefined();
    expect(validateMplusCompositionsSearch({ class: 'mage', spec: 'blood' }).spec).toBeUndefined();
  });
});

describe('compositionColors', () => {
  it('gives five stops in the members order, muted where unknown', () => {
    const members = [{ classId: 6 }, { classId: 2 }] as MplusComposition['members'];
    const colors = compositionColors(members);
    expect(Object.keys(colors)).toEqual(['--c1', '--c2', '--c3', '--c4', '--c5']);
    expect(colors['--c1']).toBe('var(--color-class-death-knight)');
    expect(colors['--c5']).toBe('var(--color-text-subtle)');
  });
});

describe('matchingCompositions', () => {
  const member = (cls: string, spec: string, classId: number, specId: number, role: string) => ({
    class: cls,
    spec,
    classId,
    specId,
    role,
  });
  const party = (...members: ReturnType<typeof member>[]) => ({ members }) as MplusComposition;
  const bear = party(member('druid', 'guardian', 11, 104, 'tank'));
  const cat = party(member('druid', 'feral', 11, 103, 'dps'));
  const mage = party(member('mage', 'fire', 8, 63, 'dps'));
  const all = [bear, cat, mage];

  it('keeps everything without a filter', () => {
    expect(matchingCompositions(all, {})).toEqual(all);
  });

  it('wants one member matching the class, spec and role together', () => {
    expect(matchingCompositions(all, { cls: 'druid' })).toEqual([bear, cat]);
    expect(matchingCompositions(all, { cls: 'mage', spec: 'fire' })).toEqual([mage]);
    expect(matchingCompositions(all, { cls: 'druid', role: 'melee' })).toEqual([cat]);
    expect(matchingCompositions(all, { role: 'ranged' })).toEqual([mage]);
    expect(matchingCompositions(all, { role: 'tank' })).toEqual([bear]);
  });
});
