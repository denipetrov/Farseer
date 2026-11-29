import type { MplusComposition, PveBoard } from '@/api/pve';
import { MPLUS_BOARDS } from '@/lib/mplusBoard';
import { classColorVar, resolveClass } from '@/lib/wow/classes';
import { resolveSpec } from '@/lib/wow/specs';

/**
 * The Mythic+ group compositions (the user's example, 2026-11-29): `/pve/mplus-compositions`,
 * the most played parties among a board's best runs.
 */

/** How many of the board's best runs to count (Soulseeker takes 1–10,000; default 1,000) */
export const COMPOSITION_TOPS = [100, 1000, 10000] as const;
export type CompositionTop = (typeof COMPOSITION_TOPS)[number];
export const DEFAULT_COMPOSITION_TOP: CompositionTop = 1000;

/** The page's URL: all optional, invalid values dropped */
export interface MplusCompositionsSearch {
  region?: PveBoard;
  /** The archive page: a finished season's slug (absent: the latest one) */
  season?: string;
  /** A dungeon slug of the season (absent: all of them) */
  dungeon?: string;
  /** Absent: the default, 1,000 */
  top?: CompositionTop;
  /** The filter: parties with this class, or with `spec` this spec */
  class?: string;
  spec?: string;
}

export const validateMplusCompositionsSearch = (
  search: Record<string, unknown>,
): MplusCompositionsSearch => {
  const top = Number(search.top);
  // The canonical slug, as the parties carry it
  const cls = typeof search.class === 'string' ? resolveClass(search.class)?.slug : undefined;
  return {
    class: cls,
    spec: cls && typeof search.spec === 'string' ? resolveSpec(search.spec, cls)?.slug : undefined,
    region: MPLUS_BOARDS.includes(search.region as PveBoard)
      ? (search.region as PveBoard)
      : undefined,
    // Checked against the season's dungeons by the page (a slug it lacks shows them all)
    dungeon:
      typeof search.dungeon === 'string' && /^[a-z0-9-]{1,64}$/.test(search.dungeon)
        ? search.dungeon
        : undefined,
    top:
      top !== DEFAULT_COMPOSITION_TOP && (COMPOSITION_TOPS as readonly number[]).includes(top)
        ? (top as CompositionTop)
        : undefined,
  };
};

/**
 * A party's bar: its five members' class colours as gradient stops (`--c1` … `--c5`), in the
 * icons' order. A member of an unknown class takes the muted text colour.
 */
export function compositionColors(members: MplusComposition['members']): Record<string, string> {
  return Object.fromEntries(
    Array.from({ length: 5 }, (_, i) => {
      const m = members[i];
      const color = m ? classColorVar(m.classId) : undefined;
      return [`--c${i + 1}`, color ?? 'var(--color-text-subtle)'];
    }),
  );
}

/** A board's filter: a class, one of its specs, or a role (`melee`, `ranged` too) */
export interface CompositionFilter {
  cls?: string;
  spec?: string;
  role?: string;
}

/**
 * The parties with a member matching the whole filter (the boards' widget; the user,
 * 2026-11-29): `druid` + `melee` wants a Druid who is a melee damage dealer. Soulseeker
 * takes no such filter, so this works on the 50 most played it answers.
 */
export function matchingCompositions(
  compositions: readonly MplusComposition[],
  { cls, spec, role }: CompositionFilter,
): readonly MplusComposition[] {
  if (!cls && !spec && !role) return compositions;
  return compositions.filter((c) =>
    c.members.some((m) => {
      if (cls && m.class !== cls) return false;
      if (spec && m.spec !== spec) return false;
      if (role === 'melee' || role === 'ranged')
        return m.specId != null && resolveSpec(m.specId, m.classId)?.subRole === role;
      return !role || m.role === role;
    }),
  );
}
