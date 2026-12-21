import { describe, expect, it } from 'vitest';
import { renamedCharacter, shownName } from './characterNames';

describe('renamedCharacter', () => {
  it('drops the id Raider.io adds to a renamed character', () => {
    expect(renamedCharacter('Skanepala-303861026')).toBe('Skanepala');
    expect(shownName('Wildicute-88680855')).toBe('Wildicute');
    expect(shownName('Bìbà')).toBe('Bìbà');
    expect(renamedCharacter('Wörstplâyêr-12')).toBe('Wörstplâyêr');
  });

  it('is null for a name as it is', () => {
    expect(renamedCharacter('Meeres')).toBeNull();
    expect(renamedCharacter('叶落初冬')).toBeNull();
  });
});
