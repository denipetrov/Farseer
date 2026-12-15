import { useQueries, useQuery } from '@tanstack/react-query';
import type { GuildFavorite, GuildRaidStanding, PveFavoritesResponse } from '@/api/favorites';
import { raidBoardQuery, raidName, raidsQuery } from '@/api/pve';
import { GuildLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { GuildLine } from '@/components/pve/guild/GuildLine/GuildLine';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { guildStandings, standingBoards } from '@/lib/favorites/raidStandings';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { RAID_DIFFICULTIES, latestRaid, type RaidDifficulty } from '@/lib/pve/raids/raids';
import styles from './FavoriteGuilds.module.css';

/** Hardest first, as the answer orders a guild's progress */
const DIFFICULTIES: readonly RaidDifficulty[] = RAID_DIFFICULTIES;

/**
 * The PvE Favorites page's guilds (the user, 2026-12-15): a row per guild, its star, logo,
 * name (to its page), realm and region, then its standing on the current raid at each
 * difficulty: bosses killed of the raid's, and its world and region ranks. A guild on none of
 * the current raid's boards (they keep the top hundred) says so across the row.
 *
 * The current raid is the newest one open by its dates (`latestRaid`, as the home's), not
 * Soulseeker's `raid`, its catalogue's newest, which may not have opened yet: when the two
 * differ, the standing is read from the raid's boards (`raidStandings.ts`).
 */
export function FavoriteGuilds({
  guilds,
  answerRaid,
}: {
  guilds: readonly GuildFavorite[];
  /** The raid Soulseeker's answer measured `progress` on */
  answerRaid: PveFavoritesResponse['raid'];
}) {
  const { t, names } = useI18n();
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const raid = catalogue ? latestRaid(catalogue) : undefined;
  const fromAnswer = !!raid && answerRaid?.slug === raid.slug;
  // The boards, only when the answer's raid is not the current one
  const boards = standingBoards(guilds.map((g) => g.region));
  const reads = RAID_DIFFICULTIES.flatMap((difficulty) =>
    boards.map((region) => ({ difficulty, region })),
  );
  const results = useQueries({
    queries: reads.map(({ difficulty, region }) => ({
      ...raidBoardQuery({ raidSlug: raid?.slug ?? '', region, difficulty }),
      enabled: !!raid && !fromAnswer,
    })),
  });
  if (!raid) return <LoadingDots />;
  const byBoard: Parameters<typeof guildStandings>[2] = {};
  reads.forEach(({ difficulty, region }, i) => {
    (byBoard[difficulty] ??= {})[region] = results[i]?.data;
  });
  const loading = !fromAnswer && results.some((r) => r.isPending);
  const standings = (g: GuildFavorite): GuildRaidStanding[] =>
    fromAnswer ? g.progress : guildStandings(g, raid.encounters, byBoard);
  const total = raid.encounters.length;
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <caption className={styles.caption}>{raidName(names, raid)}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.left}>
              {t('nav.guild')}
            </th>
            {DIFFICULTIES.map((d) => (
              <th key={d} scope="col">
                {t(`difficulty.${d}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {guilds.map((g) => (
            <tr key={g.id} className={styles.row}>
              <td className={styles.left}>
                <span className={styles.guild}>
                  <FavoriteButton
                    target={{
                      kind: 'guild',
                      guild: { id: g.id, region: g.region, realm: g.realmSlug, name: g.name },
                    }}
                    name={g.name}
                  />
                  <GuildLink
                    className={styles.link}
                    region={g.region}
                    realm={g.realmSlug}
                    name={g.name}
                  >
                    <GuildLine
                      name={g.name}
                      realm={g.realmName || g.realmSlug}
                      region={g.region}
                      logo={g.logo}
                      faction={g.faction}
                      size="md"
                      factionColored
                    />
                  </GuildLink>
                </span>
              </td>
              {loading ? (
                <td colSpan={DIFFICULTIES.length} className={styles.none}>
                  <LoadingDots />
                </td>
              ) : standings(g).length === 0 ? (
                <td colSpan={DIFFICULTIES.length} className={styles.none}>
                  {t('favorites.unranked')}
                </td>
              ) : (
                DIFFICULTIES.map((d) => (
                  <Standing
                    key={d}
                    standing={standings(g).find((p) => p.difficulty === d)}
                    total={total}
                    region={g.region}
                  />
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bosses killed of the raid's, over the guild's world and region ranks */
function Standing({
  standing: s,
  total,
  region,
}: {
  standing: GuildRaidStanding | undefined;
  total: number;
  region: string;
}) {
  const { t, locale } = useI18n();
  if (!s) return <td className={styles.none}>—</td>;
  const rank = (n: number) => `#${n.toLocaleString(locale.htmlLang)}`;
  return (
    <td>
      <span className={styles.standing}>
        <strong className={styles.progress} data-full={s.bossesDefeated === total || undefined}>
          {s.bossesDefeated}/{total} {t(`difficulty.short.${s.difficulty}`)}
        </strong>
        <span className={styles.ranks}>
          {s.worldRank != null && (
            <span>
              {t('region.world')} {rank(s.worldRank)}
            </span>
          )}
          {s.regionRank != null && (
            <span>
              {regionLabel(t, region)} {rank(s.regionRank)}
            </span>
          )}
        </span>
      </span>
    </td>
  );
}
