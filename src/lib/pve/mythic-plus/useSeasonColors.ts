import { mplusSeasonQuery } from '@/api/pve';
import { useQueries } from '@/api/useQuery';
import type { ScoreScale } from './mplusScoreColor';

/** Score colours for rows of several seasons: each season asked for once, by slug */
export function useSeasonColors(
  slugs: readonly (string | undefined)[],
): (slug: string | undefined) => ScoreScale | null | undefined {
  const distinct = [...new Set(slugs.flatMap((s) => (s ? [s] : [])))];
  const answers = useQueries({ queries: distinct.map((slug) => mplusSeasonQuery(slug)) });
  return (slug) => answers.find((a) => a.data?.slug === slug)?.data?.scoreColors;
}
