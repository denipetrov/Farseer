import type { MplusRosterMember, PveBoard } from '@/api/pve';
import { MPLUS_BOARDS } from '@/lib/mplusBoard';

/**
 * The Mythic+ runs board (the user's design, 2026-11-28): `/pve/mplus-runs`, the season's
 * best timed runs by score.
 */

/** The page's URL: all optional, invalid values dropped */
export interface MplusRunsSearch {
  region?: PveBoard;
  /** The archive page: a finished season's slug (absent: the latest one) */
  season?: string;
  /** A dungeon slug of the season (absent: all of them) */
  dungeon?: string;
  page?: number;
}

export const validateMplusRunsSearch = (search: Record<string, unknown>): MplusRunsSearch => ({
  region: MPLUS_BOARDS.includes(search.region as PveBoard)
    ? (search.region as PveBoard)
    : undefined,
  // Checked against the season's dungeons by the page (a slug it lacks shows them all)
  dungeon:
    typeof search.dungeon === 'string' && /^[a-z0-9-]{1,64}$/.test(search.dungeon)
      ? search.dungeon
      : undefined,
  page: Number(search.page) > 1 ? Math.floor(Number(search.page)) : undefined,
});

/** A run's five players by role, as the board's columns: the tank, the healer, the damage */
export function rosterByRole(roster: readonly MplusRosterMember[]): {
  tank: MplusRosterMember[];
  healer: MplusRosterMember[];
  dps: MplusRosterMember[];
} {
  return {
    tank: roster.filter((m) => m.role === 'tank'),
    healer: roster.filter((m) => m.role === 'healer'),
    // A member without a role is counted with the damage dealers
    dps: roster.filter((m) => m.role !== 'tank' && m.role !== 'healer'),
  };
}

/** A run's clear time as the board writes it: `00:30:51` */
export function runClock(ms: number): string {
  const total = Math.round(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}
