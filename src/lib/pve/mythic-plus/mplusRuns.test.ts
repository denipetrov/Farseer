import { describe, expect, it } from 'vitest';
import type { MplusRosterMember } from '@/api/pve';
import { rosterByRole, runClock, validateMplusRunsSearch } from './mplusRuns';

const member = (characterName: string, role: MplusRosterMember['role']): MplusRosterMember => ({
  rioCharacterId: 1,
  characterName,
  realmSlug: 'kazzak',
  realmId: null,
  region: 'eu',
  classId: null,
  className: null,
  specId: null,
  specName: null,
  role,
  faction: null,
  anonymized: false,
});

describe('rosterByRole', () => {
  it('splits the five into tank, healer and damage, in their order', () => {
    const r = rosterByRole([
      member('Rooiben', 'healer'),
      member('Farover', 'dps'),
      member('Andymeow', 'tank'),
      member('Casualaddict', 'dps'),
      member('Who', null),
    ]);
    expect(r.tank.map((m) => m.characterName)).toEqual(['Andymeow']);
    expect(r.healer.map((m) => m.characterName)).toEqual(['Rooiben']);
    expect(r.dps.map((m) => m.characterName)).toEqual(['Farover', 'Casualaddict', 'Who']);
  });
});

describe('runClock', () => {
  it('writes hours, minutes and seconds', () => {
    expect(runClock(1_851_441)).toBe('00:30:51');
    expect(runClock(3_734_000)).toBe('01:02:14');
  });
});

describe('validateMplusRunsSearch', () => {
  it('keeps valid values and drops the rest', () => {
    expect(validateMplusRunsSearch({ region: 'eu', dungeon: 'murder-row', page: '3' })).toEqual({
      region: 'eu',
      dungeon: 'murder-row',
      page: 3,
    });
    expect(validateMplusRunsSearch({ region: 'x', dungeon: '<a>', page: '1' })).toEqual({
      region: undefined,
      dungeon: undefined,
      page: undefined,
    });
  });
});
