import { useNumber } from '@/lib/ui/useNumber';
import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useState, type CSSProperties } from 'react';
import { ApiError } from '@/api/errors';
import { mplusCutoffsQuery, mplusSeasonQuery, mplusSeasonsQuery } from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import {
  MPLUS_BOARDS,
  archiveSeason,
  liveSeason,
  mplusSeasonName,
  pastSeasons,
} from '@/lib/pve/mythic-plus/mplusBoard';
import {
  cutoffPercentiles,
  atPercentile,
  cutoffHistory,
  factionPopulations,
  keystoneRows,
  type MplusCutoffsSearch,
} from '@/lib/pve/mythic-plus/mplusCutoffs';
import { useSite } from '@/lib/site/site';
import { scoreColor } from '@/lib/pve/mythic-plus/mplusScoreColor';
import { CutoffChart } from '@/components/pve/mythic-plus/CutoffChart/CutoffChart';
import { MplusSeasonInfo } from '@/components/pve/mythic-plus/MplusSeasonInfo/MplusSeasonInfo';
import styles from './MplusCutoffsPage.module.css';
import { useDates } from '@/lib/ui/useDates';
import { useNow } from '@/lib/ui/clock';

const SHIELDS: Partial<Record<number, string>> = {
  0.1: iconUrl('pve/ranks/zeropointonepercent'),
  1: iconUrl('pve/ranks/onepercent'),
  5: iconUrl('pve/ranks/fivepercent'),
};

/**
 * Mythic+ → Stats → Cutoffs (the user's example, 2026-11-29). The score it takes to be in
 * each top percentage of a season, from `GET /pve/mplus-cutoffs` (Raider.io's estimates):
 * - tiles: the top 0.1%, 1% and 5% scores with their character counts, and the population;
 * - the chart: each percentile's score day by day (CutoffChart), the lines picked above it;
 * - the table: every percentile for both factions together and, on a region, each;
 * - the Keystone titles: rating, and the share of characters who reached it
 *   (`/pve/mplus-seasons`; per region, so not on World).
 * Scores wear the season's score colours (as the boards).
 *
 * `archive` is the page under Archives: a finished season (`?season=`, the latest when
 * absent) picked from a dropdown in the season's facts.
 */
export function MplusCutoffsPage({
  archive = false,
  search,
  onSearch,
}: {
  archive?: boolean;
  search: MplusCutoffsSearch;
  /** The season dropdown (the archive page) */
  onSearch?: (next: MplusCutoffsSearch) => void;
}) {
  const now = useNow();
  const dates = useDates();
  const { t, locale, expansionName } = useI18n();
  const site = useSite();
  const region = search.region ?? 'world';
  const [picked, setPicked] = useState<readonly number[]>();
  const seasons = useQuery(mplusSeasonsQuery());
  const past = archive ? pastSeasons(seasons.data?.seasons, new Date(now)) : [];
  const season = archive
    ? archiveSeason(past, search.season)
    : liveSeason(seasons.data?.seasons, region, new Date(now));
  const archived = archive ? season?.slug : undefined;
  const analysis = useQuery({
    ...mplusCutoffsQuery(region, archived),
    placeholderData: keepPreviousData,
    // The archive waits for its season: without one this would count the live season
    enabled: !archive || !!archived,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  // Its Keystone titles and score colours
  const details = useQuery(mplusSeasonQuery(season?.slug)).data;
  const data = analysis.data;
  const missing = analysis.error instanceof ApiError && analysis.error.status === 404;
  const factions = data ? factionPopulations(data) : [];
  const overall = factions[0];
  const percentiles = overall ? cutoffPercentiles(overall) : [];
  // The tiles, and the chart's first lines: the three highest
  const top = percentiles.slice(0, 3);
  const shown = picked ?? top;
  const titles = region === 'world' ? [] : keystoneRows(details?.cutoffs[region]);
  const art = iconUrl('game-modes/mplus');
  const title = t(archive ? 'cut.archiveTitle' : 'cut.title');

  const num = useNumber();
  const score = (n: number) =>
    n.toLocaleString(locale.htmlLang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percent = (fraction: number, digits = 1) =>
    fraction.toLocaleString(locale.htmlLang, {
      style: 'percent',
      maximumFractionDigits: digits,
    });
  const topLabel = (p: number) => t('cut.topPercent', { percent: percent(p / 100) });
  // --score-color: the score's colour on the season's scale
  const colored = (n: number) =>
    ({ '--score-color': scoreColor(n, details?.scoreColors) }) as CSSProperties;

  const to = (r: (typeof MPLUS_BOARDS)[number]) => {
    const inRegion = { region: r === 'world' ? undefined : r };
    const activeOptions = { explicitUndefined: true };
    if (archive)
      return {
        to: '/$game/$locale/pve/mythic-plus/archives/stats/cutoffs' as const,
        params: site,
        search: { season: search.season, ...inRegion },
        activeOptions,
      };
    return {
      to: '/$game/$locale/pve/stats/mythic-plus/cutoffs' as const,
      params: site,
      search: inRegion,
      activeOptions,
    };
  };

  // The archive waits for the catalogue
  if (archive && !season) {
    return (
      <Page className={styles.page}>
        <PageTitle className={styles.title}>{title}</PageTitle>
        {seasons.isError && <p role="alert">{t('widget.unavailable')}</p>}
      </Page>
    );
  }

  return (
    <Page className={styles.page}>
      <div className={styles.headingRow}>
        <PageTitle className={styles.title}>
          {art && <GameIcon src={art} label="" shape="round" />}
          <span>{title}</span>
        </PageTitle>
        {season && (
          <MplusSeasonInfo
            season={season}
            region={region}
            // The tiles below give them, from the page's own (fresher) analysis
            scores={false}
            picker={
              archived && (
                <SeasonSelect
                  options={past.map((s) => ({
                    value: s.slug,
                    label: mplusSeasonName(s, expansionName),
                    disabled: !s.hasArchivedData,
                  }))}
                  value={archived}
                  onChange={(next) => onSearch?.({ season: next, region: search.region })}
                />
              )
            }
          />
        )}
      </div>

      <p className={styles.note}>
        {t('cut.estimate')}
        {data &&
          ` ${t('cut.updated', {
            date: dates.format(`${data.snapshotDate}T00:00:00Z`, {
              dateStyle: 'medium',
              timeZone: 'UTC',
            }),
          })}`}
      </p>

      <div className={tabBar.bar} data-dense>
        <nav className={tabBar.group} aria-label={t('widget.region')}>
          {MPLUS_BOARDS.map((r) => (
            <Link
              key={r}
              className={tabBar.tab}
              {...to(r)}
              aria-current={r === region ? 'page' : undefined}
            >
              {regionLabel(t, r)}
            </Link>
          ))}
        </nav>
      </div>

      {analysis.isError ? (
        <WidgetFrame size="large" aria-label={t('nav.cutoffs')}>
          <p className={styles.message} role={missing ? undefined : 'alert'}>
            {missing ? t('cut.missing') : t('widget.unavailable')}
          </p>
        </WidgetFrame>
      ) : !data || !overall ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <div className={styles.body} data-stale={analysis.isPlaceholderData || undefined}>
          <dl className={styles.tiles}>
            {top.map((p) => {
              const cut = atPercentile(overall, p);
              if (!cut) return null;
              return (
                <div key={p} className={styles.tile}>
                  <dt>{topLabel(p)}</dt>
                  <dd>
                    {SHIELDS[p] && <img loading="lazy" src={SHIELDS[p]} alt="" draggable={false} />}
                    <strong className={styles.score} style={colored(cut.cutoffScore)}>
                      {score(cut.cutoffScore)}
                    </strong>
                    <span>{t('cut.characters', { count: num(cut.tailSize) })}</span>
                  </dd>
                </div>
              );
            })}
            <div className={styles.tile}>
              <dt>{t('cut.population')}</dt>
              <dd>
                <strong>{num(overall.population)}</strong>
              </dd>
            </div>
          </dl>

          <WidgetFrame size="large" aria-label={t('cut.chartTitle')}>
            <WidgetHeader className={styles.header}>
              <WidgetTitle className={styles.sectionTitle}>{t('cut.chartTitle')}</WidgetTitle>
              <div className={styles.toggles} role="group" aria-label={t('cut.show')}>
                {percentiles.map((p) => {
                  const on = shown.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      className={tabBar.tab}
                      aria-pressed={on}
                      // The last one stays: an empty chart says nothing
                      onClick={() =>
                        setPicked(
                          on
                            ? shown.length > 1
                              ? shown.filter((s) => s !== p)
                              : shown
                            : [...shown, p],
                        )
                      }
                    >
                      {topLabel(p)}
                    </button>
                  );
                })}
              </div>
            </WidgetHeader>
            <div className={styles.chart}>
              <CutoffChart
                history={cutoffHistory(data)}
                percentiles={percentiles}
                shown={shown}
                label={topLabel}
              />
            </div>
          </WidgetFrame>

          <WidgetFrame size="large" aria-label={t('cut.table')}>
            <WidgetHeader className={styles.header}>
              <WidgetTitle className={styles.sectionTitle}>{t('cut.table')}</WidgetTitle>
            </WidgetHeader>
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('widget.faction')}</th>
                    <th scope="col">{t('cut.population')}</th>
                    {percentiles.map((p) => (
                      <th key={p} scope="col">
                        {topLabel(p)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {factions.map((f) => (
                    <tr key={f.faction}>
                      <th scope="row">
                        {t(f.faction === 'all' ? 'cut.all' : `faction.${f.faction}`)}
                      </th>
                      <td>{num(f.population)}</td>
                      {percentiles.map((p) => {
                        const cut = atPercentile(f, p);
                        return (
                          <td key={p}>
                            {cut ? (
                              <span
                                className={styles.score}
                                style={colored(cut.cutoffScore)}
                                title={t('cut.characters', { count: num(cut.tailSize) })}
                              >
                                {score(cut.cutoffScore)}
                              </span>
                            ) : (
                              '–'
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </WidgetFrame>
        </div>
      )}

      {/* The titles come from the season list, so they show where the analysis is missing too */}
      <WidgetFrame size="large" aria-label={t('cut.titles')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('cut.titles')}</WidgetTitle>
        </WidgetHeader>
        {titles.length === 0 ? (
          <p className={styles.message}>
            {t(region === 'world' ? 'cut.titlesWorld' : 'cut.titlesNone')}
          </p>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('cut.titleName')}</th>
                  <th scope="col">{t('mplus.score')}</th>
                  <th scope="col">{t('cut.all')}</th>
                  <th scope="col">{t('faction.horde')}</th>
                  <th scope="col">{t('faction.alliance')}</th>
                </tr>
              </thead>
              <tbody>
                {titles.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">{row.title}</th>
                    <td>
                      <span className={styles.score} style={colored(row.score)}>
                        {num(row.score)}+
                      </span>
                    </td>
                    {[row.all, row.horde, row.alliance].map((share, i) => (
                      <td key={i}>
                        {share == null ? '–' : t('cut.topPercent', { percent: percent(share) })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </WidgetFrame>
    </Page>
  );
}
