/**
 * The PvE character's Mythic+ (the user's design, 2026-12-02): `/pve/character`'s scores,
 * ranks and run lists read for the Mythic+ Progression widget.
 */
import type { PveCharacter, PveRank, PveRun, PveSeasonScores } from '@/api/pve';

export type PveRole = 'tank' | 'healer' | 'dps';

const ROLES: readonly PveRole[] = ['tank', 'healer', 'dps'];

export interface RoleScore {
  role: PveRole;
  score: number;
  /** Raider.io's colour for the score; null when it gives none */
  color: string | null;
}

/** A season's score per role played (above 0), the highest first */
export function roleScores(season: PveSeasonScores | null | undefined): RoleScore[] {
  if (!season) return [];
  return ROLES.flatMap((role) => {
    const score = season.scores[role] ?? 0;
    return score > 0 ? [{ role, score, color: season.colors[role] ?? null }] : [];
  }).sort((a, b) => b.score - a.score);
}

/** The ranks' tabs (the user's reference: Overall, Class, Spec) */
export type RankTab = 'overall' | 'class' | 'spec';

export interface RankRow {
  /** `overall`, `healer`, `class`, `class_dps`, `spec_65`… */
  key: string;
  /** All characters, or one role; a spec's row names its spec */
  role: PveRole | null;
  specId: number | null;
  rank: PveRank;
}

/**
 * A tab's rows: Overall (everyone, then each role), Class (the class, then each of its
 * roles), Spec (each spec); only those the character is ranked on (a world rank above 0)
 */
export function rankRows(ranks: PveCharacter['mythicPlusRanks'], tab: RankTab): RankRow[] {
  if (!ranks) return [];
  const rows: RankRow[] =
    tab === 'spec'
      ? Object.keys(ranks)
          .filter((k) => /^spec_\d+$/.test(k))
          .map((k) => ({ key: k, role: null, specId: Number(k.slice(5)), rank: ranks[k]! }))
      : [
          {
            key: tab === 'overall' ? 'overall' : 'class',
            role: null,
            specId: null,
            rank: ranks[tab === 'overall' ? 'overall' : 'class']!,
          },
          ...ROLES.map((role) => {
            const key = tab === 'overall' ? role : `class_${role}`;
            return { key, role, specId: null, rank: ranks[key]! };
          }),
        ];
  return rows.filter((r) => r.rank && r.rank.world > 0);
}

/** The run lists the widget offers */
export type RunList = 'best' | 'highest' | 'recent' | 'week';

export const RUN_LISTS: readonly RunList[] = ['best', 'highest', 'recent', 'week'];

export const runsOf = (data: PveCharacter, list: RunList): PveRun[] =>
  ({
    best: data.mythicPlusBestRuns,
    highest: data.mythicPlusHighestLevelRuns,
    recent: data.mythicPlusRecentRuns,
    week: data.mythicPlusWeeklyHighestLevelRuns,
  })[list] ?? [];

/** The roles a list's runs were played as, in the game's order */
export const runRoles = (runs: readonly PveRun[]): PveRole[] =>
  ROLES.filter((role) => runs.some((r) => r.role === role));

/**
 * A run's id and season from its Raider.io page
 * (`…/mythic-plus-runs/season-mn-2/26390144-25-den-of-nalorakk`): the run widget opens it
 */
export function pveRunId(url: string | null | undefined): { id: number; season: string } | null {
  const m = /\/mythic-plus-runs\/([a-z0-9-]+)\/(\d+)-/.exec(url ?? '');
  return m ? { season: m[1]!, id: Number(m[2]) } : null;
}

/** A raid's progress as the header shows it: "8/8 M" and the curve achievement earned */
export interface RaidProgress {
  /** Raider.io's summary ("8/8 M"), else the bosses killed of the total ("0/8") */
  summary: string;
  /** Cutting Edge, else Ahead of the Curve, when earned; null otherwise */
  curve: { kind: 'ce' | 'aotc'; at: string } | null;
}

/** The character's progress in a raid (`raidProgression`, `raidAchievementCurve`) */
export function raidProgress(
  data: Pick<PveCharacter, 'raidProgression' | 'raidAchievementCurve'>,
  slug: string,
  totalBosses: number,
): RaidProgress {
  const progress = data.raidProgression?.[slug];
  const curve = data.raidAchievementCurve?.find((c) => c.raid === slug);
  return {
    summary: progress?.summary || `0/${progress?.total_bosses ?? totalBosses}`,
    curve: curve?.cutting_edge
      ? { kind: 'ce', at: curve.cutting_edge }
      : curve?.aotc
        ? { kind: 'aotc', at: curve.aotc }
        : null,
  };
}
