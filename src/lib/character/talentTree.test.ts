import { describe, expect, it } from 'vitest';
import type { MplusTalentPick } from '@/api/pve';
import { layTree, playerTrees, type SpecTrees, type TreeNode } from './talentTree';

const node = (id: number, posX: number, posY: number, extra: Partial<TreeNode> = {}): TreeNode => ({
  id,
  name: `N${id}`,
  type: 'single',
  posX,
  posY,
  maxRanks: 1,
  next: [],
  entries: [{ id: id * 10, name: `N${id}`, spellId: id, icon: 'x', maxRanks: 1, type: 'passive' }],
  ...extra,
});

const pick = (id: number, entryId: number, rank = 1, entryIndex = 0): MplusTalentPick => ({
  node: { id, posX: 0, subTreeId: 0, type: 0, entries: [{ id: entryId }] },
  entryIndex,
  rank,
});

describe('layTree', () => {
  it('places nodes on the 600-unit grid from the top left node', () => {
    const tree = layTree([node(1, 1500, 1500), node(2, 2700, 2100)], new Map());
    expect(tree.nodes.map((n) => [n.col, n.row])).toEqual([
      [0, 0],
      [2, 1],
    ]);
    expect([tree.cols, tree.rows]).toEqual([3, 2]);
  });

  it('marks picks full or partial, links active only between picked nodes', () => {
    const tree = layTree(
      [node(1, 0, 0, { next: [2, 3] }), node(2, 0, 600, { maxRanks: 2 }), node(3, 600, 600)],
      new Map([
        [1, pick(1, 10)],
        [2, pick(2, 20)],
      ]),
    );
    expect(tree.nodes.map((n) => n.state)).toEqual(['full', 'partial', 'open']);
    expect(tree.nodes[1]).toMatchObject({ rank: 1, maxRanks: 2 });
    expect(tree.edges.map((e) => e.active)).toEqual([true, false]);
  });

  it('shows a node given to every character (freeNode) as taken, its links active', () => {
    const tree = layTree(
      [node(1, 0, 0, { freeNode: true, next: [2] }), node(2, 0, 600)],
      new Map([[2, pick(2, 20)]]),
    );
    expect(tree.nodes[0]).toMatchObject({ state: 'full', rank: 1, given: true });
    expect(tree.nodes[1]!.given).toBe(false);
    expect(tree.nodes[0]!.picked).not.toBeNull();
    expect(tree.edges.map((e) => e.active)).toEqual([true]);
  });

  it('finds a choice by its entry id; an unpicked choice shows both', () => {
    const choice = node(1, 0, 0, {
      type: 'choice',
      entries: [
        { id: 11, name: 'A', type: 'active' },
        { id: 12, name: 'B', type: 'passive' },
      ],
    });
    const picked = layTree([choice], new Map([[1, pick(1, 12)]])).nodes[0]!;
    expect(picked.shape).toBe('octagon');
    expect(picked.shown.map((e) => e.name)).toEqual(['B']);
    expect(layTree([choice], new Map()).nodes[0]!.shown).toHaveLength(2);
  });

  it('sums an apex talent’s tiers', () => {
    const apex = node(1, 0, 0, {
      type: 'tiered',
      entries: [1, 2, 1].map((maxRanks, i) => ({ id: i, maxRanks, type: 'tierrank' })),
    });
    const laid = layTree([apex], new Map([[1, pick(1, 0, 3)]])).nodes[0]!;
    expect(laid).toMatchObject({ apex: true, rank: 3, maxRanks: 4, state: 'partial' });
  });

  it('leaves out a node that offers no talent (it stretched the grid)', () => {
    const phantom = { ...node(9, 16640, -320), entries: [{ id: 0 }] };
    const tree = layTree([node(1, 1500, 1500), node(2, 2100, 1500), phantom], new Map());
    expect(tree.nodes.map((n) => n.id)).toEqual([1, 2]);
    expect([tree.cols, tree.rows]).toEqual([2, 1]);
  });

  it('shapes abilities square and passives round', () => {
    const active = node(1, 0, 0, { entries: [{ id: 1, type: 'active' }] });
    expect(layTree([active, node(2, 600, 0)], new Map()).nodes.map((n) => n.shape)).toEqual([
      'square',
      'circle',
    ]);
  });
});

describe('playerTrees', () => {
  const spec: SpecTrees = {
    specId: 104,
    classNodes: [node(1, 1500, 1500)],
    specNodes: [node(2, 10500, 1500)],
    heroNodes: [node(3, 7200, 1500, { subTreeId: 24 }), node(4, 600, 5100, { subTreeId: 21 })],
    subTreeNodes: [
      {
        ...node(5, 8700, 900, { type: 'subtree' }),
        entries: [
          { id: 1, name: 'Druid of the Claw', traitSubTreeId: 21 },
          { id: 2, name: 'Elune’s Chosen', traitSubTreeId: 24 },
        ],
      },
    ],
  };

  it('keeps only the chosen hero tree, named', () => {
    const trees = playerTrees([spec], 104, [], 24)!;
    expect(trees.heroTree).toMatchObject({ id: 24, name: 'Elune’s Chosen' });
    expect(trees.heroTree!.nodes.map((n) => n.id)).toEqual([3]);
    expect(trees.classTree.nodes.map((n) => n.id)).toEqual([1]);
  });

  it('is null for an unknown spec, and has no hero tree without a choice', () => {
    expect(playerTrees([spec], 1, [], 24)).toBeNull();
    expect(playerTrees([spec], 104, [], null)!.heroTree).toBeNull();
  });
});
