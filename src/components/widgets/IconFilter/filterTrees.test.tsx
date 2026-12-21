import { describe, expect, it } from 'vitest';
import type { Translate } from '@/i18n/messages';
import { SEASONS_ELSEWHERE, seasonTree } from './filterTrees';

const t = ((key: string) => key) as Translate;

describe('seasonTree', () => {
  it('groups the seasons under their expansions, oldest first, the unknown last', () => {
    const tree = seasonTree(
      [
        { id: '42', label: 'Venomous', expansionId: 11 },
        { id: '41', label: 'Galactic', expansionId: 11 },
        { id: '40', label: 'Astral', expansionId: null },
        { id: '8', label: 'Wrathful', expansionId: 2 },
      ],
      t,
      (id) => `expansion ${id}`,
    );
    expect(tree.map((e) => [e.id, e.label, e.wide ?? false, e.text ?? false])).toEqual([
      ['2', 'expansion 2', true, false],
      ['11', 'expansion 11', true, false],
      [SEASONS_ELSEWHERE, 'rewards.earlier', false, true],
    ]);
    expect(tree[1]!.children!.map((s) => [s.id, s.label, s.text])).toEqual([
      ['41', 'Galactic', true],
      ['42', 'Venomous', true],
    ]);
    expect(tree[2]!.children!.map((s) => s.id)).toEqual(['40']);
  });
});
