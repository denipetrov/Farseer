/**
 * The PvP ladder families and board regions, with no API code, so the preferences can
 * validate them (`src/api/pvp.ts` re-exports them).
 */
import type { MessageKey } from '@/i18n/messages';
import { PVP_REGIONS, type PvpRegion } from '@/lib/wow/regions';

/**
 * Ladder families, each with its own leaderboard page, in the menus' order (the user's,
 * 2026-11-27): Solo Shuffle, 3v3, 2v2, Blitz, RBG
 */
export const PVP_BRACKETS = ['shuffle', '3v3', '2v2', 'blitz', 'rbg'] as const;
export type PvpBracket = (typeof PVP_BRACKETS)[number];
export const isPvpBracket = (v: unknown): v is PvpBracket =>
  typeof v === 'string' && (PVP_BRACKETS as readonly string[]).includes(v);

/** The short names where room is tight; a ladder not listed is short already (`bracket.<b>`) */
export const BRACKET_SHORT: Partial<Record<PvpBracket, MessageKey>> = {
  blitz: 'bracketShort.blitz',
  rbg: 'bracketShort.rbg',
};

/** The tables with a column per ladder (alts, favorites): the game's order */
export const LADDER_COLUMNS: readonly PvpBracket[] = ['2v2', '3v3', 'shuffle', 'blitz', 'rbg'];

/** A PvP board's region: one of Blizzard's, or `world` for all of them together. */
export type PvpBoard = PvpRegion | 'world';

/** Every PvP board's region, World first (the boards' default) */
export const PVP_BOARDS: readonly PvpBoard[] = ['world', ...PVP_REGIONS];
export const isPvpBoard = (v: unknown): v is PvpBoard =>
  typeof v === 'string' && (PVP_BOARDS as readonly string[]).includes(v);
