import { GuildLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useId, useState, type CSSProperties } from 'react';
import {
  bossName,
  raidBossesQuery,
  raidIconUrl,
  raidName,
  raidsQuery,
  type PveGuildRef,
  type Raid,
  type RaidBossKill,
} from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import {
  WidgetFooter,
  WidgetFrame,
  WidgetHeader,
  WidgetTitle,
} from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import {
  RAID_DIFFICULTIES,
  firstKills,
  currentRaid,
  type RaidDifficulty,
  type RaidRegion,
} from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { resolveFaction } from '@/lib/wow/factions';
import { realmLabel } from '@/lib/wow/regions';
import styles from './RaidHallWidget.module.css';
import { useDates } from '@/lib/ui/useDates';

/**
 * The "RWF Tracker" (race to world first), the Hall of Fame as a widget on the PvE home (the user, 2026-11-29): the current raid
 * (`currentRaid`: Soulseeker's `current`, the tier's main raid open now), a progress bar (bosses killed of all, 1/8 … 8/8), and
 * a column a boss: the first killer's logo, the boss, and the first three guilds to kill it
 * in their faction colours, in the World at the hardest difficulty with kills (Soulseeker
 * picks it), or the one chosen in its dropdown (the user, 2026-11-29). A boss opens
 * its rankings, a guild its page, the footer the full Hall of Fame.
 *
 * Given a `raid` (the raid rankings page, the user, 2026-11-30), it shows that raid in the
 * page's region and difficulty, and the page's tabs replace its dropdown.
 */
export function RaidHallWidget({
  raid: given,
  region = 'world',
  difficulty: pageDifficulty,
}: {
  raid?: Raid;
  region?: RaidRegion;
  /** The page's difficulty; absent there: the hardest with kills */
  difficulty?: RaidDifficulty;
} = {}) {
  const { t, names } = useI18n();
  const site = useSite();
  const catalogue = useQuery(raidsQuery());
  const raid = given ?? (catalogue.data ? currentRaid(catalogue.data.raids) : undefined);
  const selectId = useId();
  // The difficulty chosen in the dropdown; none: Soulseeker's pick, the hardest with kills
  const [chosen, setPicked] = useState<RaidDifficulty>();
  const picked = given ? pageDifficulty : chosen;
  const regionSearch = region === 'world' ? undefined : region;
  const bosses = useQuery({
    ...raidBossesQuery({ raidSlug: raid?.slug ?? '', region, difficulty: picked, top: 3 }),
    enabled: !!raid,
    placeholderData: keepPreviousData,
  });
  const byBoss = new Map((bosses.data?.bosses ?? []).map((b) => [b.bossSlug, b.bossRankings]));
  // The columns a row: every boss when wide; else two even rows (up to four stay one)
  const count = raid?.encounters.length ?? 0;
  const half = count <= 4 ? count : Math.ceil(count / 2);
  const killed = raid?.encounters.filter((e) => firstKills(byBoss.get(e.slug))[0]).length ?? 0;
  const difficulty = picked ?? bosses.data?.difficulty ?? undefined;
  const art = raid ? raidIconUrl(raid) : null;
  const difficultyArt = difficulty ? iconUrl(`difficulty/${difficulty}`) : undefined;

  return (
    <WidgetFrame size="large" aria-label={t('hof.tracker')}>
      <WidgetHeader className={styles.header}>
        <WidgetTitle className={styles.title}>
          {art && <GameIcon src={art} label="" size="sm" />}
          <span>
            {[raid && raidName(names, raid), t('hof.tracker')].filter(Boolean).join(' · ')}
          </span>
        </WidgetTitle>
        {raid && (
          <span className={styles.progress}>
            {difficultyArt && <img loading="lazy" src={difficultyArt} alt="" draggable={false} />}
            {given ? (
              difficulty && <span>{t(`difficulty.${difficulty}`)}</span>
            ) : (
              <>
                <label htmlFor={selectId} className="sr-only">
                  {t('difficulty.label')}
                </label>
                <select
                  id={selectId}
                  className={styles.select}
                  value={difficulty ?? 'mythic'}
                  onChange={(e) => setPicked(e.target.value as RaidDifficulty)}
                >
                  {RAID_DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {t(`difficulty.${d}`)}
                    </option>
                  ))}
                </select>
              </>
            )}
            <span>
              {[
                regionLabel(t, region),
                bosses.data && t('hof.progress', { done: killed, total: count }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </span>
        )}
      </WidgetHeader>
      {catalogue.isError || bosses.isError ? (
        <p className={styles.message}>{t('widget.unavailable')}</p>
      ) : !raid || !bosses.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <div className={styles.wrap} data-stale={bosses.isPlaceholderData || undefined}>
          <Progress killed={killed} total={count} />
          {/* --count, --half: the raid's boss count, from the data */}
          <ul
            className={styles.bosses}
            style={{ '--count': count, '--half': half } as CSSProperties}
          >
            {raid.encounters.map((boss) => {
              const icon = boss.iconUrl;
              return (
                <li key={boss.slug} className={styles.boss}>
                  {/* The world first's crest over its boss */}
                  <GuildLogo guild={firstKills(byBoss.get(boss.slug))[0]?.guild} />
                  <h3 className={styles.bossName}>
                    <Link
                      to="/$game/$locale/pve/raids/$raid/bosses/$boss"
                      params={{ ...site, raid: raid.slug, boss: boss.slug }}
                      search={{ region: regionSearch, difficulty: picked }}
                    >
                      {icon ? <GameIcon src={icon} label="" size="md" /> : <UnknownIcon label="" />}
                      <span>{bossName(names, raid, boss)}</span>
                    </Link>
                  </h3>
                  <ol className={styles.kills}>
                    {firstKills(byBoss.get(boss.slug)).map((kill, i) => (
                      <Kill key={i} place={i + 1} kill={kill} />
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {raid && (
        <WidgetFooter>
          <span className={styles.fullLink}>
            <Link
              to="/$game/$locale/pve/raids/$raid/hall-of-fame"
              params={{ ...site, raid: raid.slug }}
              search={{ region: regionSearch, difficulty: picked }}
            >
              {t('hof.viewFull')}
              <span aria-hidden>→</span>
            </Link>
          </span>
        </WidgetFooter>
      )}
    </WidgetFrame>
  );
}

/** The raid's progress: a segment a boss, filled up to the bosses killed */
function Progress({ killed, total }: { killed: number; total: number }) {
  const { t } = useI18n();
  return (
    <div
      className={styles.bar}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={killed}
      aria-label={t('hof.progress', { done: killed, total })}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={styles.step} data-done={i < killed || undefined} aria-hidden>
          <span>
            {i + 1}/{total}
          </span>
        </span>
      ))}
    </div>
  );
}

/** A guild's logo (Raider.io's), `unknown.webp` without one; an empty slot without a guild */
function GuildLogo({ guild }: { guild: PveGuildRef | undefined }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState<string | null>(null);
  if (!guild) return <span className={styles.logo} aria-hidden />;
  const name = guild.name ?? t('hof.unknownGuild');
  return (
    <span className={styles.logo} title={name}>
      {guild.logo && failed !== guild.logo ? (
        <GameIcon
          src={guild.logo}
          label={t('guild.logo', { name })}
          size="md"
          onError={() => setFailed(guild.logo)}
        />
      ) : (
        <UnknownIcon label={t('unknown.guildLogo')} />
      )}
    </span>
  );
}

/** A place: its badge and the guild's name (realm, region and date on hover), or TBA */
function Kill({ place, kill }: { place: number; kill: RaidBossKill | null }) {
  const dates = useDates();
  const { t } = useI18n();
  const badge = iconUrl(`places/place-${place}`);
  const guild = kill?.guild;
  const name = guild ? (guild.name ?? t('hof.unknownGuild')) : t('hof.tba');
  // data-guild-faction (not data-faction: that one themes the page from the root)
  const faction = resolveFaction(guild?.faction)?.slug;
  const detail =
    kill && guild
      ? [
          name,
          guild.realm && realmLabel(guild.realm),
          guild.region && regionLabel(t, guild.region),
          dates.format(kill.firstDefeated!, { dateStyle: 'medium' }),
        ]
          .filter(Boolean)
          .join(' · ')
      : undefined;

  return (
    <li className={styles.kill}>
      {badge && (
        <img loading="lazy" src={badge} alt={t('hof.place', { place })} draggable={false} />
      )}
      {guild?.name && guild.realmSlug && guild.region && (
        <FavoriteButton
          target={{
            kind: 'guild',
            guild: { id: guild.id, region: guild.region, realm: guild.realmSlug, name: guild.name },
          }}
          name={guild.name}
        />
      )}
      {guild?.name && guild.realmSlug && guild.region ? (
        <GuildLink
          className={styles.guild}
          data-guild-faction={faction}
          region={guild.region}
          realm={guild.realmSlug}
          name={guild.name}
          title={detail}
        >
          {name}
        </GuildLink>
      ) : (
        <span
          className={kill ? styles.guild : styles.tba}
          data-guild-faction={faction}
          title={detail}
        >
          {name}
        </span>
      )}
    </li>
  );
}
