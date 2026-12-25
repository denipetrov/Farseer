import { useNumber } from '@/lib/ui/useNumber';
import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { mplusCompositionsQuery, mplusSeasonsQuery, type PveBoard } from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { classSpecTree } from '@/components/widgets/IconFilter/filterTrees';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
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
  COMPOSITION_TOPS,
  DEFAULT_COMPOSITION_TOP,
  matchingCompositions,
  type MplusCompositionsSearch,
} from '@/lib/pve/mythic-plus/mplusCompositions';
import { useSite } from '@/lib/site/site';
import { CompositionList } from '@/components/pve/mythic-plus/CompositionList/CompositionList';
import { MplusArchiveNote } from '@/components/pve/mythic-plus/MplusArchiveNote/MplusArchiveNote';
import { MplusSeasonInfo } from '@/components/pve/mythic-plus/MplusSeasonInfo/MplusSeasonInfo';
import { StatsSelect } from '@/components/widgets/StatsControls/StatsControls';
import styles from '@/components/pve/mythic-plus/PveRepresentationPage/PveRepresentationPage.module.css';
import { useNow } from '@/lib/ui/clock';

/**
 * Mythic+ → Stats → Compositions (the user's example, 2026-11-29): the 50 most played
 * parties among the season's best runs, from `GET /pve/mplus-compositions`. Laid out as the
 * spec representation page: heading, region bar, then how many runs to count (100, 1,000,
 * 10,000) and the dungeons, over the list (CompositionList).
 *
 * A class → spec filter (the user, 2026-11-29) keeps the parties with such a member. The
 * endpoint takes none, so it filters the 50 most played; the summary says how many match.
 *
 * `archive` is the page under Archives: a finished season (`?season=`, the latest when
 * absent) picked from a dropdown in the season's facts. Everything is in the URL.
 */
export function MplusCompositionsPage({
  archive = false,
  search,
  onSearch,
}: {
  archive?: boolean;
  search: MplusCompositionsSearch;
  onSearch: (next: MplusCompositionsSearch) => void;
}) {
  const now = useNow();
  const { t, name, expansionName } = useI18n();
  const tree = useMemo(() => classSpecTree(name), [name]);
  const site = useSite();
  const region = search.region ?? 'world';
  const top = search.top ?? DEFAULT_COMPOSITION_TOP;
  const seasons = useQuery(mplusSeasonsQuery());
  const past = archive ? pastSeasons(seasons.data?.seasons, new Date(now)) : [];
  const season = archive
    ? archiveSeason(past, search.season)
    : liveSeason(seasons.data?.seasons, region, new Date(now));
  const archived = archive ? season?.slug : undefined;
  // A dungeon the season doesn't run (an old link) shows them all
  const dungeon = season?.dungeons.find((d) => d.slug === search.dungeon) ?? null;
  const board = useQuery({
    ...mplusCompositionsQuery({
      region,
      season: archived,
      dungeon: dungeon?.slug ?? undefined,
      top,
    }),
    placeholderData: keepPreviousData,
    // The archive waits for its season: without one this would count the live season
    enabled: !archive || !!archived,
  });
  const data = board.data;
  const { class: cls, spec } = search;
  const shown = data ? matchingCompositions(data.compositions, { cls, spec }) : [];
  const num = useNumber();
  const art = iconUrl('game-modes/mplus');
  const title = t(archive ? 'comp.archiveTitle' : 'comp.pageTitle');

  const to = (next: Partial<{ region: PveBoard; dungeon: string | null }>) => {
    const s = { region, dungeon: dungeon?.slug ?? null, ...next };
    const picked = {
      region: s.region === 'world' ? undefined : s.region,
      dungeon: s.dungeon ?? undefined,
      top: search.top,
      class: cls,
      spec,
    } satisfies MplusCompositionsSearch;
    // A key left out must be absent from the URL too, or its tab is marked current
    const activeOptions = { explicitUndefined: true };
    if (archive)
      return {
        to: '/$game/$locale/pve/mythic-plus/archives/stats/compositions' as const,
        params: site,
        search: { season: search.season, ...picked },
        activeOptions,
      };
    return {
      to: '/$game/$locale/pve/stats/mythic-plus/compositions' as const,
      params: site,
      search: picked,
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
            picker={
              archived && (
                <SeasonSelect
                  options={past.map((s) => ({
                    value: s.slug,
                    label: mplusSeasonName(s, expansionName),
                    disabled: !s.hasArchivedData,
                  }))}
                  value={archived}
                  // Another season has other dungeons: back to all of them
                  onChange={(next) => onSearch({ ...search, season: next, dungeon: undefined })}
                />
              )
            }
          />
        )}
      </div>

      {archive && <MplusArchiveNote />}

      <div className={tabBar.bar} data-dense>
        <nav className={tabBar.group} aria-label={t('widget.region')}>
          {MPLUS_BOARDS.map((r) => (
            <Link
              key={r}
              className={tabBar.tab}
              {...to({ region: r })}
              aria-current={r === region ? 'page' : undefined}
            >
              {regionLabel(t, r)}
            </Link>
          ))}
        </nav>
      </div>

      <div className={styles.controls}>
        <StatsSelect
          label={t('comp.topLabel')}
          value={top}
          options={COMPOSITION_TOPS.map((n) => ({
            value: n,
            label: t('comp.top', { count: num(n) }),
          }))}
          onPick={(next) =>
            onSearch({ ...search, top: next === DEFAULT_COMPOSITION_TOP ? undefined : next })
          }
        />
        {/* The season's dungeons, or all of them */}
        <nav className={tabBar.group} aria-label={t('mplus.dungeons')}>
          <Link
            className={tabBar.tab}
            {...to({ dungeon: null })}
            aria-current={!dungeon ? 'page' : undefined}
          >
            {t('rep.allDungeons')}
          </Link>
          {season?.dungeons.map((d) => (
            <Link
              key={d.id}
              className={`${tabBar.tab} ${styles.dungeonTab}`}
              {...to({ dungeon: d.slug })}
              aria-current={d.slug === dungeon?.slug ? 'page' : undefined}
              title={d.name ?? undefined}
            >
              {d.iconUrl && <img src={d.iconUrl} alt="" loading="lazy" />}
              <span>{d.shortName ?? d.name}</span>
            </Link>
          ))}
        </nav>
      </div>

      <WidgetGrid dense>
        <IconFilter
          options={tree}
          value={cls ? (spec ? [cls, spec] : [cls]) : []}
          levels={[t('filter.class'), t('filter.spec')]}
          label={t('comp.filter')}
          onChange={([first, second]) => onSearch({ ...search, class: first, spec: second })}
        />
        <WidgetFrame size="large" aria-label={t('nav.compositions')}>
          <WidgetHeader className={styles.chartHeader}>
            <WidgetTitle className={styles.chartTitle}>{t('nav.compositions')}</WidgetTitle>
            <span className={styles.chartMeta}>
              {[
                regionLabel(t, region),
                season && mplusSeasonName(season, expansionName),
                dungeon ? dungeon.name : t('rep.allDungeons'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </WidgetHeader>
          {board.isError ? (
            <p className={styles.message} role="alert">
              {t('widget.unavailable')}
            </p>
          ) : !data ? (
            <div className={styles.skeleton} aria-busy />
          ) : shown.length === 0 ? (
            <p className={styles.message}>
              {t(data.compositions.length === 0 ? 'comp.empty' : 'comp.noneFiltered')}
            </p>
          ) : (
            <CompositionList compositions={shown} stale={board.isPlaceholderData} />
          )}
        </WidgetFrame>
      </WidgetGrid>

      {data && data.compositions.length > 0 && (
        <p className={styles.summary}>
          {t(cls ? 'comp.summaryFiltered' : 'comp.summary', {
            runs: num(data.runs),
            shown: num(shown.length),
            count: num(data.compositions.length),
          })}
        </p>
      )}
    </Page>
  );
}
