import { useQuery } from '@tanstack/react-query';
import { pveCharacterSeasonQuery, type PveCharacter, type PveSeasonScores } from '@/api/pve';

/**
 * The character's scores in a Mythic+ season (null: the current one): the whole page's for
 * the current season, else `mplusSeasonScore`'s answer. The header and the Mythic+ widget
 * read the same season (the user, 2026-12-02: the header follows the widget's dropdown).
 */
export function useSeasonScores(
  data: PveCharacter,
  season: string | null,
): { season: string; isCurrent: boolean; scores: PveSeasonScores | undefined; pending: boolean } {
  const current = data.mythicPlusScores?.[0]?.season ?? '';
  const chosen = season ?? current;
  const isCurrent = chosen === current;
  const other = useQuery({
    ...pveCharacterSeasonQuery(data.region, data.realmSlug, data.character.name, chosen),
    enabled: !isCurrent && !!chosen,
  });
  return {
    season: chosen,
    isCurrent,
    scores: isCurrent
      ? data.mythicPlusScores?.[0]
      : other.data?.mythicPlusScores?.find((s) => s.season === chosen),
    pending: !isCurrent && other.isPending,
  };
}
