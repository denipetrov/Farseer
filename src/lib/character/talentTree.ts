/**
 * Full talent trees (the user, 2026-11-30): the game's class, spec and hero trees, every
 * node in its place with its links, and a player's loadout drawn on them.
 *
 * Raider.io's loadout (a run's `talentLoadout.loadout`) lists only the nodes picked, so the
 * trees themselves come from Raidbots' copy of the game's data:
 * `https://www.raidbots.com/static/data/live/talents.json` (open to other sites,
 * `Access-Control-Allow-Origin: *`; ~260 KB compressed, cached an hour by its CDN). One
 * entry per spec; nodes carry the game's ids, which Raider.io's picks share (`node.id`,
 * entry ids), and positions on a 600-unit grid (Raider.io's `posX`/`posY` differ by a unit
 * or two). Checked against ten players' loadouts, 2026-11-30: 2 of 773 picks (older nodes)
 * are not in the trees and are left out.
 */
import { queryOptions } from '@tanstack/react-query';
import type { MplusTalentPick } from '@/api/pve';

const TREES_URL = 'https://www.raidbots.com/static/data/live/talents.json';

/** One talent a node offers (a choice node has two) */
export interface TreeEntry {
  id: number;
  name?: string;
  spellId?: number;
  icon?: string;
  maxRanks?: number;
  /** 'active' | 'passive' | 'tierrank' (an apex talent's tier) */
  type?: string;
  /** The hero tree choice's entries: the hero tree each one opens */
  traitSubTreeId?: number;
}

export interface TreeNode {
  id: number;
  name: string;
  /** 'single' | 'choice' | 'tiered' (an apex talent) | 'subtree' (the hero tree choice) */
  type: string;
  posX: number;
  posY: number;
  maxRanks?: number;
  next: number[];
  entries: TreeEntry[];
  /** Hero nodes: the hero tree they belong to (Blizzard's id, as `heroSubTreeId`) */
  subTreeId?: number;
  /** Given to every character of the spec (not picked with points) */
  freeNode?: boolean;
}

/** One spec's trees, as Raidbots gives them */
export interface SpecTrees {
  specId: number;
  classNodes: TreeNode[];
  specNodes: TreeNode[];
  heroNodes: TreeNode[];
  subTreeNodes: TreeNode[];
}

/**
 * Every spec's trees: one file, asked for once per visit (and on its CDN's hour). Kept
 * while the page lives: a run's five players and every other run share it.
 */
export const talentTreesQuery = () =>
  queryOptions({
    queryKey: ['raidbots', 'talents'],
    // Raidbots' table, megabytes: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: async (): Promise<SpecTrees[]> => {
      const res = await fetch(TREES_URL);
      if (!res.ok) throw new Error(`Raidbots talents: ${res.status}`);
      return (await res.json()) as SpecTrees[];
    },
    staleTime: 60 * 60_000,
    gcTime: Infinity,
    retry: 1,
  });

/** The grid's step: the game places nodes 600 units apart */
const STEP = 600;

/** How a node is drawn: square (an ability), round (a passive), octagon (a choice) */
export type NodeShape = 'square' | 'circle' | 'octagon';

/**
 * A node's state: picked with every rank (gold in game), picked with some (green), or not
 * picked (grey)
 */
export type NodeState = 'full' | 'partial' | 'open';

export interface LaidNode {
  id: number;
  /** Grid place from the tree's top left, in steps (an apex talent sits a quarter lower) */
  col: number;
  row: number;
  shape: NodeShape;
  /** An apex talent (a tiered node): drawn larger */
  apex: boolean;
  /** The talent picked; null when none */
  picked: TreeEntry | null;
  /** What the node offers: the picked talent, else every choice */
  shown: TreeEntry[];
  rank: number;
  maxRanks: number;
  state: NodeState;
  /** Given to every character of the spec (`freeNode`): taken, but never compared */
  given: boolean;
}

export interface LaidEdge {
  from: { col: number; row: number };
  to: { col: number; row: number };
  /** Both ends picked: drawn in the picked colour */
  active: boolean;
}

export interface LaidTree {
  cols: number;
  rows: number;
  nodes: LaidNode[];
  edges: LaidEdge[];
}

export interface PlayerTrees {
  classTree: LaidTree;
  specTree: LaidTree;
  /** The hero tree the player chose (Blizzard's id and English name); null when none */
  heroTree: (LaidTree & { id: number; name: string }) | null;
}

/** A spec's trees with a player's loadout drawn on them; null when the spec is unknown */
export function playerTrees(
  all: readonly SpecTrees[] | undefined,
  specId: number | null | undefined,
  loadout: readonly MplusTalentPick[] | undefined,
  heroSubTreeId: number | null | undefined,
): PlayerTrees | null {
  const spec = all?.find((s) => s.specId === specId);
  if (!spec) return null;
  const picks = new Map((loadout ?? []).map((p) => [p.node.id, p]));
  const hero = heroSubTreeId ? spec.heroNodes.filter((n) => n.subTreeId === heroSubTreeId) : [];
  const heroName = spec.subTreeNodes
    .flatMap((n) => n.entries)
    .find((e) => e.traitSubTreeId === heroSubTreeId)?.name;
  return {
    classTree: layTree(spec.classNodes, picks),
    specTree: layTree(spec.specNodes, picks),
    heroTree:
      heroSubTreeId && hero.length
        ? { ...layTree(hero, picks), id: heroSubTreeId, name: heroName ?? '' }
        : null,
  };
}

/**
 * One tree on its grid: places counted from its own top-left node (hero trees sit anywhere
 * on the game's canvas), the links between its nodes, each node's pick
 */
export function layTree(
  all: readonly TreeNode[],
  picks: ReadonlyMap<number, MplusTalentPick>,
): LaidTree {
  // Nodes that offer no talent are left out: Raidbots' Evoker and Demon Hunter spec trees
  // hold a nameless one far off the tree (16640, -320), which stretched the grid and stood
  // apart as an empty icon (the user saw it, 2026-12-01)
  const nodes = all.filter((n) => n.entries.some((e) => e.id || e.spellId));
  if (!nodes.length) return { cols: 0, rows: 0, nodes: [], edges: [] };
  const minX = Math.min(...nodes.map((n) => n.posX));
  const minY = Math.min(...nodes.map((n) => n.posY));
  const laid = nodes.map((n) => layNode(n, picks.get(n.id), minX, minY));
  const byId = new Map(laid.map((n) => [n.id, n]));
  const edges = nodes.flatMap((n) =>
    n.next.flatMap((to) => {
      const a = byId.get(n.id)!;
      const b = byId.get(to);
      return b
        ? [
            {
              from: { col: a.col, row: a.row },
              to: { col: b.col, row: b.row },
              active: a.state !== 'open' && b.state !== 'open',
            },
          ]
        : [];
    }),
  );
  return {
    cols: Math.max(...laid.map((n) => n.col)) + 1,
    rows: Math.max(...laid.map((n) => n.row)) + 1,
    nodes: laid,
    edges,
  };
}

function layNode(
  node: TreeNode,
  pick: MplusTalentPick | undefined,
  minX: number,
  minY: number,
): LaidNode {
  const tiered = node.type === 'tiered';
  const maxRanks = tiered
    ? node.entries.reduce((sum, e) => sum + (e.maxRanks ?? 1), 0)
    : (node.maxRanks ?? node.entries[0]?.maxRanks ?? 1);
  // Raider.io names the picked talent by its entry's id (its own list's order may differ)
  // Or by its spell (Blizzard's loadouts name the talent picked, not the entry: pvpCharacter.ts)
  const pickedEntry = pick?.node.entries[pick.entryIndex];
  const pickedId = pickedEntry?.id;
  const pickedSpell = pickedEntry?.spell?.id;
  // Given to every character of the spec (Raidbots' `freeNode`: Lay on Hands, Holy
  // Armaments…): the loadouts leave it out, the game shows it taken (the user, 2026-12-04)
  const given = !pick && !!node.freeNode;
  const picked = given
    ? (node.entries[0] ?? null)
    : !pick
      ? null
      : tiered
        ? (node.entries[0] ?? null)
        : (node.entries.find(
            (e) =>
              (pickedId != null && e.id === pickedId) ||
              (!!pickedSpell && e.spellId === pickedSpell),
          ) ??
          node.entries[pick.entryIndex] ??
          node.entries[0] ??
          null);
  const rank = given ? maxRanks : pick ? Math.max(1, pick.rank) : 0;
  const first = node.entries[0];
  return {
    id: node.id,
    col: (node.posX - minX) / STEP,
    row: (node.posY - minY) / STEP,
    shape:
      node.type === 'choice'
        ? 'octagon'
        : (picked ?? first)?.type === 'active'
          ? 'square'
          : 'circle',
    apex: tiered,
    picked,
    shown: picked ? [picked] : tiered ? node.entries.slice(0, 1) : node.entries,
    rank,
    maxRanks: Math.max(maxRanks, rank),
    state: !pick && !given ? 'open' : rank >= maxRanks ? 'full' : 'partial',
    given,
  };
}
