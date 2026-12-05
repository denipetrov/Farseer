import { describe, expect, it } from 'vitest';
import type { PveCharacter } from '@/api/pve';
import type { PvpCharacter } from '@/api/pvp';
import {
  compareSets,
  formatCompareRef,
  mark,
  nodeKey,
  parseCompareKind,
  parseCompareRef,
  pveCompareSets,
  enchantKey,
  pvpTalentsFor,
  sameActiveSpec,
  talentKey,
  talentsFor,
  type CompareSets,
} from './compare';

describe('compare refs', () => {
  it('reads and writes region/realm/name', () => {
    const ref = parseCompareRef('US/Demon-Soul/Manongauz');
    expect(ref).toEqual({ region: 'us', realm: 'demon-soul', name: 'Manongauz' });
    expect(formatCompareRef(ref!)).toBe('us/demon-soul/Manongauz');
  });

  it('refuses anything else', () => {
    for (const v of [undefined, '', 'us/demon-soul', 'us/demon soul/x', 'usa/x/y', 'a/b/c/d'])
      expect(parseCompareRef(v)).toBeNull();
  });
});

const character = {
  character: { activeSpec: { id: 65, name: 'Holy' } },
  brackets: [{ bracket: '3v3' }, { bracket: 'shuffle-paladin-holy' }, { bracket: 'other' }],
  specializations: {
    activeSpecialization: { id: 65, name: 'Holy' },
    activeHeroTalentTree: null,
    specializations: [
      {
        specialization: { id: 65, name: 'Holy' },
        pvpTalentSlots: [
          { slotNumber: 2, selected: { talent: { id: 640, name: 'Divine Vision' } } },
          { slotNumber: 3, selected: null },
        ],
        loadout: {
          talentLoadoutCode: null,
          heroTalentTree: null,
          classTalents: [
            { id: 1, rank: 1, tooltip: { spell_tooltip: { spell: { id: 10, name: 'A' } } } },
          ],
          specTalents: [],
          heroTalents: [],
        },
      },
    ],
  },
  equipment: {
    items: [
      {
        item: { id: 100 },
        slot: { type: 'HEAD', name: 'Head' },
        name: 'Helm',
        enchantments: [{ enchantment_id: 7991 }],
        sockets: [{ item: { id: 240902, name: 'Gem' } }],
      },
      {
        item: { id: 200 },
        slot: { type: 'WAIST', name: 'Waist' },
        name: 'Belt',
        limit_category: 'Unique-Equipped: Embellished (2)',
        spells: [{ spell: { id: 1283697, name: 'Arcanoweave Lining' } }],
      },
      {
        item: { id: 300 },
        slot: { type: 'TRINKET_1', name: 'Trinket' },
        name: 'Badge',
        // An equip effect, not an embellishment
        spells: [{ spell: { id: 345228, name: "Gladiator's Badge" } }],
      },
    ],
  },
} as unknown as PvpCharacter;

describe('compareSets', () => {
  const sets = compareSets(character);

  it('collects gear, enchants, gems and embellishments', () => {
    expect([...sets.items]).toEqual([100, 200, 300]);
    expect([...sets.enchants]).toEqual([7991]);
    expect([...sets.gems]).toEqual([240902]);
    expect([...sets.embellishments]).toEqual([1283697]);
  });

  it('keys talents by node and spell, per spec, falling back to the active spec', () => {
    expect([...talentsFor(sets, 65)]).toEqual([talentKey(1, 10), nodeKey(1)]);
    expect([...talentsFor(sets, 70)]).toEqual([talentKey(1, 10), nodeKey(1)]);
  });

  it('keys PvP talents by talent id, whatever the slot', () => {
    expect([...pvpTalentsFor(sets, 65)]).toEqual([640]);
    expect([...pvpTalentsFor(sets, 70)]).toEqual([640]);
  });

  it('lists the brackets rated, by kind', () => {
    expect([...sets.bracketKinds]).toEqual(['3v3', 'shuffle']);
  });

  it('marks what the other has green, the rest red', () => {
    expect(mark(sets.items, 100)).toBe('same');
    expect(mark(sets.items, 999)).toBe('diff');
  });
});

describe('sameActiveSpec', () => {
  const sets = (activeSpecId: number | null) => ({ activeSpecId }) as CompareSets;
  it('marks only two characters of one spec; an unknown spec counts as the same', () => {
    expect(sameActiveSpec(sets(70), sets(70))).toBe(true);
    expect(sameActiveSpec(sets(70), sets(65))).toBe(false);
    expect(sameActiveSpec(sets(null), sets(65))).toBe(true);
  });
});

describe('pveCompareSets', () => {
  const data = {
    character: { activeSpecId: 65 },
    gear: {
      items: {
        head: {
          item_id: 100,
          name: 'Helm',
          enchants_detail: [{ id: 200, name: 'Enchant Helm - X' }],
          gems_detail: [{ id: 300, name: '16 Crit' }, { name: 'no id' }],
        },
        trinket1: { name: 'No id' },
      },
    },
    talentLoadout: {
      loadout_spec_id: 65,
      class_talents: [
        {
          node: { id: 1, entries: [{ spell: { id: 11 } }, { spell: { id: 12 } }] },
          entryIndex: 1,
          rank: 1,
        },
      ],
    },
  } as unknown as PveCharacter;

  it('collects Raider.io’s gear and the active loadout, with the embellishments given', () => {
    const sets = pveCompareSets(data, new Set([999]));
    expect([...sets.items]).toEqual([100]);
    expect([...sets.enchants]).toEqual([200]);
    expect([...sets.gems]).toEqual([300]);
    expect([...sets.embellishments]).toEqual([999]);
    expect([...sets.talents.get(65)!]).toEqual(['1:12', '1:*']);
    expect(sets.activeSpecId).toBe(65);
  });

  it('takes the loadout’s spec over a stale profile spec', () => {
    const respecced = { ...data, character: { activeSpecId: 66 } } as PveCharacter;
    const sets = pveCompareSets(respecced, new Set());
    expect(sets.activeSpecId).toBe(65);
    expect(sets.talents.has(65)).toBe(true);
  });

  it('keys an enchant by Blizzard’s enchantment, else its item', () => {
    expect(enchantKey({ id: 5, enchantmentId: 7 })).toBe(7);
    expect(enchantKey({ id: 5, enchantmentId: null })).toBe(5);
  });
});

describe('parseCompareKind', () => {
  it('compares guilds only when asked, characters otherwise', () => {
    expect(parseCompareKind('guild')).toBe('guild');
    expect(parseCompareKind(undefined)).toBe('character');
    expect(parseCompareKind('both')).toBe('character');
  });
});
