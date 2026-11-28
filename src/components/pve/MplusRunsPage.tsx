import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { mplusSeasonsQuery, type PveBoard } from '@/api/pve';
import { GameIcon } from '@/components/GameIcon';
import { Page, PageTitle } from '@/components/Page';
import { tabBar } from '@/components/tabBar';
import { PveTierList } from '@/components/widgets/TierLists';
import { WidgetGrid } from '@/components/widgets/WidgetGrid';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets';
import { MPLUS_BOARDS, liveSeason } from '@/lib/mplusBoard';
import type { MplusRunsSearch } from '@/lib/mplusRuns';
import { useSite } from '@/lib/site';
import { MplusRunsBoard } from './MplusRunsBoard';
import { MplusSeasonInfo } from './MplusSeasonInfo';
import { PveRepresentationWidget } from './PveRepresentationWidget';
import styles from './MplusCharactersPage.module.css';

/**
 * Mythic+ → Leaderboards → Runs (the user's design, 2026-11-28): the season's best timed
 * runs by score (MplusRunsBoard, full size). Above it: the heading with the season's facts
 * (as the character board), the region bar and the dungeons (all, or one: each its icon and
 * short name). Everything is in the URL (`?region=eu&dungeon=murder-row&page=2`).
 */
export function MplusRunsPage({
  search,
  onSearch,
}: {
  search: MplusRunsSearch;
  onSearch: (next: MplusRunsSearch) => void;
}) {
  const { t } = useI18n();
  const site = useSite();
  const region = search.region ?? 'world';
  const season = liveSeason(useQuery(mplusSeasonsQuery()).data?.seasons, region);
  // A dungeon the season does not run (an old link) shows them all
  const dungeon = season?.dungeons.find((d) => d.slug === search.dungeon) ?? null;
  const art = iconUrl('game-modes/mplus');

  const to = (next: { region?: PveBoard; dungeon?: string | null }) => {
    const r = next.region ?? region;
    const d = next.dungeon === undefined ? dungeon?.slug : next.dungeon;
    return {
      to: '/$game/$locale/pve/mythic-plus/runs' as const,
      params: site,
      search: { region: r === 'world' ? undefined : r, dungeon: d ?? undefined },
      // A key left out must be absent from the URL too, or its tab is marked current
      activeOptions: { explicitUndefined: true },
    };
  };

  return (
    <Page className={styles.page}>
      <div className={styles.headingRow}>
        <PageTitle className={styles.title}>
          {art && <GameIcon src={art} label="" shape="round" />}
          <span>{t('runs.pageTitle')}</span>
        </PageTitle>
        {season && <MplusSeasonInfo season={season} region={region} />}
      </div>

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
        <PveTierList region={region} compact />
        <MplusRunsBoard
          region={region}
          dungeon={dungeon?.slug ?? undefined}
          dungeons={season?.dungeons ?? []}
          page={search.page ?? 1}
          // Page 1 is left out of the URL
          onPageChange={(next) => onSearch({ ...search, page: next > 1 ? next : undefined })}
        />
        {/* At the foot: who plays what this season in the region, in the dungeon tab's
            dungeon when one is picked (the user, 2026-11-28) */}
        <PveRepresentationWidget
          region={region}
          role="all"
          dungeon={dungeon?.slug ?? undefined}
          size="large"
        />
      </WidgetGrid>
    </Page>
  );
}
