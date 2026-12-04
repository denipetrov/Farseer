import type { MplusRunDetails, MplusRunItem, MplusRunMember, MplusTalentPick } from '@/api/pve';

/**
 * One Mythic+ run (the user's design, 2026-11-30): `/pve/mplus-run`, Raider.io's run details
 * (the party, their gear and talents). The rules the run widget is drawn by.
 */

/** A duration to the millisecond, as the game's timer: `00:01:06.491` (the sign apart) */
export function preciseClock(ms: number): string {
  const total = Math.abs(Math.round(ms));
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(total % 1000, 3)}`;
}

/** How a run went against its timer: timed or not, by how much, and that as a share */
export function runPace(
  timeRemainingMs: number | null | undefined,
  timerMs: number | null | undefined,
): { timed: boolean; diffMs: number; share: number | null } | null {
  if (timeRemainingMs == null) return null;
  return {
    timed: timeRemainingMs >= 0,
    diffMs: Math.abs(timeRemainingMs),
    share: timerMs ? Math.abs(timeRemainingMs) / timerMs : null,
  };
}

/** A picked talent as the widget draws it */
export interface Talent {
  spellId: number | null;
  name: string;
  icon: string | null;
  rank: number;
  maxRanks: number;
  /**
   * In the summaries (the user, 2026-11-30): a node Raider.io marks important, or a choice
   * node (more than one talent to pick from)
   */
  notable: boolean;
}

export interface TalentTrees {
  classTree: Talent[];
  specTree: Talent[];
  heroTree: Talent[];
}

const asTalent = (pick: MplusTalentPick): Talent | null => {
  const entry = pick.node.entries[pick.entryIndex] ?? pick.node.entries[0];
  const spell = entry?.spell;
  if (!spell) return null;
  return {
    spellId: spell.id || null,
    name: spell.name,
    icon: spell.icon || null,
    rank: pick.rank,
    maxRanks: maxRanks(pick),
    notable: pick.node.important === true || pick.node.entries.length > 1,
  };
};

/**
 * A node's most ranks. A tiered node (type 1, the apex talents) lists its tiers as entries
 * (1 + 2 + 1 ranks) and the pick's `rank` counts them all ("4/4", "3/4"); other nodes keep
 * theirs on the picked entry. Never less than the rank taken.
 */
function maxRanks(pick: MplusTalentPick): number {
  const entries = pick.node.entries;
  const most =
    pick.node.type === 1
      ? entries.reduce((sum, e) => sum + (e.maxRanks ?? 1), 0)
      : ((entries[pick.entryIndex] ?? entries[0])?.maxRanks ?? 1);
  return Math.max(most, pick.rank);
}

/**
 * A loadout split into the class, spec and hero trees, each in reading order: top to bottom
 * by `posY`, then left to right by `posX`. Not by `row`, which Raider.io counts from the
 * bottom (a tree's first talents have the highest row; the user caught the reversed order).
 * Raider.io sends one tree: hero talents carry a sub-tree, and the class tree sits left of
 * the spec tree, the hero choice node between them (else: the widest gap). Talents given for
 * free (`grantedNode`) are left out, as Raider.io lists them (the user caught 15 hero talents
 * shown for Raider.io's 13: a Lightsmith's free top node, twice, 2026-11-30).
 */
export function talentTrees(loadout: readonly MplusTalentPick[] | undefined): TalentTrees {
  const picks = [...(loadout ?? [])].sort(
    (a, b) => (a.node.posY ?? 0) - (b.node.posY ?? 0) || a.node.posX - b.node.posX,
  );
  // Loadouts from before hero talents (Dragonflight) have no sub-tree at all
  const hero = picks.filter((p) => (p.node.subTreeId ?? 0) > 0);
  const main = picks.filter((p) => !p.node.subTreeId && p.node.type !== 3);
  const divider = picks.find((p) => p.node.type === 3)?.node.posX ?? widestGap(main);
  const keep = (list: MplusTalentPick[]) =>
    list.flatMap((p) => (p.grantedNode ? [] : (asTalent(p) ?? [])));
  return {
    classTree: keep(main.filter((p) => p.node.posX < divider)),
    specTree: keep(main.filter((p) => p.node.posX >= divider)),
    heroTree: keep(hero),
  };
}

/** The middle of the widest gap between the nodes' columns */
function widestGap(picks: readonly MplusTalentPick[]): number {
  const xs = [...new Set(picks.map((p) => p.node.posX))].sort((a, b) => a - b);
  let at = Infinity;
  let gap = -1;
  for (let i = 1; i < xs.length; i++) {
    if (xs[i]! - xs[i - 1]! > gap) [gap, at] = [xs[i]! - xs[i - 1]!, (xs[i]! + xs[i - 1]!) / 2];
  }
  return at;
}

/** The most talents a summary shows (the user, 2026-11-30) */
export const SUMMARY_SIZE = 4;

/**
 * A tree's summary (the user, 2026-11-30): its talents whose node is important, or a choice
 * of more than one talent; four at most, the deepest in the tree first chosen (the tree is
 * in reading order, so the last four), shown in the tree's order
 */
export const talentSummary = (tree: readonly Talent[]): Talent[] =>
  tree.filter((t) => t.notable).slice(-SUMMARY_SIZE);

const ROLE_ORDER: Record<string, number> = { tank: 0, healer: 1, dps: 2 };

/** The party as the game lists it: the tank, the healer, then the damage dealers */
export const partyOrder = <T extends { role: string }>(roster: readonly T[]): T[] =>
  [...roster].sort((a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3));

/** The slots in the game's paper-doll order */
export const GEAR_SLOTS = [
  'head',
  'neck',
  'shoulder',
  'back',
  'chest',
  'wrist',
  'hands',
  'waist',
  'legs',
  'feet',
  'finger1',
  'finger2',
  'trinket1',
  'trinket2',
  'mainhand',
  'offhand',
] as const;

/** A player's gear in slot order (the shirt and tabard left out) */
export const gear = (member: MplusRunMember): MplusRunItem[] =>
  GEAR_SLOTS.flatMap((slot) => member.items?.items?.[slot] ?? []);

export const trinkets = (member: MplusRunMember): MplusRunItem[] =>
  (['trinket1', 'trinket2'] as const).flatMap((slot) => member.items?.items?.[slot] ?? []);

/** The tier set's pieces worn, and one of them for its picture */
export function tierSet(member: MplusRunMember): { pieces: number; item: MplusRunItem | null } {
  const tier = gear(member).filter((i) => i.tier);
  return { pieces: tier.length, item: tier[0] ?? null };
}

/** The party's average equipped item level (null when nobody's is known) */
export function partyItemLevel(run: Pick<MplusRunDetails, 'roster'>): number | null {
  const levels = run.roster
    .map((m) => m.items?.item_level_equipped)
    .filter((n): n is number => typeof n === 'number' && n > 0);
  return levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : null;
}

/** Raider.io's paths and icon names, as pictures on its image server */
export const raiderIoImage = (path: string | null | undefined): string | null =>
  !path ? null : path.startsWith('http') ? path : `https://cdn.raiderio.net${path}`;
