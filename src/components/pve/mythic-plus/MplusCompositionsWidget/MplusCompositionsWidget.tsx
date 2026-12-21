import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { mplusCompositionsQuery, mplusSeasonsQuery, type PveBoard } from '@/api/pve';
import {
  WidgetFooter,
  WidgetFrame,
  WidgetHeader,
  WidgetTitle,
} from '@/components/widgets/Widget/Widget';
import { regionLabel, roleText } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { liveSeason, mplusSeasonName } from '@/lib/pve/mythic-plus/mplusBoard';
import {
  DEFAULT_COMPOSITION_TOP,
  matchingCompositions,
} from '@/lib/pve/mythic-plus/mplusCompositions';
import { useSite } from '@/lib/site/site';
import { resolveClass } from '@/lib/wow/classes';
import { roleKindOfSlug } from '@/lib/wow/roles';
import { resolveSpec } from '@/lib/wow/specs';
import { CompositionList } from '@/components/pve/mythic-plus/CompositionList/CompositionList';
import styles from '@/components/pve/mythic-plus/PveRepresentationWidget/PveRepresentationWidget.module.css';
import { useNow } from '@/lib/ui/clock';
import { RollText } from '@/components/ui/RollText/RollText';

/** The parties a widget shows */
const ROWS = 5;

/**
 * The compositions as a widget (the user, 2026-11-29): the five most played parties among
 * the board's best 1,000 runs. On the PvE home beside the top runs (the World, this season)
 * and at the foot of every Mythic+ leaderboard (its region, dungeon and class / spec / role
 * filter; `archive`, that finished season). A filter keeps the parties with such a member
 * among the 50 most played, each with its own rank and share. The footer opens the full page
 * with the same region, dungeon, class and spec (it has no role filter). The representation
 * widget's frame.
 */
export function MplusCompositionsWidget({
  region,
  dungeon,
  archive,
  cls,
  spec,
  role,
  size = 'large',
}: {
  region: PveBoard;
  /** The board's filter: a class, one of its specs, or a role */
  cls?: string;
  spec?: string;
  role?: string;
  /** `medium`: half the PvE home's row */
  size?: 'medium' | 'large';
  /** One dungeon of the season (its slug); absent: all of them */
  dungeon?: string;
  /** A finished season's slug; absent: the live season */
  archive?: string;
}) {
  const now = useNow();
  const { t, name, locale, expansionName } = useI18n();
  const site = useSite();
  const seasons = useQuery(mplusSeasonsQuery()).data?.seasons;
  const season = archive
    ? seasons?.find((s) => s.slug === archive)
    : liveSeason(seasons, region, new Date(now));
  const dungeonInfo = dungeon ? season?.dungeons.find((d) => d.slug === dungeon) : undefined;
  const { data, isError, isPlaceholderData } = useQuery({
    ...mplusCompositionsQuery({ region, season: archive, dungeon }),
    placeholderData: keepPreviousData,
  });
  const fullSearch = {
    region: region === 'world' ? undefined : region,
    dungeon,
    class: cls,
    spec,
  };
  const shown = data
    ? matchingCompositions(data.compositions, { cls, spec, role }).slice(0, ROWS)
    : [];
  const c = cls ? resolveClass(cls) : undefined;
  const sp = c && spec ? resolveSpec(spec, c.slug) : undefined;
  const kind = role ? roleKindOfSlug(role) : null;

  return (
    <WidgetFrame
      size={size}
      aria-label={t('nav.compositions')}
      className={styles.listFrame}
      // Beside the top runs: both take the whole row sooner than other halves
      data-wide-early={size === 'medium' ? '' : undefined}
    >
      <WidgetHeader className={styles.header}>
        <WidgetTitle className={styles.title}>{t('nav.compositions')}</WidgetTitle>
        <span className={styles.meta}>
          {[
            regionLabel(t, region),
            season && mplusSeasonName(season, expansionName),
            dungeon && (dungeonInfo?.name ?? dungeon),
            c && name('classes', c.id, c.name),
            sp && name('specs', sp.id, sp.name),
            kind && roleText(t, kind),
            t('comp.top', { count: DEFAULT_COMPOSITION_TOP.toLocaleString(locale.htmlLang) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </WidgetHeader>
      {isError ? (
        <p className={styles.message}>{t('widget.unavailable')}</p>
      ) : !data ? (
        <div className={styles.listSkeleton} aria-busy />
      ) : shown.length === 0 ? (
        <p className={styles.message}>
          {t(data.compositions.length === 0 ? 'comp.empty' : 'comp.noneFiltered')}
        </p>
      ) : (
        <CompositionList compositions={shown} stale={isPlaceholderData} />
      )}
      <WidgetFooter>
        <span className={styles.fullLink}>
          <Link
            {...(archive
              ? {
                  to: '/$game/$locale/pve/mythic-plus/archives/stats/compositions' as const,
                  params: site,
                  search: { season: archive, ...fullSearch },
                }
              : {
                  to: '/$game/$locale/pve/stats/mythic-plus/compositions' as const,
                  params: site,
                  search: fullSearch,
                })}
          >
            <RollText>{t('comp.viewFull')}</RollText>
            <span aria-hidden>→</span>
          </Link>
        </span>
      </WidgetFooter>
    </WidgetFrame>
  );
}
