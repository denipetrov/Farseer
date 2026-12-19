import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { ApiError } from '@/api/errors';
import { mplusSeasonsQuery, pveSpecRepresentationQuery, type PveBoard } from '@/api/pve';
import { SpecBarChart } from '@/components/widgets/SpecBarChart/SpecBarChart';
import {
  WidgetFooter,
  WidgetFrame,
  WidgetHeader,
  WidgetTitle,
} from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { liveSeason, mplusSeasonName } from '@/lib/pve/mythic-plus/mplusBoard';
import { asRepresentedSpecs } from '@/lib/pve/mythic-plus/pveRepresentation';
import { shownSpecs } from '@/lib/stats/representation';
import { useSite } from '@/lib/site/site';
import type { TierRole } from '@/lib/stats/tierRoles';
import styles from './PveRepresentationWidget.module.css';
import { useNow } from '@/lib/ui/clock';
import { RollText } from '@/components/ui/RollText/RollText';

/**
 * The Mythic+ spec representation as a widget (the user, 2026-11-28; the PvP home's
 * RepresentationWidget): this season's specs, every dungeon, in a region, under a role or
 * class filter.
 * - `medium` on the PvE home, under each role's board: that role's specs (at most 14: all fit
 *   the compact chart).
 * - `large` at the foot of the Mythic+ board, as the PvP bracket pages' cutoffs: the
 *   board's region and filter, the full chart.
 * - `dungeon` (the Runs page's dungeon tab, the user, 2026-11-28): that dungeon's runs only;
 *   the previous chart stays, faded, while the next one loads.
 * - `archive` (the archive boards, the user, 2026-11-29): that finished season; its links
 *   stay under Archives.
 * Its bars open the Mythic+ board filtered to the spec; the footer, the full page.
 */
export function PveRepresentationWidget({
  region,
  role = 'all',
  cls,
  dungeon,
  archive,
  size = 'medium',
}: {
  region: PveBoard;
  role?: TierRole;
  /** One class's specs only (the board's class filter) */
  cls?: string;
  /** One dungeon of the season (its slug); absent: all of them */
  dungeon?: string;
  /** A finished season's slug; absent: the live season */
  archive?: string;
  size?: 'medium' | 'large';
}) {
  const now = useNow();
  const { t, expansionName } = useI18n();
  const site = useSite();
  const seasons = useQuery(mplusSeasonsQuery()).data?.seasons;
  const season = archive
    ? seasons?.find((s) => s.slug === archive)
    : liveSeason(seasons, region, new Date(now));
  const dungeonInfo = dungeon ? season?.dungeons.find((d) => d.slug === dungeon) : undefined;
  const { data, error, isError, isPlaceholderData } = useQuery({
    ...pveSpecRepresentationQuery(region, dungeon ?? 'all', archive),
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const specs = data
    ? shownSpecs(asRepresentedSpecs(data.specs), role).filter((s) => !cls || s.sp.classSlug === cls)
    : [];
  // A 404 is a snapshot never counted, not a failure
  const missing = error instanceof ApiError && error.status === 404;
  const regionSearch = region === 'world' ? undefined : region;
  const fullSearch = {
    role: role === 'all' ? undefined : role,
    region: regionSearch,
    dungeon,
  };
  // Shares of what is shown: within the role or class
  const shownPicks = specs.reduce((n, s) => n + s.entry.count, 0);

  return (
    <WidgetFrame size={size} aria-label={t('nav.representation')} className={styles.frame}>
      <WidgetHeader className={styles.header}>
        <WidgetTitle className={styles.title}>{t('nav.representation')}</WidgetTitle>
        <span className={styles.meta}>
          {[
            regionLabel(t, region),
            season && mplusSeasonName(season, expansionName),
            dungeon && (dungeonInfo?.name ?? dungeon),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </WidgetHeader>
      <div className={styles.body} data-stale={isPlaceholderData || undefined}>
        {isError ? (
          <p className={styles.message}>
            {missing ? t(archive ? 'rep.pveNoArchive' : 'rep.pveMissing') : t('widget.unavailable')}
          </p>
        ) : !data ? (
          <div className={styles.skeleton} aria-busy />
        ) : specs.length === 0 ? (
          <p className={styles.message}>{t('rep.noSpecs')}</p>
        ) : (
          <SpecBarChart
            specs={specs}
            classified={shownPicks}
            compact={size === 'medium'}
            unit="picks"
            linkFor={(sp) => {
              const picked = { class: sp.classSlug, spec: sp.slug, region: regionSearch };
              return archive
                ? {
                    to: '/$game/$locale/pve/mythic-plus/archives/characters',
                    params: site,
                    search: { season: archive, ...picked },
                  }
                : { to: '/$game/$locale/pve/mythic-plus/characters', params: site, search: picked };
            }}
          />
        )}
      </div>
      <WidgetFooter>
        <span className={styles.fullLink}>
          <Link
            {...(archive
              ? {
                  to: '/$game/$locale/pve/mythic-plus/archives/stats/representation' as const,
                  params: site,
                  search: { season: archive, ...fullSearch },
                }
              : {
                  to: '/$game/$locale/pve/stats/mythic-plus/representation' as const,
                  params: site,
                  search: fullSearch,
                })}
          >
            <RollText>{t('rep.viewFull')}</RollText>
            <span aria-hidden>→</span>
          </Link>
        </span>
      </WidgetFooter>
    </WidgetFrame>
  );
}
