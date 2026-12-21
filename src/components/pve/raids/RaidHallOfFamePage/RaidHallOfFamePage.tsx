import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import {
  bossName,
  raidBoardQuery,
  raidBossesQuery,
  raidIconUrl,
  raidName,
  type Raid,
} from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { bossesDefeated, firstKills, type RaidSearch } from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { RaidPicker } from '@/components/pve/raids/RaidPicker/RaidPicker';
import { Place, Podium, RaidGuild, RaidTabs } from '@/components/pve/raids/raidParts/raidParts';
import styles from './RaidHallOfFamePage.module.css';
import { useDates } from '@/lib/ui/useDates';
import { RollText } from '@/components/ui/RollText/RollText';

/**
 * Raids → a raid → Hall of Fame (the user's example, 2026-11-29), for a region and a
 * difficulty, both in the URL:
 * - the raid's three leading guilds (`/pve/raid`), each with its bosses defeated;
 * - every boss in the raid's order with the first three guilds to kill it and when
 *   (`/pve/bosses?top=3`); a place nobody has taken says TBA. A boss opens its rankings.
 * Above them, the expansion → raid filter (RaidPicker): a raid opens its Hall of Fame in the
 * same region and difficulty.
 * Without a difficulty in the URL, the hardest one any boss has guilds on (Soulseeker
 * picks it), and the leaders follow it.
 */
export function RaidHallOfFamePage({ raid, search }: { raid: Raid; search: RaidSearch }) {
  const dates = useDates();
  const { t, names } = useI18n();
  const site = useSite();
  const region = search.region ?? 'world';
  const bosses = useQuery({
    ...raidBossesQuery({ raidSlug: raid.slug, region, difficulty: search.difficulty, top: 3 }),
    placeholderData: keepPreviousData,
  });
  const difficulty = search.difficulty ?? bosses.data?.difficulty ?? undefined;
  const board = useQuery({
    ...raidBoardQuery({ raidSlug: raid.slug, region, difficulty: difficulty ?? 'mythic' }),
    // Waits for the difficulty the bosses answered at, so both speak of one
    enabled: !!search.difficulty || !!bosses.data,
    placeholderData: keepPreviousData,
  });
  const icon = raidIconUrl(raid);
  const date = (iso: string) => dates.format(iso, { dateStyle: 'medium' });
  const dateTime = (iso: string) => dates.format(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const linkFor = (next: RaidSearch) => ({
    to: '/$game/$locale/pve/raids/$raid/hall-of-fame' as const,
    params: { ...site, raid: raid.slug },
    search: { region: search.region, difficulty: search.difficulty, ...next },
    // A key left out must be absent from the URL too, or its tab is marked current
    activeOptions: { explicitUndefined: true },
  });

  const byBoss = new Map((bosses.data?.bosses ?? []).map((b) => [b.bossSlug, b.bossRankings]));
  const leaders = board.data?.guilds ?? [];
  const meta = [regionLabel(t, region), difficulty && t(`difficulty.${difficulty}`)]
    .filter(Boolean)
    .join(' · ');

  return (
    <Page className={styles.page}>
      <PageTitle className={styles.title}>
        {icon && <GameIcon src={icon} label="" />}
        <span>{`${t('nav.hallOfFame')} · ${raidName(names, raid)}`}</span>
      </PageTitle>

      <RaidPicker raid={raid} search={search} />
      <RaidTabs region={region} difficulty={difficulty} linkFor={linkFor} />

      <WidgetFrame size="large" aria-label={t('hof.leaders')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('hof.leaders')}</WidgetTitle>
          <span className={styles.meta}>{meta}</span>
        </WidgetHeader>
        {board.isError ? (
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        ) : !board.data ? (
          <div className={styles.skeleton} aria-busy />
        ) : (
          <Podium
            stale={board.isPlaceholderData}
            entries={[0, 1, 2].map((i) => {
              const entry = leaders[i];
              return entry ? (
                <>
                  <RaidGuild guild={entry.guild} size="md" />
                  <span className={styles.progress}>
                    {t('hof.progress', {
                      done: bossesDefeated(raid.encounters, entry.encountersDefeated),
                      total: raid.encounters.length,
                    })}
                  </span>
                </>
              ) : null;
            })}
          />
        )}
      </WidgetFrame>

      <WidgetFrame size="large" aria-label={t('hof.bosses')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('hof.bosses')}</WidgetTitle>
          <span className={styles.meta}>{meta}</span>
        </WidgetHeader>
        {bosses.isError ? (
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        ) : !bosses.data ? (
          <div className={styles.skeleton} aria-busy />
        ) : (
          <ul className={styles.bosses} data-stale={bosses.isPlaceholderData || undefined}>
            {raid.encounters.map((boss) => {
              const art = boss.iconUrl;
              const label = bossName(names, raid, boss);
              return (
                <li key={boss.slug} className={styles.boss}>
                  <h2 className={styles.bossName}>
                    {/* The boss's rankings, in the same region and difficulty */}
                    <Link
                      className={styles.bossLink}
                      to="/$game/$locale/pve/raids/$raid/bosses/$boss"
                      params={{ ...site, raid: raid.slug, boss: boss.slug }}
                      search={search}
                    >
                      {art ? <GameIcon src={art} label="" size="md" /> : <UnknownIcon label="" />}
                      <span>
                        <RollText>{label}</RollText>
                      </span>
                    </Link>
                  </h2>
                  <ol className={styles.kills}>
                    {firstKills(byBoss.get(boss.slug)).map((kill, i) => (
                      <li key={i} className={styles.kill}>
                        <Place place={i + 1} />
                        {kill ? (
                          <span className={styles.killer}>
                            <RaidGuild guild={kill.guild} />
                            <time
                              className={styles.date}
                              dateTime={kill.firstDefeated!}
                              title={dateTime(kill.firstDefeated!)}
                            >
                              {date(kill.firstDefeated!)}
                            </time>
                          </span>
                        ) : (
                          <span className={styles.tba}>{t('hof.tba')}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        )}
      </WidgetFrame>
    </Page>
  );
}
