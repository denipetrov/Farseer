import type { MouseEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useAccount } from '@/api/account';
import {
  LFG_DIFFICULTIES,
  LFG_REGIONS,
  LFG_ROLES,
  LISTING_BRACKETS,
  lfgListingsQuery,
  type ListingView,
} from '@/api/lfg';
import { gameNamesQuery } from '@/api/gameNames';
import { mplusSeasonsQuery, raidName, raidsQuery } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import { regionLabel } from '@/i18n/labels';
import {
  listingsFilter,
  MODE_TYPES,
  searchType,
  type LfgMode,
  type LfgSearch,
} from '@/lib/lfg/lfg';
import { liveSeason } from '@/lib/pve/mythic-plus/mplusBoard';
import { currentExpansionRaids } from '@/lib/pve/raids/raids';
import { relativeTime } from '@/lib/ui/relativeTime';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { CharacterLine } from '@/components/character/CharacterLine/CharacterLine';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { classSpecTree } from '@/components/widgets/IconFilter/filterTrees';
import { lfgButtonClass } from '@/components/lfg/LfgButton/lfgButtonClass';
import {
  LeaderRating,
  ListingFaction,
  ListingLanguage,
  ListingWhat,
  ListingWhen,
  SeatSlots,
  WantedList,
} from '@/components/lfg/lfgParts/lfgParts';
import { typeKey } from '@/lib/lfg/lfgText';
import { deviceDateTime } from '@/lib/lfg/deviceFormat';
import styles from './LfgPage.module.css';

const ALL = '';

/**
 * Looking for group (the user, 2026-12-17): the open listings, newest first, as a leaderboard's
 * table, a row each: the poster (with their rating in the bracket), what it's for, its language
 * and faction, who it wants, the seats (a frame each, the players' specs in them), the next
 * window and when it was posted; the row opens the listing's page. PvP lists its groups (2v2, 3v3, RBG);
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
  const { t, locale, name } = useI18n();
  const site = useSite();
  const { enabled, loggedIn } = useAccount();
  const type = searchType(mode, search);
  const filter = listingsFilter(mode, search);
  const listings = useQuery({ ...lfgListingsQuery(filter), placeholderData: keepPreviousData });

  const seasons = useQuery({ ...mplusSeasonsQuery(), enabled: type === 'mplus' });
  const raids = useQuery({ ...raidsQuery(), enabled: type === 'raid' });
  const names = useQuery(gameNamesQuery(locale.code)).data;

  // A filter change goes back to page 1
  const set = (next: Partial<LfgSearch>) => onSearch({ ...search, ...next, page: undefined });

  const select = <T extends string>(
    label: string,
    allLabel: string,
    value: T | undefined,
    options: { value: T; label: string }[],
    key: keyof LfgSearch,
  ) => (
    <span className={styles.filter}>
      <SeasonSelect<string>
        label={label}
        options={[{ value: ALL, label: allLabel }, ...options]}
        value={value ?? ALL}
        onChange={(v) => set({ [key]: v === ALL ? undefined : v })}
      />
    </span>
  );

  const typeFilters = (() => {
    switch (type) {
      case 'pvp':
        return select(
          t('lfg.bracket'),
          t('lfg.allBrackets'),
          search.bracket,
          LISTING_BRACKETS.map((b) => ({ value: b, label: t(`bracket.${b}`) })),
          'bracket',
        );
      case 'mplus': {
        const season = liveSeason(seasons.data?.seasons, 'world');
        const dungeons = (season?.dungeons ?? []).flatMap((d) =>
          d.slug ? [{ value: d.slug, label: name('dungeons', d.id, d.name ?? d.slug) }] : [],
        );
        return select(t('lfg.dungeon'), t('lfg.anyDungeon'), search.dungeon, dungeons, 'dungeon');
      }
      case 'raid':
        return (
          <>
            {select(
              t('filter.raid'),
              t('lfg.anyRaid'),
              search.raid,
              currentExpansionRaids(raids.data?.raids ?? []).map((r) => ({
                value: r.slug,
                label: raidName(names, r),
              })),
              'raid',
            )}
            {select(
              t('difficulty.label'),
              t('lfg.anyDifficulty'),
              search.difficulty,
              LFG_DIFFICULTIES.map((d) => ({ value: d, label: t(`difficulty.${d}`) })),
              'difficulty',
            )}
          </>
        );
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

      {MODE_TYPES[mode].length > 1 && (
        <nav className={tabBar.bar} aria-label={t('lfg.types')}>
          <div className={tabBar.group}>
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
                {t(typeKey(ty))}
              </button>
            ))}
          </div>
        </nav>
      )}

      <div className={styles.controls}>
        <div className={styles.filters}>
          {select(
            t('lfg.region'),
            t('lfg.allRegions'),
            search.region,
            LFG_REGIONS.map((r) => ({ value: r, label: regionLabel(t, r) })),
            'region',
          )}
          {select(
            t('filter.role'),
            t('lfg.anyRole'),
            search.role,
            LFG_ROLES.map((r) => ({ value: r, label: t(`role.${r}`) })),
            'role',
          )}
          {typeFilters}
        </div>
        {pager}
      </div>

      <IconFilter
        options={classSpecTree(name)}
        value={[search.class, search.spec].filter((v) => v != null)}
        onChange={([cls, spec]) => set({ class: cls, spec })}
        levels={[t('filter.class'), t('filter.spec')]}
        label={t('lfg.filterLabel')}
      />

      {listings.isError ? (
        <p className={styles.message} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : !listings.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : !listings.data.listings.length ? (
        <p className={styles.message}>{t('lfg.empty')}</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.headRow}>
                <th className={styles.left}>{t('lfg.col.leader')}</th>
                <th className={styles.left}>{t(typeKey(type))}</th>
                <th className={styles.left}>{t('lfg.col.language')}</th>
                <th>{t('lfg.col.faction')}</th>
                <th>{t('lfg.col.wanted')}</th>
                <th className={styles.colSeats}>{t('lfg.col.seats')}</th>
                <th className={styles.left}>{t('lfg.col.when')}</th>
                <th className={styles.colPosted}>{t('lfg.col.posted')}</th>
              </tr>
            </thead>
            <tbody>
              {listings.data.listings.map((l) => (
                <Row key={l.id} listing={l} mode={mode} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pager && <div className={styles.bottom}>{pager}</div>}
    </Page>
  );
}

function Row({ listing: l, mode }: { listing: ListingView; mode: LfgMode }) {
  const { locale } = useI18n();
  const site = useSite();
  const navigate = useNavigate();
  const owner = l.owner.character;
  const to = mode === 'pvp' ? '/$game/$locale/pvp/lfg/$id' : '/$game/$locale/pve/lfg/$id';
  const params = { ...site, id: l.id };
  // The whole row opens the listing (the user, 2026-12-17), but for its own links (the
  // leader's name: the overlay) and a click that ends a text selection. The listing's own
  // link in the row stays: keyboards, new tabs, screen readers.
  const openListing = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as Element).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    void navigate({ to, params });
  };
  return (
    <tr className={styles.row} data-full={l.full || undefined} onClick={openListing}>
      <td className={styles.left}>
        <CharacterLine
          name={owner.characterName}
          realm={owner.realmName}
          region={owner.region}
          faction={owner.faction}
          race={owner.race}
          cls={owner.class}
          spec={owner.spec}
          showHeroTalent={false}
          showFaction={false}
          link={{ mode, realm: owner.realmSlug }}
          afterName={<LeaderRating listing={l} />}
        />
      </td>
      <td className={styles.left}>
        {/* The row's way in: the listing's own page */}
        <Link className={styles.open} to={to} params={params}>
          <ListingWhat listing={l} />
        </Link>
      </td>
      <td className={styles.left}>
        <ListingLanguage listing={l} />
      </td>
      <td>
        <ListingFaction listing={l} />
      </td>
      <td>
        <WantedList listing={l} />
      </td>
      <td>
        <SeatSlots listing={l} />
      </td>
      <td className={styles.left}>
        <ListingWhen listing={l} />
      </td>
      <td className={styles.posted}>
        <time dateTime={l.createdAt} title={deviceDateTime(l.createdAt, locale.htmlLang)}>
          {relativeTime(l.createdAt, locale.htmlLang)}
        </time>
      </td>
    </tr>
  );
}
