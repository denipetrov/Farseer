import { loadQuery } from '@/api/useQuery';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { currentPvpSeason, leaderboardQuery, pvpSeasonsQuery } from '@/api/pvp';
import { FindingPage, UnavailablePage } from '@/components/pages/FindingPage/FindingPage';
import { visitor } from '@/preferences/visitor';

/**
 * The menu's Character link: `/<lang>/pvp/character` has no page of its own.
 *
 * It opens the last PvP character this visitor viewed (preference `lastPvpCharacter`). With
 * none, it opens the World Solo Shuffle #1: `/pvp/seasons` gives the live season, and the
 * board's first row the character.
 */
export const Route = createFileRoute('/$game/$locale/pvp/character/')({
  beforeLoad: async ({ params }) => {
    const last = (await visitor()).preferences.lastPvpCharacter;
    if (last) {
      throw redirect({
        to: '/$game/$locale/pvp/character/$region/$realm/$name',
        params: { game: params.game, locale: params.locale, ...last },
        replace: true,
      });
    }
  },
  loader: async ({ context, params }) => {
    const { seasons } = await loadQuery(context.queryClient, pvpSeasonsQuery());
    const seasonId = currentPvpSeason(seasons)?.seasonId;
    if (seasonId == null) throw new Error('No live PvP season');
    const board = await loadQuery(
      context.queryClient,
      leaderboardQuery({ region: 'world', seasonId, bracket: 'shuffle', pageSize: 10 }),
    );
    // A character Blizzard gives no name or realm can't be opened: take the first that has both
    const top = board.entries.find((e) => e.characterName && e.realmSlug);
    if (!top?.characterName || !top.realmSlug) throw new Error('The Solo Shuffle board is empty');
    throw redirect({
      to: '/$game/$locale/pvp/character/$region/$realm/$name',
      params: {
        game: params.game,
        locale: params.locale,
        region: top.region,
        realm: top.realmSlug,
        name: top.characterName,
      },
      replace: true,
    });
  },
  pendingComponent: () => <FindingPage message="character.finding" bracket="bracket.shuffle" />,
  errorComponent: () => <UnavailablePage message="character.unavailable" />,
});
