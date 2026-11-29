import type {
  MplusCutoffAnalysis,
  MplusCutoffPopulation,
  MplusRegionCutoffs,
  PveBoard,
} from '@/api/pve';
import { MPLUS_BOARDS } from '@/lib/mplusBoard';

/**
 * The Mythic+ cutoffs pages (the user's example, 2026-11-29): `/pve/mplus-cutoffs`
 * (Raider.io's analysis: the score at each percentile, now and day by day) and the season's
 * Keystone titles from `/pve/mplus-seasons`.
 */

/** The percentiles Raider.io gives, best first: the top 0.1% … the top 40% */
export const CUTOFF_PERCENTILES = [0.1, 1, 5, 10, 25, 40] as const;
export type CutoffPercentile = (typeof CUTOFF_PERCENTILES)[number];
/** The chart opens on the three highest */
export const DEFAULT_PERCENTILES: readonly CutoffPercentile[] = [0.1, 1, 5];

/** The page's URL: all optional, invalid values dropped */
export interface MplusCutoffsSearch {
  region?: PveBoard;
  /** The archive page: a finished season's slug (absent: the latest one) */
  season?: string;
}

export const validateMplusCutoffsSearch = (
  search: Record<string, unknown>,
): MplusCutoffsSearch => ({
  region: MPLUS_BOARDS.includes(search.region as PveBoard)
    ? (search.region as PveBoard)
    : undefined,
});

/** The factions as the page lists them: both together first */
const FACTIONS = ['all', 'horde', 'alliance'] as const;

/** The current cutoffs, a row a faction (World has only `all`) */
export const factionPopulations = (
  analysis: Pick<MplusCutoffAnalysis, 'populations'>,
): MplusCutoffPopulation[] =>
  FACTIONS.flatMap((f) => analysis.populations.filter((p) => p.faction === f).slice(0, 1));

/** A population's score and characters at a percentile */
export const atPercentile = (population: MplusCutoffPopulation, percentile: CutoffPercentile) =>
  population.percentiles.find((p) => p.percentile === percentile);

export interface CutoffDay {
  /** `2026-08-19` */
  date: string;
  /** Days since the first: the chart's x, so a missing day leaves its width */
  day: number;
  scores: Partial<Record<CutoffPercentile, number>>;
}

/** The history as the chart draws it, oldest first */
export function cutoffHistory(analysis: Pick<MplusCutoffAnalysis, 'history'>): CutoffDay[] {
  const sorted = [...analysis.history].sort((a, b) => a.date.localeCompare(b.date));
  const start = sorted[0] ? Date.parse(sorted[0].date) : 0;
  return sorted.map((h) => ({
    date: h.date,
    day: Math.round((Date.parse(h.date) - start) / 86_400_000),
    scores: Object.fromEntries(h.cutoffs.map((c) => [c.percentile, c.score])),
  }));
}

/**
 * The score axis: not from zero (a line chart of scores in the thousands), round steps
 * around the lowest and highest shown
 */
export function scoreAxis(min: number, max: number): { from: number; to: number; ticks: number[] } {
  const rough = Math.max(max - min, 1) / 6;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  const from = Math.floor(min / step) * step;
  const to = Math.max(Math.ceil(max / step) * step, from + step);
  return {
    from,
    to,
    ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step),
  };
}

/** The season's Keystone titles, the highest first (as Blizzard names them) */
export const KEYSTONE_TITLES = [
  ['keystoneMyth', 'Keystone Myth'],
  ['keystoneLegend', 'Keystone Legend'],
  ['keystoneHero', 'Keystone Hero'],
  ['keystoneMaster', 'Keystone Master'],
  ['keystoneConqueror', 'Keystone Conqueror'],
  ['keystoneExplorer', 'Keystone Explorer'],
] as const;

export interface KeystoneRow {
  key: string;
  title: string;
  /** The title's own threshold */
  score: number;
  /** The share of characters at or above it, 0–1; null where not counted */
  all: number | null;
  horde: number | null;
  alliance: number | null;
}

/** The titles a season awarded in a region (one it didn't award is absent) */
export function keystoneRows(cutoffs: MplusRegionCutoffs | undefined): KeystoneRow[] {
  if (!cutoffs) return [];
  return KEYSTONE_TITLES.flatMap(([key, title]) => {
    const c = cutoffs.keystones[key];
    if (!c || c.score == null) return [];
    return [
      {
        key,
        title,
        score: c.score,
        all: c.all?.populationFraction ?? null,
        horde: c.horde?.populationFraction ?? null,
        alliance: c.alliance?.populationFraction ?? null,
      },
    ];
  });
}
