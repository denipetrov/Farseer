import { describe, expect, it } from 'vitest';
import type { MplusRunMember, MplusTalentPick } from '@/api/pve';
import {
  gear,
  partyOrder,
  partyItemLevel,
  preciseClock,
  runPace,
  talentSummary,
  talentTrees,
  type Talent,
  tierSet,
} from './mplusRun';

describe('preciseClock', () => {
  it('writes hours, minutes, seconds and milliseconds', () => {
    expect(preciseClock(66_491)).toBe('00:01:06.491');
    expect(preciseClock(-1_734_000)).toBe('00:28:54.000');
  });
});

describe('runPace', () => {
  it('says timed or over, by how much, as a share of the timer', () => {
    expect(runPace(66_491, 1_800_000)).toEqual({
      timed: true,
      diffMs: 66_491,
      share: 66_491 / 1_800_000,
    });
    expect(runPace(-1000, null)).toEqual({ timed: false, diffMs: 1000, share: null });
    expect(runPace(null, 1)).toBeNull();
  });
});

const pick = (
  posX: number,
  name: string,
  {
    subTreeId = 0,
    type = 0,
    posY = 1000,
    row = 1,
    col = posX / 600,
    important = false,
    choices = 1,
  } = {},
): MplusTalentPick => ({
  node: {
    id: posX * 10 + posY,
    posX,
    posY,
    subTreeId,
    type,
    row,
    col,
    important,
    entries: Array.from({ length: choices }, (_, i) => ({
      maxRanks: 1,
      spell: { id: posX + i, name: i ? `${name} (other)` : name, icon: name.toLowerCase() },
    })),
  },
  entryIndex: 0,
  rank: 1,
});

describe('talentTrees', () => {
  it('splits a loadout from before hero talents (no sub-tree ids)', () => {
    const old = (posX: number, name: string) => {
      const p = pick(posX, name);
      delete p.node.subTreeId;
      return p;
    };
    const trees = talentTrees([old(1200, 'Class'), old(9000, 'Spec')]);
    expect(trees.classTree.map((t) => t.name)).toEqual(['Class']);
    expect(trees.specTree.map((t) => t.name)).toEqual(['Spec']);
    expect(trees.heroTree).toEqual([]);
  });

  it('splits the class tree, the spec tree and the hero tree', () => {
    const loadout = [
      pick(12000, 'Spec A', { important: true }),
      pick(2400, 'Class A'),
      pick(7200, 'Hero choice', { type: 3 }),
      pick(9000, 'Hero A', { subTreeId: 24 }),
      pick(3000, 'Class B', { type: 2, choices: 2 }),
    ];
    const trees = talentTrees(loadout);
    expect(trees.classTree.map((t) => t.name)).toEqual(['Class A', 'Class B']);
    expect(trees.specTree.map((t) => t.name)).toEqual(['Spec A']);
    expect(trees.heroTree.map((t) => t.name)).toEqual(['Hero A']);
    // Shown: a choice of two (Class B) and an important node (Spec A); not a plain one
    expect(talentSummary(trees.classTree).map((t) => t.name)).toEqual(['Class B']);
    expect(talentSummary(trees.specTree).map((t) => t.name)).toEqual(['Spec A']);
    expect(talentSummary(trees.heroTree)).toEqual([]);
  });

  it('leaves out talents given for free, as Raider.io does', () => {
    const granted = {
      ...pick(9000, 'Holy Armaments', { subTreeId: 49, posY: 400 }),
      grantedNode: true,
    };
    const old = { ...pick(9000, 'Holy Bulwark', { subTreeId: 49, posY: 401 }), grantedNode: true };
    const trees = talentTrees([granted, old, pick(9600, 'Masterwork', { subTreeId: 49 })]);
    expect(trees.heroTree.map((t) => t.name)).toEqual(['Masterwork']);
  });

  it('finds the split by the widest gap without the hero choice node', () => {
    const trees = talentTrees([pick(2400, 'C1'), pick(3000, 'C2'), pick(11000, 'S1')]);
    expect(trees.classTree.map((t) => t.name)).toEqual(['C1', 'C2']);
    expect(trees.specTree.map((t) => t.name)).toEqual(['S1']);
  });
});

describe('gear', () => {
  const member = {
    items: {
      item_level_equipped: 339,
      items: {
        shirt: { name: 'Shirt' },
        head: { name: 'Helm', tier: '36' },
        trinket1: { name: 'Heart' },
      },
    },
  } as unknown as MplusRunMember;

  it('keeps the slots in order without the shirt, and counts the tier set', () => {
    expect(gear(member).map((i) => i.name)).toEqual(['Helm', 'Heart']);
    expect(tierSet(member).pieces).toBe(1);
    expect(partyItemLevel({ roster: [member, { items: null } as unknown as MplusRunMember] })).toBe(
      339,
    );
  });
});

describe('partyOrder', () => {
  it('lists the tank, the healer, then the damage dealers', () => {
    const roster = [{ role: 'dps' }, { role: 'healer' }, { role: 'tank' }, { role: 'dps' }];
    expect(partyOrder(roster).map((m) => m.role)).toEqual(['tank', 'healer', 'dps', 'dps']);
  });
});

describe('talentSummary', () => {
  it('keeps the four notable talents deepest in the tree, in the tree order', () => {
    const talent = (name: string, notable: boolean) => ({ name, notable }) as Talent;
    const tree = ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => talent(n, n !== 'e'));
    expect(talentSummary(tree).map((t) => t.name)).toEqual(['b', 'c', 'd', 'f']);
  });
});

describe('talentTrees order', () => {
  it('reads top to bottom by posY (row counts from the bottom), then left to right', () => {
    const trees = talentTrees([
      pick(3000, 'Bottom', { posY: 6900, row: 1 }),
      pick(3600, 'Top right', { posY: 1500, row: 10 }),
      pick(2400, 'Top left', { posY: 1500, row: 10 }),
      pick(11000, 'Spec'),
    ]);
    expect(trees.classTree.map((t) => t.name)).toEqual(['Top left', 'Top right', 'Bottom']);
  });
});

describe('talent ranks', () => {
  const tiered = (rank: number, entryIndex: number): MplusTalentPick => ({
    node: {
      id: 1,
      posX: 3000,
      subTreeId: 0,
      type: 1,
      entries: [1, 2, 1].map((maxRanks, i) => ({
        maxRanks,
        spell: { id: i, name: 'Apex', icon: 'apex' },
      })),
    },
    entryIndex,
    rank,
  });

  it("counts a tiered node's ranks over all its tiers", () => {
    const at = (pick: MplusTalentPick) => talentTrees([pick, tierEnd]).classTree[0]!;
    const tierEnd = { ...tiered(1, 0), node: { ...tiered(1, 0).node, type: 0, posX: 11000 } };
    expect([at(tiered(4, 2)).rank, at(tiered(4, 2)).maxRanks]).toEqual([4, 4]);
    expect([at(tiered(3, 1)).rank, at(tiered(3, 1)).maxRanks]).toEqual([3, 4]);
  });
});
