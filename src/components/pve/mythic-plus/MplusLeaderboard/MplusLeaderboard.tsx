import { useQuery } from '@/api/useQuery';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  mplusLeaderboardQuery,
  type MplusDungeon,
  type MplusLeaderboardEntry,
  mplusSeasonQuery,
  type MplusSeason,
  type MplusSeasonDetails,
  type PveBoard,
} from '@/api/pve';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { Hint } from '@/components/ui/Hint/Hint';
import { DungeonHeads, DungeonTiles } from '@/components/pve/mythic-plus/DungeonTiles/DungeonTiles';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { WidgetFrame } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { cx } from '@/lib/ui/cx';
import { scoreTier, tierCutoffs, type ScoreTier } from '@/lib/pve/mythic-plus/mplusBoard';
import { iconUrl } from '@/lib/assets/assets';
import { regionLabel } from '@/i18n/labels';
import { lastReachablePage } from '@/lib/ui/pagination';
import { classColorKey, classIconUrl } from '@/lib/wow/classes';
import { factionIconUrl } from '@/lib/wow/factions';
import { raceIconUrl } from '@/lib/wow/races';
import { scoreColor, type ScoreScale } from '@/lib/pve/mythic-plus/mplusScoreColor';
import { specIconUrl } from '@/lib/wow/specs';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import {
  ComparePicksContext,
  useComparePicks,
} from '@/components/widgets/CompareToggle/comparePicks';
import { CompareHeading, CompareToggle } from '@/components/widgets/CompareToggle/CompareToggle';
import { accountKey, sharedAccounts, useLinkedRows } from '@/lib/ui/linkedRows';
import styles from './MplusLeaderboard.module.css';

/** Rows a page: the full board's 50, a home widget's 10 */
const ROWS = { large: 50, medium: 10 } as const;

/**
 * The Mythic+ character board, large (the user's design, 2026-11-28): the PvP board's
 * look without what Mythic+ lacks (hero talents, wins and losses), and a tile per season
 * dungeon instead: its art, the key level on it, the run's details on hover.
 *
 * Columns: place, player (race, class and spec icons, the name in the class colour linking
 * to the PvE character page, the realm), dungeons, score (its trend against the previous
 * one; coloured on the season's scale: mplusScoreColor.ts), faction, and on the live board
 * Compare (the user, 2026-12-04, as the PvP board's: mark two players and the PvE character
 * comparison opens with both). Paged 50 a page, controls above and below.
 *
 * `size="medium"` is the home page's widget (the user, 2026-11-28): the top 10, no dungeon
 * tiles, realm or paging, the column titles for screen readers only; its owner gives the
 * header and footer (MplusRoleWidget).
 */
export function MplusLeaderboard({
  region,
  dungeons,
  season,
  archive,
  cls,
  spec,
  role,
  page = 1,
  onPageChange,
  size = 'large',
  label,
  header,
  footer,
}: {
  region: PveBoard;
  /** The season's dungeons, in its order: the tiles' columns */
  dungeons: readonly MplusDungeon[];
  /** The season shown: its top 0.1% / 1% cutoffs badge the places */
  season: MplusSeason | undefined;
  /** A finished season's slug (the archive pages); absent: the live season */
  archive?: string;
  cls?: string;
  spec?: string;
  role?: string;
  page?: number;
  /** Turns paging on (the full board) */
  onPageChange?: (page: number) => void;
  size?: 'large' | 'medium';
  /** The frame's name for screen readers (the full board: "All Characters") */
  label?: string;
  /** Above and below the rows (the home widget's title bar and full-board link) */
  header?: ReactNode;
  footer?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const frame = useRef<HTMLElement>(null);
  const large = size === 'large';
  // Compare: the full live board's last column
  const comparable = large && !archive;
  const marks = useComparePicks('pve');
  const pageSize = ROWS[size];
  const board = useQuery({
    ...mplusLeaderboardQuery({
      region,
      season: archive,
      class: cls,
      spec,
      role,
      page: Math.min(page, lastReachablePage(Infinity, pageSize)),
      pageSize,
    }),
    // The previous rows stay while the next page or filter loads
    placeholderData: (previous) => previous,
  });
  // The season's cutoffs (the places' badges) and score colours
  const details = useQuery(mplusSeasonQuery(season?.slug)).data;
  const entries = board.data?.entries;
  // One player's characters light up together on hover (linkedRows.ts)
  const shared = sharedAccounts(entries ?? []);
  const linked = useLinkedRows();
  const lastPage = board.data ? lastReachablePage(board.data.totalPages, pageSize) : null;
  const offset = (page - 1) * pageSize;

  // A page past the end (an old or edited link) moves back to the last one
  useEffect(() => {
    if (onPageChange && lastPage != null && lastPage > 0 && page > lastPage) onPageChange(lastPage);
  }, [lastPage, page, onPageChange]);

  const paging = (where: 'top' | 'bottom') =>
    onPageChange && board.data && lastPage ? (
      <Pagination
        page={page}
        totalPages={lastPage}
        total={board.data.total}
        onChange={(next) => {
          onPageChange(next);
          if (where === 'bottom') frame.current?.scrollIntoView({ block: 'start' });
        }}
      />
    ) : null;

  return (
    <WidgetFrame ref={frame} size={size} aria-label={label ?? t('nav.mplusCharacters')}>
      {header}
      {paging('top')}
      {board.isError ? (
        <p className={styles.message} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : entries && entries.length === 0 ? (
        <p className={styles.message}>{t('widget.empty')}</p>
      ) : (
        <div className={styles.scroll}>
          <table
            className={styles.table}
            data-size={size}
            aria-busy={!entries || board.isFetching}
            data-stale={board.isPlaceholderData || undefined}
          >
            <colgroup>
              <col className={styles.colPlace} />
              <col />
              {large && <col className={styles.colDungeons} />}
              <col className={styles.colScore} />
              <col className={styles.colFaction} />
              {comparable && <col className={styles.colCompare} />}
            </colgroup>
            {/* Column titles: shown on the full board, for screen readers on a widget */}
            <thead className={large ? styles.head : 'sr-only'}>
              <tr>
                <th scope="col">
                  <span aria-hidden>#</span>
                  <span className="sr-only">{t('widget.rank')}</span>
                </th>
                <th scope="col" className={styles.thPlayer}>
                  {t('widget.player')}
                </th>
                {large && (
                  <th scope="col">
                    {/* Each dungeon's icon over its tiles; the name on hover */}
                    <DungeonHeads dungeons={dungeons} />
                    <span className="sr-only">{t('mplus.dungeons')}</span>
                  </th>
                )}
                <th scope="col">{t('mplus.score')}</th>
                <th scope="col">{t('widget.faction')}</th>
                {comparable && (
                  <th scope="col">
                    <CompareHeading />
                  </th>
                )}
              </tr>
            </thead>
            <ComparePicksContext.Provider value={marks}>
              <tbody {...linked}>
                {entries
                  ? entries.map((entry, i) => (
                      <Row
                        key={`${entry.region}-${entry.realmSlug}-${entry.characterName}`}
                        entry={entry}
                        account={accountKey(entry, shared)}
                        place={offset + i + 1}
                        dungeons={dungeons}
                        colors={details?.scoreColors}
                        season={season}
                        details={details}
                        compact={!large}
                        archived={!!archive}
                        comparable={comparable}
                      />
                    ))
                  : Array.from({ length: large ? 12 : pageSize }, (_, i) => (
                      <tr key={i} className={styles.row} aria-hidden>
                        <td className={styles.place}>
                          {(offset + i + 1).toLocaleString(locale.htmlLang)}
                        </td>
                        <td colSpan={(large ? 4 : 3) + (comparable ? 1 : 0)}>
                          <span className={styles.skeleton} />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </ComparePicksContext.Provider>
          </table>
        </div>
      )}
      <div className={styles.pagingBottom}>{paging('bottom')}</div>
      {footer}
    </WidgetFrame>
  );
}

function Row({
  entry,
  account,
  place,
  dungeons,
  colors,
  season,
  details,
  compact,
  archived,
  comparable,
}: {
  entry: MplusLeaderboardEntry;
  /** Its account, when another row on the page shares it (linkedRows.ts) */
  account: string | undefined;
  /** The Compare column's mark */
  comparable: boolean;
  /** A finished season: no previous score, so no trend */
  archived: boolean;
  place: number;
  dungeons: readonly MplusDungeon[];
  season: MplusSeason | undefined;
  details: MplusSeasonDetails | undefined;
  /** A home widget's row: no realm, no dungeon tiles */
  compact: boolean;
  /** The season's score colours */
  colors: ScoreScale | null | undefined;
}) {
  const { t, locale } = useI18n();
  const { assetStyle: style } = usePreferences().preferences;
  const p = entry.profile;
  const cls = p?.classId ?? p?.className;
  const spec = p?.specId ?? p?.specName;
  const race = p?.raceId ?? p?.raceName;
  const faction = entry.faction ?? undefined;

  return (
    <tr className={styles.row} data-account={account}>
      <td className={styles.place}>
        <TierPlace place={place} entry={entry} season={details} />
      </td>
      <td>
        <span className={styles.player}>
          <span className={styles.icons}>
            {raceIconUrl(race, undefined, { style, faction }) ? (
              <RaceIcon race={race} gender={undefined} faction={faction} />
            ) : (
              <UnknownIcon label={t('unknown.race')} />
            )}
            {classIconUrl(cls, { style }) ? (
              <ClassIcon cls={cls} />
            ) : (
              <UnknownIcon label={t('unknown.class')} />
            )}
            {specIconUrl(spec, cls) ? (
              <SpecIcon spec={spec} cls={cls} />
            ) : (
              <UnknownIcon label={t('unknown.spec')} />
            )}
          </span>
          {/* A finished season's row: the name only, no star and no link (the user, 2026-12-15) */}
          {!archived && (
            <FavoriteButton
              className={styles.star}
              target={{
                kind: 'pve',
                character: {
                  region: entry.region,
                  realm: entry.realmSlug,
                  name: entry.characterName,
                },
              }}
              name={entry.characterName}
            />
          )}
          <span className={styles.nameLink}>
            {archived ? (
              <span className={styles.archivedName} data-class-color={classColorKey(cls)}>
                {entry.characterName}
              </span>
            ) : (
              <PveCharacterLink
                region={entry.region}
                realm={entry.realmSlug}
                name={entry.characterName}
                data-class-color={classColorKey(cls)}
              >
                {entry.characterName}
              </PveCharacterLink>
            )}
          </span>
          {!compact && <span className={styles.realm}>{entry.realmName}</span>}
        </span>
      </td>
      {!compact && (
        <td>
          <DungeonTiles dungeons={dungeons} runs={entry.dungeonRuns} season={season?.slug} />
        </td>
      )}
      {/* In its colour on the season's scale (--score-color: from the data) */}
      <td
        className={styles.score}
        style={{ '--score-color': scoreColor(entry.mythicScore, colors) } as CSSProperties}
      >
        {!archived && <Trend score={entry.mythicScore} previous={entry.previousMythicScore} />}
        <span className={styles.scoreValue}>
          {entry.mythicScore.toLocaleString(locale.htmlLang, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}
        </span>
        {entry.isFullyCovered === false && (
          <Hint text={t('mplus.partial')} className={styles.partial}>
            *
          </Hint>
        )}
      </td>
      <td className={styles.faction}>
        {factionIconUrl(faction, { style }) ? (
          <FactionIcon faction={faction} />
        ) : (
          <UnknownIcon label={t('unknown.faction')} />
        )}
      </td>
      {comparable && (
        <td className={styles.compare}>
          <CompareToggle
            who={{ region: entry.region, realm: entry.realmSlug, name: entry.characterName }}
          />
        </td>
      )}
    </tr>
  );
}

const TIER_ICONS: Record<ScoreTier, string | undefined> = {
  p999: iconUrl('pve/ranks/zeropointonepercent'),
  p990: iconUrl('pve/ranks/onepercent'),
};

/**
 * A place: on its tier's shield when the score reaches the top 0.1% (gold) or top 1%
 * (silver) of the character's own region this season (the user, 2026-11-28; the PvP
 * board's Rank 1 badge, same drawing), else the plain number
 */
function TierPlace({
  place,
  entry,
  season,
}: {
  place: number;
  entry: MplusLeaderboardEntry;
  season: MplusSeasonDetails | undefined;
}) {
  const { t, locale } = useI18n();
  const cutoffs = tierCutoffs(season, entry.region);
  const tier = scoreTier(entry.mythicScore, cutoffs);
  const src = tier ? TIER_ICONS[tier] : undefined;
  const number = place.toLocaleString(locale.htmlLang);
  if (!tier || !src) return <>{number}</>;
  const digits = String(place);
  const label = t(tier === 'p999' ? 'mplus.top01' : 'mplus.top1', {
    region: regionLabel(t, entry.region),
    score: cutoffs![tier]!.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 }),
  });
  return (
    <span className={styles.badge} data-digits={Math.min(digits.length, 5)} title={label}>
      <img loading="lazy" src={src} alt="" draggable={false} />
      <span className={styles.badgeNumber}>{digits}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** The score against the previous one: up green, down red, a line when unchanged or unknown */
function Trend({ score, previous }: { score: number; previous: number | null | undefined }) {
  const { t, locale } = useI18n();
  const diff = previous == null ? 0 : score - previous;
  const direction = diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : 'same';
  const fmt = (n: number) => n.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 });
  const label =
    direction === 'same'
      ? t('widget.trendSame')
      : t(direction === 'up' ? 'widget.trendUp' : 'widget.trendDown', {
          diff: fmt(Math.abs(diff)),
          previous: fmt(previous!),
        });
  return (
    <span
      className={cx(styles.trend, styles[`trend-${direction}`])}
      role="img"
      aria-label={label}
      title={label}
    />
  );
}
