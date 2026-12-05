import { describe, expect, it } from 'vitest';
import { enchantmentMap } from './enchantments';

describe('enchantmentMap', () => {
  it('maps enchantment ids to their items, leaving out those without one', () => {
    const map = enchantmentMap([
      { id: 7991, itemId: 243981, itemName: 'Empowered Blessing of Speed', itemIcon: 'vellum' },
      { id: 1, itemId: 0 },
      { id: 2 },
    ]);
    expect([...map]).toEqual([
      [7991, { itemId: 243981, itemName: 'Empowered Blessing of Speed', itemIcon: 'vellum' }],
    ]);
    expect(enchantmentMap(null).size).toBe(0);
  });
});
