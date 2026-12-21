import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Fragment, useState } from 'react';
import {
  bossName,
  raidBossesQuery,
  raidName,
  type Raid,
  type RaidBossKill,
  type RaidEncounter,
} from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { firstKills, type RaidDifficulty, type RaidSearch } from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { GuildBossKill } from '@/components/pve/guild/GuildBossKill/GuildBossKill';
import { RaidPicker } from '@/components/pve/raids/RaidPicker/RaidPicker';
import {
  GuildCompareToggle,
  Place,
  Podium,
  RaidGuild,
  RaidTabs,
  RowToggle,
  RowToggleCell,
  RowToggleHead,
} from '@/components/pve/raids/raidParts/raidParts';
import {
  ComparePicksContext,
  useComparePicks,
} from '@/components/widgets/CompareToggle/comparePicks';
import { CompareHeading } from '@/components/widgets/CompareToggle/CompareToggle';
import styles from './RaidBossPage.module.css';
import { useDates } from '@/lib/ui/useDates';

/** Soulseeker keeps a boss's first 50 guilds a board */
const TOP = 50;

/**
 * Raids → a raid → Boss Rankings → a boss (the user's example, 2026-11-30): its board for
 * a region and a difficulty (both in the URL), from `/pve/bosses?bossSlug=…&top=50`.
 * - The expansion → raid → boss filter (RaidPicker), then the region and difficulty tabs.
 * - Its first three kills, side by side (Podium).
 * - The board: place, guild (in its faction's colour), the raiders' item level, pulls, and
 *   when it was killed, or "In progress" for a guild still on it. A kill opens to its
 *   group (the guild page's GuildBossKill; the user, 2026-12-04), asked for once opened.
 * Without a difficulty in the URL, the hardest one with guilds (Soulseeker's pick).
 */
export function RaidBossPage({
  raid,
  boss,
  search,
}: {
  raid: Raid;
  boss: RaidEncounter;
  search: RaidSearch;
}) {
  const dates = useDates();
  const { t, names, locale } = useI18n();
  // Compare: mark two guilds, the second opens the guild comparison
  const marks = useComparePicks('pve', 'guild');
  const site = useSite();
  const region = search.region ?? 'world';
  const board = useQuery({
    ...raidBossesQuery({
      raidSlug: raid.slug,
      bossSlug: boss.slug,
      region,
      difficulty: search.difficulty,
      top: TOP,
    }),
    placeholderData: keepPreviousData,
  });
  const difficulty = search.difficulty ?? board.data?.difficulty ?? undefined;
  const rankings = [...(board.data?.bosses[0]?.bossRankings ?? [])].sort((a, b) => a.rank - b.rank);
  const name = bossName(names, raid, boss);
  const art = boss.iconUrl;
  const dateTime = (iso: string) => dates.format(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const num = (n: number, digits = 0) =>
    n.toLocaleString(locale.htmlLang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const meta = [
    raidName(names, raid),
    regionLabel(t, region),
    difficulty && t(`difficulty.${difficulty}`),
  ]
    .filter(Boolean)
    .join(' · ');

  const linkFor = (next: RaidSearch) => ({
    to: '/$game/$locale/pve/raids/$raid/bosses/$boss' as const,
    params: { ...site, raid: raid.slug, boss: boss.slug },
    search: { region: search.region, difficulty: search.difficulty, ...next },
    // A key left out must be absent from the URL too, or its tab is marked current
    activeOptions: { explicitUndefined: true },
  });

  return (
    <Page className={styles.page}>
      <PageTitle className={styles.title}>
        {art ? <GameIcon src={art} label="" /> : <UnknownIcon label="" />}
        <span>{`${t('nav.bossRankings')} · ${name}`}</span>
      </PageTitle>

      <RaidPicker raid={raid} boss={boss} search={search} />
      <RaidTabs region={region} difficulty={difficulty} linkFor={linkFor} />

      {board.isError ? (
        <WidgetFrame size="large" aria-label={t('boss.rankings')}>
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        </WidgetFrame>
      ) : !board.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <>
          <WidgetFrame size="large" aria-label={t('boss.firstKills')}>
            <WidgetHeader className={styles.header}>
              <WidgetTitle className={styles.sectionTitle}>{t('boss.firstKills')}</WidgetTitle>
              <span className={styles.meta}>{meta}</span>
            </WidgetHeader>
            <Podium
              stale={board.isPlaceholderData}
              entries={firstKills(rankings).map((kill) =>
                kill ? (
                  <>
                    <RaidGuild guild={kill.guild} size="md" colored />
                    <time className={styles.when} dateTime={kill.firstDefeated!}>
                      {dateTime(kill.firstDefeated!)}
                    </time>
                  </>
                ) : null,
              )}
            />
          </WidgetFrame>

          <WidgetFrame size="large" aria-label={t('boss.rankings')}>
            <WidgetHeader className={styles.header}>
              <WidgetTitle className={styles.sectionTitle}>{t('boss.rankings')}</WidgetTitle>
              <span className={styles.meta}>{meta}</span>
            </WidgetHeader>
            {rankings.length === 0 ? (
              <p className={styles.message}>{t('boss.empty')}</p>
            ) : (
              <div className={styles.scroll}>
                <table className={styles.table} data-stale={board.isPlaceholderData || undefined}>
                  <thead>
                    <tr>
                      <RowToggleHead label={t('boss.kill')} />
                      <th scope="col" className={styles.colRank}>
                        {t('widget.rank')}
                      </th>
                      <th scope="col" className={styles.colGuild}>
                        {t('nav.guild')}
                      </th>
                      <th scope="col" className={styles.colNumber}>
                        {t('boss.itemLevel')}
                      </th>
                      <th scope="col" className={styles.colNumber}>
                        {t('boss.pulls')}
                      </th>
                      <th scope="col" className={styles.colStatus}>
                        {t('boss.status')}
                      </th>
                      <th scope="col" className={styles.colCompare}>
                        <CompareHeading />
                      </th>
                    </tr>
                  </thead>
                  <ComparePicksContext.Provider value={marks}>
                    <tbody>
                      {rankings.map((r) => (
                        <BossRow
                          key={`${r.rank}-${r.guild.id}`}
                          entry={r}
                          raid={raid}
                          boss={boss}
                          difficulty={difficulty}
                          num={num}
                          dateTime={dateTime}
                        />
                      ))}
                    </tbody>
                  </ComparePicksContext.Provider>
                </table>
              </div>
            )}
          </WidgetFrame>
          <p className={styles.note}>{t('boss.top', { count: TOP })}</p>
        </>
      )}
    </Page>
  );
}

/**
 * A guild's row on the board; a kill (by a guild with an address, on a known difficulty)
 * opens under it to the kill's group (GuildBossKill), asked for once opened
 */
function BossRow({
  entry: r,
  raid,
  boss,
  difficulty,
  num,
  dateTime,
}: {
  entry: RaidBossKill;
  raid: Raid;
  boss: RaidEncounter;
  difficulty: RaidDifficulty | undefined;
  num: (n: number, digits?: number) => string;
  dateTime: (iso: string) => string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const g = r.guild;
  const guild =
    g.name && g.realmSlug && g.region
      ? { region: g.region, realm: g.realmSlug, name: g.name }
      : null;
  const opens = !!(r.firstDefeated && guild && difficulty);
  return (
    <Fragment>
      <tr data-open={open || undefined}>
        <RowToggleCell>
          {opens && (
            <RowToggle
              open={open}
              label={t(open ? 'boss.hideKill' : 'boss.showKill', { guild: g.name ?? '' })}
              onToggle={() => setOpen(!open)}
            />
          )}
        </RowToggleCell>
        <td className={styles.colRank}>
          {/* The first three on their badges */}
          {r.firstDefeated && r.rank <= 3 ? <Place place={r.rank} size="sm" /> : num(r.rank)}
        </td>
        <td className={styles.colGuild}>
          <RaidGuild guild={g} colored />
        </td>
        <td className={styles.colNumber}>{r.itemLevelAvg ? num(r.itemLevelAvg, 1) : '–'}</td>
        <td className={styles.colNumber}>{r.attempts ? num(r.attempts) : '–'}</td>
        <td className={styles.colStatus}>
          {r.firstDefeated ? (
            <time dateTime={r.firstDefeated}>{dateTime(r.firstDefeated)}</time>
          ) : (
            <span className={styles.progressing}>{t('boss.progressing')}</span>
          )}
        </td>
        <td className={styles.colCompare}>
          <GuildCompareToggle guild={g} />
        </td>
      </tr>
      {open && opens && (
        <tr className={styles.details}>
          <td colSpan={7}>
            <GuildBossKill guild={guild!} raid={raid} boss={boss.slug} difficulty={difficulty!} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}
