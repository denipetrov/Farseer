import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Fragment, useRef, useState } from 'react';
import {
  bossName,
  raidBoardQuery,
  raidBossesQuery,
  raidIconUrl,
  raidName,
  type Raid,
  type RaidBoardResponse,
} from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { Page, PageTitle } from '@/components/pages/Page/Page';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { bossStates, type BossState, type RaidRankingsSearch } from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { RaidHallWidget } from '@/components/pve/raids/RaidHallWidget/RaidHallWidget';
import { RaidPicker } from '@/components/pve/raids/RaidPicker/RaidPicker';
import { GuildRaidProgress } from '@/components/pve/guild/GuildRaids/GuildRaids';
import {
  GuildCompareToggle,
  Place,
  RaidGuild,
  RaidTabs,
  RowToggle,
  RowToggleCell,
  RowToggleHead,
} from '@/components/pve/raids/raidParts/raidParts';
import {
  ComparePicksContext,
  useComparePicks,
} from '@/components/widgets/CompareToggle/comparePicks';
import { CompareHeading } from '@/components/widgets/CompareToggle/CompareToggle';
import styles from './RaidRankingsPage.module.css';
import { useDates } from '@/lib/ui/useDates';

/** Guilds a page (Soulseeker answers the board's first 100) */
const PAGE_SIZE = 50;

/**
 * Raids → a raid → Boss Rankings (the user's example, 2026-11-30): the raid's guilds by
 * progress, for a region and a difficulty (in the URL, with the page).
 * - The expansion → raid filter, the region and difficulty tabs.
 * - On top, the RWF Tracker of this raid (RaidHallWidget) in the same region and difficulty.
 * - The board (`/pve/raid`): place, guild (faction colour), bosses killed ("8/8 M"), and a
 *   tile a boss: its icon when killed (the date on hover), the best health left when only
 *   pulled, a dash when not reached. 50 a page. A row opens to the guild's progress in the
 *   raid (its page's card, GuildRaidProgress; the user, 2026-12-04).
 * Without a difficulty in the URL, the hardest with kills (Soulseeker's pick, shared with
 * the widget's request).
 */
export function RaidRankingsPage({
  raid,
  search,
  onPage,
}: {
  raid: Raid;
  search: RaidRankingsSearch;
  onPage: (page: number | undefined) => void;
}) {
  const { t, names } = useI18n();
  // Compare: mark two guilds, the second opens the guild comparison
  const marks = useComparePicks('pve', 'guild');
  const site = useSite();
  const frame = useRef<HTMLElement>(null);
  const region = search.region ?? 'world';
  // The widget's own request: its answer names the difficulty when the URL has none
  const bosses = useQuery({
    ...raidBossesQuery({ raidSlug: raid.slug, region, difficulty: search.difficulty, top: 3 }),
    placeholderData: keepPreviousData,
  });
  const difficulty = search.difficulty ?? bosses.data?.difficulty ?? undefined;
  const board = useQuery({
    ...raidBoardQuery({ raidSlug: raid.slug, region, difficulty: difficulty ?? 'mythic' }),
    enabled: !!search.difficulty || !!bosses.data,
    placeholderData: keepPreviousData,
  });
  const guilds = board.data?.guilds ?? [];
  const pages = Math.max(1, Math.ceil(guilds.length / PAGE_SIZE));
  const page = Math.min(search.page ?? 1, pages);
  const shown = guilds.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const icon = raidIconUrl(raid);
  const total = raid.encounters.length;
  const short = difficulty ? t(`difficulty.short.${difficulty}`) : '';

  const linkFor = (next: RaidRankingsSearch) => ({
    to: '/$game/$locale/pve/raids/$raid/bosses' as const,
    params: { ...site, raid: raid.slug },
    // Another region or difficulty is another board: from its first page
    search: { region: search.region, difficulty: search.difficulty, ...next, page: undefined },
    activeOptions: { explicitUndefined: true },
  });

  const paging = (where: 'top' | 'bottom') =>
    guilds.length > PAGE_SIZE ? (
      <Pagination
        page={page}
        totalPages={pages}
        total={guilds.length}
        unit="guilds"
        onChange={(next) => {
          onPage(next > 1 ? next : undefined);
          if (where === 'bottom') frame.current?.scrollIntoView({ block: 'start' });
        }}
      />
    ) : null;

  return (
    <Page className={styles.page}>
      <PageTitle className={styles.title}>
        {icon && <GameIcon src={icon} label="" />}
        <span>{`${t('raid.rankings')} · ${raidName(names, raid)}`}</span>
      </PageTitle>

      <RaidPicker raid={raid} search={search} page="rankings" />
      <RaidTabs region={region} difficulty={difficulty} linkFor={linkFor} />

      <RaidHallWidget raid={raid} region={region} difficulty={search.difficulty} />

      <WidgetFrame ref={frame} size="large" aria-label={t('raid.rankings')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('raid.guilds')}</WidgetTitle>
          <span className={styles.meta}>
            {[regionLabel(t, region), difficulty && t(`difficulty.${difficulty}`)]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </WidgetHeader>
        {paging('top')}
        {board.isError ? (
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        ) : !board.data ? (
          <div className={styles.skeleton} aria-busy />
        ) : guilds.length === 0 ? (
          <p className={styles.message}>{t('raid.empty')}</p>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table} data-stale={board.isPlaceholderData || undefined}>
              <thead>
                <tr>
                  <RowToggleHead label={t('raid.guildProgress')} />
                  <th scope="col" className={styles.colRank}>
                    {t('widget.rank')}
                  </th>
                  <th scope="col">{t('nav.guild')}</th>
                  <th scope="col" className={styles.colProgress}>
                    {t('raid.progress')}
                  </th>
                  <th scope="col" className={styles.colBosses}>
                    {/* Each boss's icon over its column of tiles */}
                    <span className={styles.tiles}>
                      {raid.encounters.map((boss) => {
                        const art = boss.iconUrl;
                        const label = bossName(names, raid, boss);
                        return (
                          <span key={boss.slug} className={styles.headTile} title={label}>
                            {art && <img src={art} alt="" loading="lazy" draggable={false} />}
                            <span className="sr-only">{label}</span>
                          </span>
                        );
                      })}
                    </span>
                  </th>
                  <th scope="col" className={styles.colCompare}>
                    <CompareHeading />
                  </th>
                </tr>
              </thead>
              <ComparePicksContext.Provider value={marks}>
                <tbody>
                  {shown.map((g) => (
                    <RankingRow
                      key={`${g.rank}-${g.guild.id}`}
                      entry={g}
                      raid={raid}
                      total={total}
                      short={short}
                    />
                  ))}
                </tbody>
              </ComparePicksContext.Provider>
            </table>
          </div>
        )}
        <div className={styles.pagingBottom}>{paging('bottom')}</div>
      </WidgetFrame>
      <p className={styles.note}>{t('raid.top', { count: 100 })}</p>
    </Page>
  );
}

/**
 * A guild's row on the board; it opens under it to the guild's progress in the raid (its
 * page's card, asked for once opened). A guild without an address does not open.
 */
function RankingRow({
  entry: g,
  raid,
  total,
  short,
}: {
  entry: RaidBoardResponse['guilds'][number];
  raid: Raid;
  total: number;
  short: string;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const states = bossStates(raid.encounters, g.encountersDefeated, g.encountersPulled);
  const killed = states.filter((s) => s.state === 'killed').length;
  const { name, realmSlug, region } = g.guild;
  const guild = name && realmSlug && region ? { region, realm: realmSlug, name } : null;
  return (
    <Fragment>
      <tr data-open={open || undefined}>
        <RowToggleCell>
          {guild && (
            <RowToggle
              open={open}
              label={t(open ? 'raid.hideProgress' : 'raid.showProgress', { guild: guild.name })}
              onToggle={() => setOpen(!open)}
            />
          )}
        </RowToggleCell>
        <td className={styles.colRank}>
          {g.rank <= 3 && killed > 0 ? (
            <Place place={g.rank} size="sm" />
          ) : (
            g.rank.toLocaleString(locale.htmlLang)
          )}
        </td>
        <td>
          <RaidGuild guild={g.guild} colored />
        </td>
        <td className={styles.colProgress}>
          <span className={styles.progress} data-full={killed === total || undefined}>
            {`${killed}/${total} ${short}`}
          </span>
        </td>
        <td className={styles.colBosses}>
          <span className={styles.tiles}>
            {states.map((s, i) => (
              <BossTile key={raid.encounters[i]!.slug} state={s} raid={raid} index={i} />
            ))}
          </span>
        </td>
        <td className={styles.colCompare}>
          <GuildCompareToggle guild={g.guild} />
        </td>
      </tr>
      {open && guild && (
        <tr className={styles.details}>
          <td colSpan={6}>
            <div className={styles.progressCard}>
              <GuildRaidProgress guild={guild} raid={raid} />
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

/**
 * A boss on a guild's row: its icon when killed (when, on hover), the best health left when
 * only pulled, a dash when not reached; its name and state for screen readers
 */
function BossTile({ state, raid, index }: { state: BossState; raid: Raid; index: number }) {
  const dates = useDates();
  const { t, names, locale } = useI18n();
  const boss = raid.encounters[index]!;
  const name = bossName(names, raid, boss);
  if (state.state === 'killed') {
    const label = t('raid.bossKilled', {
      boss: name,
      date: dates.format(state.at, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    });
    const art = boss.iconUrl;
    return (
      <span className={styles.tile} data-state="killed" title={label} aria-label={label} role="img">
        {art ? <img src={art} alt="" loading="lazy" draggable={false} /> : '✓'}
      </span>
    );
  }
  if (state.state === 'pulled') {
    const best =
      state.bestPercent != null
        ? (state.bestPercent / 100).toLocaleString(locale.htmlLang, {
            style: 'percent',
            maximumFractionDigits: 1,
          })
        : '–';
    const label = t('raid.bossPulled', {
      boss: name,
      pulls: state.pulls?.toLocaleString(locale.htmlLang) ?? '?',
      best,
    });
    return (
      <span className={styles.tile} data-state="pulled" title={label} aria-label={label} role="img">
        {best}
      </span>
    );
  }
  const label = t('raid.bossNone', { boss: name });
  return (
    <span className={styles.tile} data-state="none" title={label} aria-label={label} role="img">
      –
    </span>
  );
}
