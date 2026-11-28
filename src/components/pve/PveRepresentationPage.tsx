import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ApiError } from '@/api/errors';
import { mplusSeasonsQuery, pveSpecRepresentationQuery, type PveBoard } from '@/api/pve';
import { GameIcon } from '@/components/GameIcon';
import { Page, PageTitle } from '@/components/Page';
import { RepresentationColumns } from '@/components/pvp/RepresentationColumns';
import { SpecBarChart } from '@/components/pvp/SpecBarChart';
import { RoleTabs } from '@/components/pvp/StatsControls';
import { tabBar } from '@/components/tabBar';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets';
import { MPLUS_BOARDS, liveSeason, mplusSeasonName } from '@/lib/mplusBoard';
import { asRepresentedSpecs, type PveRepresentationSearch } from '@/lib/pveRepresentation';
import { representationColumns, shownSpecs } from '@/lib/representation';
import { useSite } from '@/lib/site';
import type { Spec } from '@/lib/wow/specs';
import type { TierRole } from '@/lib/wow/tierRoles';
import styles from './PveRepresentationPage.module.css';

/**
 * Mythic+ → Stats → Spec Representation (the user, 2026-11-28): the PvP page for Mythic+,
 * from `GET /pve/spec-representation`. Which specs the season's best runs were played
 * with, by roster slot (a player in forty runs counts forty times).
 *
 * - The heading, the region bar (World and Raider.io's five), then the role icons and the
 *   dungeons (all, or one: each its icon and short name) where the PvP page has its rating
 *   and day: Mythic+ snapshots are per season, not per day.
 * - The PvP page's chart (SpecBarChart) and columns (RepresentationColumns); a spec links
 *   to the Mythic+ board filtered to it. No hero talents: the endpoint has none.
 *
 * Everything is in the URL (`?region=eu&dungeon=altar-of-fangs&role=healer`).
 */
export function PveRepresentationPage({ search }: { search: PveRepresentationSearch }) {
  const { t, locale } = useI18n();
  const site = useSite();
  const region = search.region ?? 'world';
  const role: TierRole = search.role ?? 'all';
  const season = liveSeason(useQuery(mplusSeasonsQuery()).data?.seasons, region);
  // A dungeon the season doesn't run (an old link) shows them all
  const dungeon = season?.dungeons.find((d) => d.slug === search.dungeon) ?? null;

  const snapshot = useQuery({
    ...pveSpecRepresentationQuery(region, dungeon?.slug ?? 'all'),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const data = snapshot.data;
  const missing = snapshot.error instanceof ApiError && snapshot.error.status === 404;
  const shown = data ? shownSpecs(asRepresentedSpecs(data.specs), role) : [];
  const columns = representationColumns(shown, role);
  const num = (n: number) => n.toLocaleString(locale.htmlLang);
  const art = iconUrl('game-modes/mplus');

  const to = (next: Partial<{ region: PveBoard; dungeon: string | null; role: TierRole }>) => {
    const s = { region, dungeon: dungeon?.slug ?? null, role, ...next };
    return {
      to: '/$game/$locale/pve/stats/mythic-plus/representation' as const,
      params: site,
      search: {
        region: s.region === 'world' ? undefined : s.region,
        dungeon: s.dungeon ?? undefined,
        role: s.role === 'all' ? undefined : s.role,
      } satisfies PveRepresentationSearch,
      // A key left out must be absent from the URL too, or its tab is marked current
      activeOptions: { explicitUndefined: true },
    };
  };
  const linkFor = (sp: Spec) => ({
    to: '/$game/$locale/pve/mythic-plus/characters' as const,
    params: site,
    search: {
      class: sp.classSlug,
      spec: sp.slug,
      region: region === 'world' ? undefined : region,
    },
  });

  return (
    <Page className={styles.page}>
      <PageTitle className={styles.title}>
        {art && <GameIcon src={art} label="" shape="round" />}
        <span>{t('rep.pageTitle', { bracket: t('nav.mythicPlus') })}</span>
      </PageTitle>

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
        <RoleTabs role={role} linkFor={(r) => to({ role: r })} />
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

      <WidgetFrame size="large" aria-label={t('nav.representation')}>
        <WidgetHeader className={styles.chartHeader}>
          <WidgetTitle className={styles.chartTitle}>{t('nav.representation')}</WidgetTitle>
          <span className={styles.chartMeta}>
            {[
              regionLabel(t, region),
              season && mplusSeasonName(season),
              dungeon ? dungeon.name : t('rep.allDungeons'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </WidgetHeader>
        {snapshot.isError ? (
          <p className={styles.message} role={missing ? undefined : 'alert'}>
            {missing ? t('rep.pveMissing') : t('widget.unavailable')}
          </p>
        ) : !data ? (
          <div className={styles.skeleton} aria-busy />
        ) : shown.length === 0 ? (
          <p className={styles.message}>{t('rep.noSpecs')}</p>
        ) : (
          <div className={styles.chartBody}>
            <SpecBarChart
              specs={shown}
              classified={data.classified}
              linkFor={linkFor}
              unit="picks"
            />
          </div>
        )}
      </WidgetFrame>

      {data && shown.length > 0 && (
        <>
          <p className={styles.summary}>
            {t('rep.pveSummary', { runs: num(data.runs), slots: num(data.slots) })}
          </p>
          <RepresentationColumns columns={columns} linkFor={linkFor} countKey="rep.picksCount" />
        </>
      )}
    </Page>
  );
}
