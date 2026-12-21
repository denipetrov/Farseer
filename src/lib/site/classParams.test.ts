import { describe, expect, it } from 'vitest';
import { isClassRoleParams, isSpecParams } from './classParams';

describe('class page URL checks', () => {
  it('accepts a spec of the class, and a role the class plays', () => {
    expect(isSpecParams({ class: 'mage', spec: 'fire' })).toBe(true);
    expect(isSpecParams({ class: 'mage', spec: 'holy' })).toBe(false);
    expect(isClassRoleParams({ class: 'druid', role: 'melee' })).toBe(true);
    expect(isClassRoleParams({ class: 'mage', role: 'tank' })).toBe(false);
  });

  it('accepts "all" for the whole class, and only for a real class', () => {
    expect(isSpecParams({ class: 'mage', spec: 'all' })).toBe(true);
    expect(isClassRoleParams({ class: 'druid', role: 'all' })).toBe(true);
    expect(isSpecParams({ class: 'nope', spec: 'all' })).toBe(false);
    expect(isClassRoleParams({ class: 'nope', role: 'all' })).toBe(false);
  });
});
