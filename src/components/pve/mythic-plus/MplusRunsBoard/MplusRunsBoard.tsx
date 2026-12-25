import { useQuery } from '@/api/useQuery';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  gameIconUrl,
  mplusRunsQuery,
  mplusSeasonsQuery,
  type MplusDungeon,
  type MplusRosterMember,
  type MplusRun,
  type PveBoard,
} from '@/api/pve';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { WidgetFrame } from '@/components/widgets/Widget/Widget';
import { MplusRunWidget } from '@/components/pve/mythic-plus/MplusRunWidget/MplusRunWidget';
import { useI18n } from '@/i18n/useI18n';
import { rosterByRole, runClock } from '@/lib/pve/mythic-plus/mplusRuns';
import { lastReachablePage } from '@/lib/ui/pagination';
import { classColorKey } from '@/lib/wow/classes';
import { PveCharacterLink } from '@/components/character/characterLinks';
import styles from './MplusRunsBoard.module.css';

/** Rows a page: the full board's 50, the home widget's 5 (the user's example) */
const ROWS = { large: 50, compact: 5 } as const;

/**
 * The Mythic+ runs board (the user's design, 2026-11-28): the season's best timed runs by
 * score, from `/pve/mplus-runs`.
 *
 * - `large` (the Runs page): rank, dungeon (icon and short name), level with a ★ a chest,
 *   clear time, affixes (icons, named on hover), the tank, the healer, the three damage
 *   dealers (names in their class colours, linking to their Mythic+ pages), score; paged
 *   50 a page, controls above and below. A row opens (its arrow) to the run's details
 *   under it: the run widget (MplusRunWidget; the user, 2026-11-30), several at once.
 * - `compact` (the PvE home): the top 5, rank, dungeon icon, level and the five names; its
 *   owner gives the header and footer.
 */
export function MplusRunsBoard({
  region,
  archive,
  dungeon,
  dungeons,
  page = 1,
  onPageChange,
  size = 'large',
  label,
  header,
  footer,
}: {
  region: PveBoard;
  /** A finished season's slug (the archive page); absent: the live season */
  archive?: string;
  /** A dungeon slug of the season; absent: every dungeon */
  dungeon?: string;
  /** The season's dungeons: their art for the dungeon column */
  dungeons: readonly MplusDungeon[];
  page?: number;
  onPageChange?: (page: number) => void;
  size?: 'large' | 'compact';
  label?: string;
  header?: ReactNode;
  footer?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const frame = useRef<HTMLElement>(null);
  const large = size === 'large';
  const pageSize = ROWS[size];
  const board = useQuery({
    ...mplusRunsQuery({
      region,
      season: archive,
      dungeon,
      page: Math.min(page, lastReachablePage(Infinity, pageSize)),
      pageSize,
      // The widget shows no paging: it skips the board's slow count (the user, 2026-12-25)
      withTotal: large,
    }),
    placeholderData: (previous) => previous,
  });
  const affixes = new Map(
    (useQuery(mplusSeasonsQuery()).data?.affixes ?? []).map((a) => [a.id, a]),
  );
  const art = new Map(dungeons.map((d) => [d.id, d.iconUrl]));
  const runs = board.data?.runs;
  const total = board.data?.total ?? null;
  const lastPage = board.data?.totalPages != null ? Math.max(1, board.data.totalPages) : null;
  const offset = (page - 1) * pageSize;
  // The runs opened to their details (the full board only)
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const toggle = (id: number) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  useEffect(() => {
    if (onPageChange && lastPage != null && page > lastPage) onPageChange(lastPage);
  }, [onPageChange, lastPage, page]);

  const paging = (where: 'top' | 'bottom') =>
    onPageChange && lastPage && total != null ? (
      <Pagination
        page={page}
        totalPages={lastPage}
        total={total}
        unit="runs"
        onChange={(next) => {
          onPageChange(next);
          if (where === 'bottom') frame.current?.scrollIntoView({ block: 'start' });
        }}
      />
    ) : null;

  return (
    <WidgetFrame
      ref={frame}
      // The home's compact list shares its row with the compositions
      size={large ? 'large' : 'medium'}
      aria-label={label ?? t('nav.mplusRuns')}
      data-compact={large ? undefined : ''}
      data-wide-early={large ? undefined : ''}
    >
      {header}
      {paging('top')}
      {board.isError ? (
        <p className={styles.message} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : runs && runs.length === 0 ? (
        <p className={styles.message}>{t('runs.empty')}</p>
      ) : (
        <div className={styles.scroll}>
          <table
            className={styles.table}
            data-size={size}
            aria-busy={!runs || board.isFetching}
            data-stale={board.isPlaceholderData || undefined}
          >
            {/* Column titles: shown on the full board, for screen readers on the widget */}
            <thead className={large ? styles.head : 'sr-only'}>
              <tr>
                {large && (
                  <th scope="col" className={styles.colToggle}>
                    <span className="sr-only">{t('run.details')}</span>
                  </th>
                )}
                <th scope="col">{t('widget.rank')}</th>
                <th scope="col" className={styles.thDungeon}>
                  {t('runs.dungeon')}
                </th>
                <th scope="col">{t('runs.level')}</th>
                {large && (
                  <th scope="col" className={styles.colTime}>
                    {t('runs.time')}
                  </th>
                )}
                {large && (
                  <th scope="col" className={styles.colAffixes}>
                    {t('runs.affixes')}
                  </th>
                )}
                {large ? (
                  <>
                    <th scope="col" className={styles.thRole}>
                      {t('role.tank')} <RoleIcon role="tank" size="sm" />
                    </th>
                    <th scope="col" className={styles.thRole}>
                      {t('role.healer')} <RoleIcon role="healer" size="sm" />
                    </th>
                    {/* The three damage dealers, a column each (the user, 2026-11-28) */}
                    <th scope="col" colSpan={3} className={styles.thRole}>
                      {t('tier.role.dps')} <RoleIcon role="dps" size="sm" />
                    </th>
                  </>
                ) : (
                  <th scope="col">{t('runs.group')}</th>
                )}
                {large && <th scope="col">{t('mplus.score')}</th>}
              </tr>
            </thead>
            <tbody>
              {runs
                ? runs.map((run, i) => (
                    <Fragment key={run.keystoneRunId}>
                      <tr
                        className={styles.row}
                        data-open={open.has(run.keystoneRunId) || undefined}
                      >
                        {large && (
                          <td className={styles.colToggle}>
                            <button
                              type="button"
                              className={styles.toggle}
                              aria-expanded={open.has(run.keystoneRunId)}
                              aria-label={t(
                                open.has(run.keystoneRunId) ? 'run.hideRun' : 'run.showRun',
                                {
                                  place: offset + i + 1,
                                },
                              )}
                              onClick={() => toggle(run.keystoneRunId)}
                            />
                          </td>
                        )}
                        <td className={styles.place}>
                          {(offset + i + 1).toLocaleString(locale.htmlLang)}
                        </td>
                        <td className={styles.dungeonCell}>
                          <span className={styles.dungeon} title={run.dungeon.name}>
                            {art.get(run.dungeon.id) && (
                              <img src={art.get(run.dungeon.id)!} alt="" loading="lazy" />
                            )}
                            {large && <span>{run.dungeon.shortName ?? run.dungeon.name}</span>}
                            <span className="sr-only">{run.dungeon.name}</span>
                          </span>
                        </td>
                        <td>
                          <Level run={run} />
                        </td>
                        {large && (
                          <td className={`${styles.time} ${styles.colTime}`}>
                            {runClock(run.clearTimeMs)}
                          </td>
                        )}
                        {large && (
                          <td className={styles.colAffixes}>
                            <span className={styles.affixes}>
                              {run.affixIds.map((id) => {
                                const a = affixes.get(id);
                                const src = gameIconUrl(a?.icon);
                                const tip = a
                                  ? [a.name, a.description].filter(Boolean).join(': ')
                                  : String(id);
                                return src ? (
                                  <img
                                    loading="lazy"
                                    key={id}
                                    src={src}
                                    alt={a?.name ?? ''}
                                    title={tip}
                                  />
                                ) : (
                                  <span key={id} title={tip}>
                                    {a?.name ?? id}
                                  </span>
                                );
                              })}
                            </span>
                          </td>
                        )}
                        {large ? (
                          <RoleCells run={run} linked={!archive} />
                        ) : (
                          <td>
                            <span className={styles.names}>
                              {[
                                ...rosterByRole(run.roster).tank,
                                ...rosterByRole(run.roster).healer,
                                ...rosterByRole(run.roster).dps,
                              ].map((m) => (
                                <Member key={m.rioCharacterId} member={m} linked={!archive} />
                              ))}
                            </span>
                          </td>
                        )}
                        {large && (
                          <td className={styles.score}>
                            {run.score.toLocaleString(locale.htmlLang, {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}
                          </td>
                        )}
                      </tr>
                      {large && open.has(run.keystoneRunId) && (
                        <tr className={styles.details}>
                          {/* Every column, hidden ones too: a colSpan counts them */}
                          <td colSpan={12}>
                            <MplusRunWidget
                              runId={run.keystoneRunId}
                              season={archive}
                              archived={!!archive}
                              permalink
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))
                : Array.from({ length: Math.min(pageSize, 12) }, (_, i) => (
                    <tr key={i} className={styles.row} aria-hidden>
                      {large && <td />}
                      <td className={styles.place}>
                        {(offset + i + 1).toLocaleString(locale.htmlLang)}
                      </td>
                      <td colSpan={large ? 10 : 3}>
                        <span className={styles.skeleton} />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.pagingBottom}>{paging('bottom')}</div>
      {footer}
    </WidgetFrame>
  );
}

/** "+25 ★": the key level, a star a chest (how far under the timer) */
function Level({ run }: { run: MplusRun }) {
  const { t } = useI18n();
  const label = t('runs.chests', { chests: run.numChests });
  return (
    <span className={styles.level}>
      +{run.mythicLevel}
      {run.numChests > 0 && (
        <span className={styles.stars} title={label} aria-label={label} role="img">
          {'★'.repeat(Math.min(3, run.numChests))}
        </span>
      )}
    </span>
  );
}

/**
 * The tank, the healer and each of the three damage dealers, a column each (the user,
 * 2026-11-28): the name, and under it the player's faction, class and spec
 */
function RoleCells({ run, linked }: { run: MplusRun; linked: boolean }) {
  const { tank, healer, dps } = rosterByRole(run.roster);
  // Always five cells: a missing player (a role nobody filled) leaves its cell empty
  const cells = [tank[0], healer[0], dps[0], dps[1], dps[2]];
  return (
    <>
      {cells.map((m, i) => (
        <td key={i} className={styles.player}>
          {m && (
            <>
              <Member member={m} linked={linked} />
              <PlayerIcons member={m} />
            </>
          )}
        </td>
      ))}
    </>
  );
}

/** Under a name: the player's faction, class and spec, small (unknown ones left out) */
function PlayerIcons({ member: m }: { member: MplusRosterMember }) {
  const cls = m.classId ?? m.className;
  const spec = m.specId ?? m.specName;
  return (
    <span className={styles.playerIcons}>
      {m.faction && <FactionIcon faction={m.faction} size="sm" />}
      {cls != null && <ClassIcon cls={cls} size="sm" />}
      {spec != null && <SpecIcon spec={spec} cls={cls ?? undefined} size="sm" />}
    </span>
  );
}

/**
 * A player: the name in the class colour, a link to the Mythic+ page unless hidden or on a
 * finished season's board (the archives open no character: the user, 2026-12-15)
 */
function Member({ member: m, linked }: { member: MplusRosterMember; linked: boolean }) {
  const color = classColorKey(m.classId ?? m.className);
  const title = [m.specName, m.className].filter(Boolean).join(' ');
  if (m.anonymized || !linked)
    return (
      <span className={styles.name} data-class-color={color} title={title}>
        {m.characterName}
      </span>
    );
  return (
    <PveCharacterLink
      region={m.region}
      realm={m.realmSlug}
      name={m.characterName}
      className={styles.name}
      data-class-color={color}
      title={title}
    >
      {m.characterName}
    </PveCharacterLink>
  );
}
