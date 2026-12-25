import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { mplusSeasonsQuery, type PveBoard } from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { PveTierList } from '@/components/tier-list/TierLists/TierLists';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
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
import type { MplusRunsSearch } from '@/lib/pve/mythic-plus/mplusRuns';
import { useSite } from '@/lib/site/site';
import { MplusArchiveNote } from '@/components/pve/mythic-plus/MplusArchiveNote/MplusArchiveNote';
import { MplusCompositionsWidget } from '@/components/pve/mythic-plus/MplusCompositionsWidget/MplusCompositionsWidget';
import { MplusRunsBoard } from '@/components/pve/mythic-plus/MplusRunsBoard/MplusRunsBoard';
import { MplusSeasonInfo } from '@/components/pve/mythic-plus/MplusSeasonInfo/MplusSeasonInfo';
import { PveRepresentationWidget } from '@/components/pve/mythic-plus/PveRepresentationWidget/PveRepresentationWidget';
import styles from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage.module.css';
import { useNow } from '@/lib/ui/clock';

/**
 * Mythic+ → Leaderboards → Runs (the user's design, 2026-11-28): the season's best timed
 * runs by score (MplusRunsBoard, full size). Above it: the heading with the season's facts
 * (as the character board), the region bar and the dungeons (all, or one: each its icon and
 * short name). Everything is in the URL (`?region=eu&dungeon=murder-row&page=2`).
 *
 * `archive` is the archive page (the user, 2026-11-29): a finished season (`?season=`, the
 * latest when absent) picked from a dropdown in the season's facts, without the tier list;
 * the spec representation counts that season (and dungeon).
 */
export function MplusRunsPage({
  archive = false,
  search,
  onSearch,
}: {
  archive?: boolean;
  search: MplusRunsSearch;
  onSearch: (next: MplusRunsSearch) => void;
}) {
  const now = useNow();
  const { t, expansionName } = useI18n();
  const site = useSite();
  const region = search.region ?? 'world';
  const seasons = useQuery(mplusSeasonsQuery());
  const past = archive ? pastSeasons(seasons.data?.seasons, new Date(now)) : [];
  const season = archive
    ? archiveSeason(past, search.season)
    : liveSeason(seasons.data?.seasons, region, new Date(now));
  // A dungeon the season does not run (an old link) shows them all
  const dungeon = season?.dungeons.find((d) => d.slug === search.dungeon) ?? null;
  const art = iconUrl('game-modes/mplus');
  const title = t(archive ? 'archive.mplusRunsTitle' : 'runs.pageTitle');

  const to = (next: { region?: PveBoard; dungeon?: string | null }) => {
    const r = next.region ?? region;
    const d = next.dungeon === undefined ? dungeon?.slug : next.dungeon;
    const picked = { region: r === 'world' ? undefined : r, dungeon: d ?? undefined };
    // A key left out must be absent from the URL too, or its tab is marked current
    const activeOptions = { explicitUndefined: true };
    if (archive)
      return {
        to: '/$game/$locale/pve/mythic-plus/archives/runs' as const,
        params: site,
        search: { season: search.season, ...picked },
        activeOptions,
      };
    return {
      to: '/$game/$locale/pve/mythic-plus/runs' as const,
      params: site,
      search: picked,
      activeOptions,
    };
  };

  // The archive waits for the catalogue: without a season it would show the live one
  if (archive && !season) {
    return (
      <Page className={styles.page}>
        <PageTitle className={styles.title}>{title}</PageTitle>
        {seasons.isError && <p role="alert">{t('widget.unavailable')}</p>}
      </Page>
    );
  }
  const archived = archive ? season?.slug : undefined;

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
                  // Another season has other dungeons: back to all of them, page 1
                  onChange={(next) => onSearch({ season: next, region: search.region })}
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

      <WidgetGrid dense>
        {/* At the top, as on the character boards: the region's tier list (the user, 2026-11-28) */}
        {!archive && <PveTierList region={region} compact />}
        <MplusRunsBoard
          // Another season is another board: no stale rows under its dungeons
          key={archived ?? 'live'}
          archive={archived}
          region={region}
          dungeon={dungeon?.slug ?? undefined}
          dungeons={season?.dungeons ?? []}
          page={search.page ?? 1}
          // Page 1 is left out of the URL
          onPageChange={(next) => onSearch({ ...search, page: next > 1 ? next : undefined })}
        />
        {/* At the foot, following the board's season, region and dungeon: the most played
            parties (the user, 2026-11-29), then who plays what */}
        <MplusCompositionsWidget
          region={region}
          dungeon={dungeon?.slug ?? undefined}
          archive={archived}
        />
        <PveRepresentationWidget
          region={region}
          role="all"
          dungeon={dungeon?.slug ?? undefined}
          archive={archived}
          size="large"
        />
      </WidgetGrid>
    </Page>
  );
}
