import type { PveBoard, PveRepresentedSpec } from '@/api/pve';
import type { RepresentedSpec } from '@/api/pvp';
import { MPLUS_BOARDS } from '@/lib/mplusBoard';
import { TIER_ROLES, type TierRole } from '@/lib/wow/tierRoles';

/**
 * The Mythic+ spec representation page (the user, 2026-11-28): the PvP page's chart and
 * columns over `GET /pve/spec-representation`, by region, dungeon and role.
 */

/** The page's URL: all optional, invalid values dropped */
export interface PveRepresentationSearch {
  region?: PveBoard;
  /** The archive page: a finished season's slug (absent: the latest one) */
  season?: string;
  /** A dungeon slug of the season (absent: all of them) */
  dungeon?: string;
  role?: Exclude<TierRole, 'all'>;
}

export const validatePveRepresentationSearch = (
  search: Record<string, unknown>,
): PveRepresentationSearch => ({
  region: MPLUS_BOARDS.includes(search.region as PveBoard)
    ? (search.region as PveBoard)
    : undefined,
  // Checked against the season's dungeons by the page (a slug it lacks shows them all)
  dungeon:
    typeof search.dungeon === 'string' && /^[a-z0-9-]{1,64}$/.test(search.dungeon)
      ? search.dungeon
      : undefined,
  role:
    search.role !== 'all' && (TIER_ROLES as readonly unknown[]).includes(search.role)
      ? (search.role as Exclude<TierRole, 'all'>)
      : undefined,
});

/**
 * Mythic+ specs in the PvP snapshot's shape, so the PvP chart and columns draw them: the
 * count as is, the share from 0–100 to 0–1, and no hero talents (the endpoint has none).
 */
export const asRepresentedSpecs = (specs: readonly PveRepresentedSpec[]): RepresentedSpec[] =>
  specs.map((s) => ({
    class: s.class,
    spec: s.spec,
    classId: s.classId,
    specId: s.specId,
    count: s.count,
    share: s.percent / 100,
    heroTalentsClassified: 0,
    heroTalents: [],
  }));
