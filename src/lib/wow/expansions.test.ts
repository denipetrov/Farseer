import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '@/test/gameData';
import { expansionIdOf } from './expansions';

const list = GAME_DATA.expansions.expansions;

describe('expansionIdOf', () => {
  it('finds an expansion by the name its PvP titles give it', () => {
    expect(expansionIdOf(list, 'Midnight')).toBe(11);
    expect(expansionIdOf(list, 'Battle for Azeroth')).toBe(7);
    expect(expansionIdOf(list, 'Warlords')).toBe(5);
    expect(expansionIdOf(list, 'The Burning Crusade')).toBe(1);
  });

  it('is null for an unknown name or no list', () => {
    expect(expansionIdOf(list, 'Bard Season')).toBeNull();
    expect(expansionIdOf(undefined, 'Midnight')).toBeNull();
  });
});
