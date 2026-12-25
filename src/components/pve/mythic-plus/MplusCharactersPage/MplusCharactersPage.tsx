import { useQuery } from '@/api/useQuery';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { mplusSeasonsQuery, type PveBoard } from '@/api/pve';
import { isLadderRole, type LadderRole } from '@/api/pvp';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { PveTierList } from '@/components/tier-list/TierLists/TierLists';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
import {
  classRoleTree,
  classSpecRoleTree,
  classSpecTree,
} from '@/components/widgets/IconFilter/filterTrees';
import { regionLabel, roleText } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import {
  MPLUS_BOARDS,
  archiveSeason,
  liveSeason,
  mplusSeasonName,
  pastSeasons,
  type MplusBoardSearch,
} from '@/lib/pve/mythic-plus/mplusBoard';
import { ALL } from '@/lib/site/classParams';
import { useSite } from '@/lib/site/site';
import { resolveClass } from '@/lib/wow/classes';
import { roleKindOfSlug } from '@/lib/wow/roles';
import { resolveSpec } from '@/lib/wow/specs';
import { MplusArchiveNote } from '@/components/pve/mythic-plus/MplusArchiveNote/MplusArchiveNote';
import { MplusCompositionsWidget } from '@/components/pve/mythic-plus/MplusCompositionsWidget/MplusCompositionsWidget';
import { MplusLeaderboard } from '@/components/pve/mythic-plus/MplusLeaderboard/MplusLeaderboard';
import { MplusSeasonInfo } from '@/components/pve/mythic-plus/MplusSeasonInfo/MplusSeasonInfo';
import { PveRepresentationWidget } from '@/components/pve/mythic-plus/PveRepresentationWidget/PveRepresentationWidget';
import styles from './MplusCharactersPage.module.css';
import { useNow } from '@/lib/ui/clock';

/**
 * Which Mythic+ board page this is (the user, 2026-11-28: one page in three menus):
 * - `all`: All Characters, the filter in the URL's query (`?class&spec&role`);
 * - `specs`: Specs, a class and spec in the path (`specs/mage/fire`, `specs/mage/all`);
 * - `roles`: Classes & Roles, a class and role in the path (`roles/druid/melee`, `…/all`).
 */
export type MplusBoardSection =
  | { kind: 'all' }
  | { kind: 'specs'; cls: string; spec: string }
  | { kind: 'roles'; cls: string; role: string };

/**
 * The Mythic+ character board (the user, 2026-11-28): every character by Mythic+ score this
 * season, from `/pve/mplus-leaderboard`, on the large board (MplusLeaderboard). Above it:
 * the heading (naming the filter: "Mythic+ Leaderboard · Mage · Fire") with the season's
 * facts (MplusSeasonInfo), the region bar (World and the five Raider.io regions), the
 * compact tier list and the section's filter: class → spec and roles (All Characters),
 * class → spec (Specs), class → role (Classes & Roles). Below, the spec representation.
 *
 * Specs and Classes & Roles keep their filter in the path, so a pick there opens that page;
 * clearing it goes back to All Characters. The region and page are in the query everywhere.
 *
 * `archive` is the same page under Archives (the user, 2026-11-29): a finished season
 * (`?season=`, the latest when absent) picked from a dropdown in the season's facts, without
 * the tier list; the spec representation at the foot counts that season, and its links stay
 * under Archives.
 */
export function MplusCharactersPage({
  section = { kind: 'all' },
  archive = false,
  search,
  onSearch,
}: {
  section?: MplusBoardSection;
  archive?: boolean;
  search: MplusBoardSearch;
  onSearch: (next: MplusBoardSearch) => void;
}) {
  const now = useNow();
  const { t, name, expansionName } = useI18n();
  const site = useSite();
  const navigate = useNavigate();
  const tree = useMemo(
    () =>
      section.kind === 'all'
        ? classSpecRoleTree(name, t)
        : section.kind === 'specs'
          ? classSpecTree(name)
          : classRoleTree(name, t),
    [section.kind, name, t],
  );
  const region = search.region ?? 'world';
  const page = search.page ?? 1;
  // The board's filter: the query's on All Characters, the path's on the other two
  const cls = section.kind === 'all' ? search.class : section.cls;
  const spec =
    section.kind === 'all'
      ? search.spec
      : section.kind === 'specs' && section.spec !== ALL
        ? section.spec
        : undefined;
  const role =
    section.kind === 'all'
      ? search.role
      : section.kind === 'roles' && section.role !== ALL
        ? (section.role as LadderRole)
        : undefined;
  const c = cls ? resolveClass(cls) : undefined;
  const sp = c && spec ? resolveSpec(spec, c.slug) : undefined;
  const kind = role ? roleKindOfSlug(role) : null;
  const title = [
    t(archive ? 'archive.mplusTitle' : 'mplus.boardTitle'),
    c && name('classes', c.id, c.name),
    sp && name('specs', sp.id, sp.name),
    kind && roleText(t, kind),
  ]
    .filter(Boolean)
    .join(' · ');
  const regionSearch = region === 'world' ? undefined : region;

  // The live season: the region's own, on World the newest any region is on (Soulseeker's
  // `current`), or the archive's pick; its dungeons are the board's tile columns
  const seasons = useQuery(mplusSeasonsQuery());
  const past = archive ? pastSeasons(seasons.data?.seasons, new Date(now)) : [];
  const season = archive
    ? archiveSeason(past, search.season)
    : liveSeason(seasons.data?.seasons, region, new Date(now));
  const archived = archive ? season?.slug : undefined;
  // Carried by the archive pages' links; absent elsewhere
  const kept = archive ? search.season : undefined;
  const art = iconUrl('game-modes/mplus');

  const charactersTo = archive
    ? ('/$game/$locale/pve/mythic-plus/archives/characters' as const)
    : ('/$game/$locale/pve/mythic-plus/characters' as const);

  // A region tab: this page in that region, from page 1; the section's own route
  const linkFor = (r: PveBoard) => {
    const next = { season: kept, region: r === 'world' ? undefined : r, page: undefined };
    // A key left out must be absent from the URL too, or its tab is marked current
    const activeOptions = { explicitUndefined: true };
    if (section.kind === 'specs')
      return {
        to: archive
          ? ('/$game/$locale/pve/mythic-plus/archives/specs/$class/$spec' as const)
          : ('/$game/$locale/pve/mythic-plus/specs/$class/$spec' as const),
        params: { ...site, class: section.cls, spec: section.spec },
        search: next,
        activeOptions,
      };
    if (section.kind === 'roles')
      return {
        to: archive
          ? ('/$game/$locale/pve/mythic-plus/archives/roles/$class/$role' as const)
          : ('/$game/$locale/pve/mythic-plus/roles/$class/$role' as const),
        params: { ...site, class: section.cls, role: section.role },
        search: next,
        activeOptions,
      };
    return {
      to: charactersTo,
      params: site,
      search: { ...search, ...next },
      activeOptions,
    };
  };

  // A filter pick: All Characters keeps it in the query; the other two open its page, and
  // a cleared filter goes back to All Characters
  const pick = ([first, second]: string[]) => {
    if (section.kind === 'all') {
      onSearch({
        season: kept,
        region: search.region,
        ...(first && !isLadderRole(first)
          ? { class: first, spec: second }
          : { role: isLadderRole(first) ? first : undefined }),
      });
      return;
    }
    if (!first) {
      void navigate({
        to: charactersTo,
        params: site,
        search: { season: kept, region: regionSearch },
      });
      return;
    }
    if (section.kind === 'specs')
      void navigate({
        to: archive
          ? '/$game/$locale/pve/mythic-plus/archives/specs/$class/$spec'
          : '/$game/$locale/pve/mythic-plus/specs/$class/$spec',
        params: { ...site, class: first, spec: second ?? ALL },
        search: { season: kept, region: regionSearch },
      });
    else
      void navigate({
        to: archive
          ? '/$game/$locale/pve/mythic-plus/archives/roles/$class/$role'
          : '/$game/$locale/pve/mythic-plus/roles/$class/$role',
        params: { ...site, class: first, role: second ?? ALL },
        search: { season: kept, region: regionSearch },
      });
  };
  const filterValue =
    section.kind === 'all'
      ? cls
        ? spec
          ? [cls, spec]
          : [cls]
        : role
          ? [role]
          : []
      : section.kind === 'specs'
        ? spec
          ? [section.cls, spec]
          : [section.cls]
        : role
          ? [section.cls, role]
          : [section.cls];

  // The archive waits for the catalogue: without a season it would show the live one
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
                  // The same filter and region in another season, page 1
                  onChange={(next) => onSearch({ ...search, season: next, page: undefined })}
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
              {...linkFor(r)}
              aria-current={r === region ? 'page' : undefined}
            >
              {regionLabel(t, r)}
            </Link>
          ))}
        </nav>
      </div>

      <WidgetGrid dense>
        {/* Below the bar, above the filter, as on the PvP boards: the region's tier list */}
        {!archive && <PveTierList region={region} compact />}
        <IconFilter
          options={tree}
          value={filterValue}
          levels={
            section.kind === 'all'
              ? [t('filter.classOrRole'), t('filter.spec')]
              : section.kind === 'specs'
                ? [t('filter.class'), t('filter.spec')]
                : [t('filter.class'), t('filter.role')]
          }
          label={t('filter.leaderboard')}
          onChange={pick}
        />
        <MplusLeaderboard
          // Another season is another board: no stale rows under its dungeons
          key={archived ?? 'live'}
          archive={archived}
          region={region}
          dungeons={season?.dungeons ?? []}
          season={season}
          cls={cls}
          spec={spec}
          role={role}
          page={page}
          // Page 1 is left out of the URL
          onPageChange={(next) => onSearch({ ...search, page: next > 1 ? next : undefined })}
        />
        {/* At the foot, as the PvP bracket pages' cutoffs: who plays what in the season, in the
            board's region and filter: the most played parties, then the specs (the user) */}
        <MplusCompositionsWidget
          region={region}
          cls={cls}
          spec={spec}
          role={role}
          archive={archived}
        />
        <PveRepresentationWidget
          region={region}
          role={role ?? 'all'}
          cls={cls}
          archive={archived}
          size="large"
        />
      </WidgetGrid>
    </Page>
  );
}
