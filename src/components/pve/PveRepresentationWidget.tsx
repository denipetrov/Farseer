import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ApiError } from '@/api/errors';
import { mplusSeasonsQuery, pveSpecRepresentationQuery, type PveBoard } from '@/api/pve';
import { SpecBarChart } from '@/components/pvp/SpecBarChart';
import { WidgetFooter, WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { liveSeason, mplusSeasonName } from '@/lib/mplusBoard';
import { asRepresentedSpecs } from '@/lib/pveRepresentation';
import { shownSpecs } from '@/lib/representation';
import { useSite } from '@/lib/site';
import type { TierRole } from '@/lib/wow/tierRoles';
import styles from './PveRepresentationWidget.module.css';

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
 * Its bars open the Mythic+ board filtered to the spec; the footer, the full page.
 */
export function PveRepresentationWidget({
  region,
  role = 'all',
  cls,
  dungeon,
  size = 'medium',
}: {
  region: PveBoard;
  role?: TierRole;
  /** One class's specs only (the board's class filter) */
  cls?: string;
  /** One dungeon of the season (its slug); absent: all of them */
  dungeon?: string;
  size?: 'medium' | 'large';
}) {
  const { t } = useI18n();
  const site = useSite();
  const season = liveSeason(useQuery(mplusSeasonsQuery()).data?.seasons, region);
  const dungeonInfo = dungeon ? season?.dungeons.find((d) => d.slug === dungeon) : undefined;
  const { data, isError, isPlaceholderData } = useQuery({
    ...pveSpecRepresentationQuery(region, dungeon ?? 'all'),
    placeholderData: keepPreviousData,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const specs = data
    ? shownSpecs(asRepresentedSpecs(data.specs), role).filter((s) => !cls || s.sp.classSlug === cls)
    : [];
  // Shares of what is shown: within the role or class
  const shownPicks = specs.reduce((n, s) => n + s.entry.count, 0);

  return (
    <WidgetFrame size={size} aria-label={t('nav.representation')} className={styles.frame}>
      <WidgetHeader className={styles.header}>
        <WidgetTitle className={styles.title}>{t('nav.representation')}</WidgetTitle>
        <span className={styles.meta}>
          {[
            regionLabel(t, region),
            season && mplusSeasonName(season),
            dungeon && (dungeonInfo?.name ?? dungeon),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </WidgetHeader>
      <div className={styles.body} data-stale={isPlaceholderData || undefined}>
        {isError ? (
          <p className={styles.message}>{t('widget.unavailable')}</p>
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
            linkFor={(sp) => ({
              to: '/$game/$locale/pve/mythic-plus/characters',
              params: site,
              search: {
                class: sp.classSlug,
                spec: sp.slug,
                region: region === 'world' ? undefined : region,
              },
            })}
          />
        )}
      </div>
      <WidgetFooter>
        <span className={styles.fullLink}>
          <Link
            to="/$game/$locale/pve/stats/mythic-plus/representation"
            params={site}
            search={{
              role: role === 'all' ? undefined : role,
              region: region === 'world' ? undefined : region,
              dungeon,
            }}
          >
            {t('rep.viewFull')}
            <span aria-hidden>→</span>
          </Link>
        </span>
      </WidgetFooter>
    </WidgetFrame>
  );
}
