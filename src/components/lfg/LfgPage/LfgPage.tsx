import { useMemo, type ReactNode } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useAccount } from '@/api/account';
import {
  LFG_DIFFICULTIES,
  LFG_REGIONS,
  LFG_ROLES,
  LISTING_BRACKETS,
  lfgListingsQuery,
  type LfgDifficulty,
  type LfgRole,
  type ListingBracket,
  type ListingType,
} from '@/api/lfg';
import { mplusSeasonsQuery, raidsQuery } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import { regionLabel, roleText } from '@/i18n/labels';
import { roleKindOfSlug } from '@/lib/wow/roles';
import {
  listingsFilter,
  MODE_TYPES,
  searchType,
  type LfgMode,
  type LfgSearch,
} from '@/lib/lfg/lfg';
import { liveSeason } from '@/lib/pve/mythic-plus/mplusBoard';
import { currentExpansionRaids } from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { classSpecTree, raidTree } from '@/components/widgets/IconFilter/filterTrees';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { DifficultyIcon } from '@/components/pve/raids/raidParts/raidParts';
import { lfgButtonClass } from '@/components/lfg/LfgButton/lfgButtonClass';
import { typeKey } from '@/lib/lfg/lfgText';
import { iconUrl } from '@/lib/assets/assets';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { ListingTable } from '@/components/lfg/ListingTable/ListingTable';
import styles from './LfgPage.module.css';
import { useNow } from '@/lib/ui/clock';

const ALL = '';

/**
 * Looking for group (the user, 2026-12-17): the open listings, newest first, as a leaderboard's
 * table, a row each: the poster, their rating in the bracket (PvP), what it's for, its language
 * and faction, who it wants, the seats (a frame each, the players' specs in them), the next
 * window (the day over the hours) and when it was posted; the row opens the listing's page. PvP lists its groups (2v2, 3v3, RBG);
 * PvE one type at a time (Mythic+, raids, guilds: tabs). Anyone can browse; posting needs the
 * Battle.net login.
 */
export function LfgPage({
  mode,
  search,
  onSearch,
}: {
  mode: LfgMode;
  search: LfgSearch;
  onSearch: (next: LfgSearch) => void;
}) {
  const now = useNow();
  const { t, name, names, expansionName } = useI18n();
  const site = useSite();
  const { enabled, loggedIn } = useAccount();
  const type = searchType(mode, search);
  const filter = listingsFilter(mode, search);
  const listings = useQuery({ ...lfgListingsQuery(filter), placeholderData: keepPreviousData });

  const seasons = useQuery({ ...mplusSeasonsQuery(), enabled: type === 'mplus' });
  const raids = useQuery({ ...raidsQuery(), enabled: type === 'raid' });

  // A filter change goes back to page 1
  const set = (next: Partial<LfgSearch>) => onSearch({ ...search, ...next, page: undefined });

  // The site's usual filters (the user, 2026-12-17): tabs for the region (and PvP's
  // bracket), icon rows for the rest; the roles beside the classes, as the leaderboards
  const whoTree = useMemo(
    () => [
      ...classSpecTree(name).map((c) => ({ ...c, group: 'class' })),
      ...LFG_ROLES.flatMap((role) => {
        const kind = roleKindOfSlug(role);
        return kind
          ? [
              {
                id: role,
                label: roleText(t, kind),
                icon: <RoleIcon role={kind.role} subRole={kind.subRole} size="md" />,
                group: 'role',
              },
            ]
          : [];
      }),
    ],
    [name, t],
  );
  const pickWho = ([first, second]: string[]) =>
    (LFG_ROLES as readonly string[]).includes(first ?? '')
      ? set({ role: first as LfgRole, class: undefined, spec: undefined })
      : set({ class: first, spec: second, role: undefined });

  const raidOptions = useMemo(
    () =>
      raidTree(currentExpansionRaids(raids.data?.raids ?? [], new Date(now)), names, expansionName),
    [raids.data, names, expansionName, now],
  );

  const typeFilters = (() => {
    switch (type) {
      case 'mplus': {
        const season = liveSeason(seasons.data?.seasons, 'world', new Date(now));
        const dungeons = (season?.dungeons ?? []).flatMap((d) => {
          if (!d.slug) return [];
          const full = name('dungeons', d.id, d.name ?? d.slug);
          return [
            {
              id: d.slug,
              label: full,
              short: d.shortName ?? undefined,
              caption: true,
              icon: d.iconUrl ? <GameIcon src={d.iconUrl} label="" size="md" /> : null,
            },
          ];
        });
        return (
          <IconFilter
            options={dungeons}
            value={search.dungeon ? [search.dungeon] : []}
            onChange={([d]) => set({ dungeon: d })}
            levels={[t('lfg.dungeon')]}
            label={t('lfg.dungeon')}
          />
        );
      }
      case 'raid': {
        const expansion = raidOptions[0]?.id;
        return (
          <>
            {expansion && (
              <IconFilter
                options={raidOptions}
                // The expansion always open: its raids the choice
                value={search.raid ? [expansion, search.raid] : [expansion]}
                onChange={([, raid]) => set({ raid })}
                levels={[t('filter.expansion'), t('filter.raid')]}
                label={t('filter.raids')}
              />
            )}
            <IconFilter
              options={LFG_DIFFICULTIES.map((d) => ({
                id: d,
                label: t(`difficulty.${d}`),
                caption: true,
                icon: <DifficultyIcon difficulty={d} />,
              }))}
              value={search.difficulty ? [search.difficulty] : []}
              onChange={([d]) => set({ difficulty: d as LfgDifficulty | undefined })}
              levels={[t('difficulty.label')]}
              label={t('difficulty.label')}
            />
          </>
        );
      }
      default:
        return null;
    }
  })();

  const pager = listings.data && listings.data.totalPages > 1 && (
    <Pagination
      page={listings.data.page}
      totalPages={listings.data.totalPages}
      total={listings.data.total}
      unit="listings"
      onChange={(next) => onSearch({ ...search, page: next > 1 ? next : undefined })}
    />
  );

  const tab = (
    label: string,
    pressed: boolean,
    onClick: () => void,
    key = ALL,
    icon: ReactNode = null,
  ) => (
    <button key={key} type="button" className={tabBar.tab} aria-pressed={pressed} onClick={onClick}>
      {icon}
      {label}
    </button>
  );

  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <div className={styles.titleRow}>
          <PageTitle className={styles.title}>
            <NavGlyph icon="nav/lfg" size="lg" />
            <span>{t('lfg.title')}</span>
          </PageTitle>
          {enabled &&
            (loggedIn ? (
              <Link
                className={lfgButtonClass()}
                to={mode === 'pvp' ? '/$game/$locale/pvp/lfg/new' : '/$game/$locale/pve/lfg/new'}
                params={site}
                search={{ type: mode === 'pve' ? type : undefined }}
              >
                {t('lfg.create')}
              </Link>
            ) : (
              <LoginButton label="lfg.loginToPost" compact />
            ))}
        </div>
        <Muted className={styles.intro}>
          {t(mode === 'pvp' ? 'lfg.introPvp' : 'lfg.introPve')}
        </Muted>
      </header>

      <div className={tabBar.bar} data-dense>
        {MODE_TYPES[mode].length > 1 ? (
          <nav className={tabBar.group} aria-label={t('lfg.types')}>
            {MODE_TYPES[mode].map((ty) => (
              <button
                key={ty}
                type="button"
                className={tabBar.tab}
                aria-pressed={ty === type}
                onClick={() =>
                  onSearch({
                    type: ty === MODE_TYPES[mode][0] ? undefined : ty,
                    region: search.region,
                    role: search.role,
                    class: search.class,
                    spec: search.spec,
                  })
                }
              >
                <TypeIcon type={ty} />
                {t(typeKey(ty))}
              </button>
            ))}
          </nav>
        ) : (
          <div className={tabBar.group} role="group" aria-label={t('lfg.bracket')}>
            {tab(t('lfg.allBrackets'), !search.bracket, () => set({ bracket: undefined }))}
            {LISTING_BRACKETS.map((b) =>
              tab(
                t(`bracket.${b}`),
                search.bracket === b,
                () => set({ bracket: b }),
                b,
                <BracketIcon bracket={b} />,
              ),
            )}
          </div>
        )}
        <div className={tabBar.group} role="group" aria-label={t('lfg.region')}>
          {tab(t('lfg.allRegions'), !search.region, () => set({ region: undefined }))}
          {LFG_REGIONS.map((r) =>
            tab(regionLabel(t, r), search.region === r, () => set({ region: r }), r),
          )}
        </div>
      </div>

      <WidgetGrid dense>
        <IconFilter
          options={whoTree}
          value={search.role ? [search.role] : [search.class, search.spec].filter((v) => v != null)}
          onChange={pickWho}
          levels={[t('filter.classOrRole'), t('filter.spec')]}
          label={t('lfg.filterLabel')}
        />
        {typeFilters}
      </WidgetGrid>

      {pager && <div className={styles.controls}>{pager}</div>}

      {listings.isError ? (
        <p className={styles.message} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : !listings.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : !listings.data.listings.length ? (
        <p className={styles.message}>{t('lfg.empty')}</p>
      ) : (
        <ListingTable listings={listings.data.listings} />
      )}
      {pager && <div className={styles.bottom}>{pager}</div>}
    </Page>
  );
}

/**
 * A type tab's picture (the user, 2026-12-17), the site's own: Mythic+ and raids the menu's
 * game-mode art, guilds the menu's guild glyph in the visitor's faction.
 */
function TypeIcon({ type }: { type: ListingType }) {
  const { faction } = usePreferences().preferences;
  if (type === 'guild') return <NavGlyph icon={`nav/guild-${faction}`} />;
  const art =
    type === 'pvp' ? undefined : iconUrl(type === 'mplus' ? 'game-modes/mplus' : 'game-modes/raid');
  return art ? <img loading="lazy" className={styles.tabArt} src={art} alt="" aria-hidden /> : null;
}

/** A bracket tab's picture: the bracket's art, as the PvP boards' tabs */
function BracketIcon({ bracket }: { bracket: ListingBracket }) {
  const art = iconUrl(`pvp/brackets/${bracket}`);
  return art ? <GameIcon src={art} label="" shape="round" /> : null;
}
