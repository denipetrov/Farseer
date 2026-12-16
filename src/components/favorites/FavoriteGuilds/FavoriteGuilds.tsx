import type { GuildFavorite, GuildRaidStanding, PveFavoritesResponse } from '@/api/favorites';
import { raidName } from '@/api/pve';
import { GuildLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { GuildLine } from '@/components/pve/guild/GuildLine/GuildLine';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { RAID_DIFFICULTIES, type RaidDifficulty } from '@/lib/pve/raids/raids';
import styles from './FavoriteGuilds.module.css';

/** Hardest first, as the answer orders a guild's progress */
const DIFFICULTIES: readonly RaidDifficulty[] = RAID_DIFFICULTIES;

/**
 * The PvE Favorites page's guilds (the user, 2026-12-15): a row per guild, its star, logo,
 * name (to its page), realm and region, then its standing on the current raid at each
 * difficulty: bosses killed of the raid's, and its world and region ranks. A guild on none of
 * the current raid's boards (they keep the top hundred) says so across the row.
 *
 * The raid is Soulseeker's (`raid`): the one open now by its dates (Soulseeker bea793b,
 * 2026-12-16; it used to be the catalogue's newest, not yet open).
 */
export function FavoriteGuilds({
  guilds,
  raid,
}: {
  guilds: readonly GuildFavorite[];
  /** The raid Soulseeker's answer measured `progress` on; null when it has none */
  raid: NonNullable<PveFavoritesResponse['raid']>;
}) {
  const { t, names } = useI18n();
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
              {g.progress.length === 0 ? (
                <td colSpan={DIFFICULTIES.length} className={styles.none}>
                  {t('favorites.unranked')}
                </td>
              ) : (
                DIFFICULTIES.map((d) => (
                  <Standing
                    key={d}
                    standing={g.progress.find((p) => p.difficulty === d)}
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
