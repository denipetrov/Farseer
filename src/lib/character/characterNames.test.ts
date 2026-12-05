import { describe, expect, it } from 'vitest';
import { renamedCharacter } from './characterNames';

describe('renamedCharacter', () => {
  it('drops the id Raider.io adds to a renamed character', () => {
    expect(renamedCharacter('Skanepala-303861026')).toBe('Skanepala');
    expect(renamedCharacter('Wörstplâyêr-12')).toBe('Wörstplâyêr');
  });

  it('is null for a name as it is', () => {
    expect(renamedCharacter('Meeres')).toBeNull();
    expect(renamedCharacter('叶落初冬')).toBeNull();
  });
});
