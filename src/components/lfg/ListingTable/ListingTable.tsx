import type { MouseEvent, ReactNode } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import type { ListingType, ListingView } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { modeOfType, viewerStanding } from '@/lib/lfg/lfg';
import { typeKey } from '@/lib/lfg/lfgText';
import { deviceDateTime } from '@/lib/lfg/deviceFormat';
import { relativeTime } from '@/lib/ui/relativeTime';
import { useSite } from '@/lib/site/site';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { CharacterLine } from '@/components/character/CharacterLine/CharacterLine';
import {
  LeaderRating,
  ListingFaction,
  ListingLanguage,
  ListingWhat,
  ListingWhen,
  SeatSlots,
  WantedList,
} from '@/components/lfg/lfgParts/lfgParts';
import styles from './ListingTable.module.css';

/** A column of the caller's own at the row's end (My groups: the standing, the edit button) */
export interface ExtraColumn {
  key: string;
  /** Its heading; none for buttons (then `label` names it for screen readers) */
  head?: ReactNode;
  label?: string;
  cell: (listing: ListingView) => ReactNode;
}

/**
 * Listings as a leaderboard's table (the user, 2026-12-17), a row each: the leader (the
 * overlay), their rating (PvP) or score (Mythic+), what it's for, its language and faction,
 * who it wants, the seats, the next window and when it was posted; the row opens the
 * listing's page. The browse page shows one type; My groups any mix (each row's type over
 * what it's for) and its own columns at the end. The viewer's rows are marked; the
 * poster's with requests waiting carry the bell and their count over the left border.
 */
export function ListingTable({
  listings,
  extra = [],
  highlightMine = true,
  showPosted: postedAsked = true,
  compact = false,
}: {
  listings: readonly ListingView[];
  extra?: readonly ExtraColumn[];
  /** The viewer's rows marked (theirs, or asked to join); My groups is all theirs: off */
  highlightMine?: boolean;
  /** My groups leaves it out: its own columns take the room (the page is capped) */
  showPosted?: boolean;
  /** A home widget's (the user, 2026-12-17): no Language, Faction or Posted */
  compact?: boolean;
}) {
  const showPosted = postedAsked && !compact;
  const { t } = useI18n();
  const types = [...new Set(listings.map((l) => l.type))];
  const only: ListingType | null = types.length === 1 ? types[0]! : null;
  const rated = types.includes('pvp');
  const scored = types.includes('mplus');
  // The leader's rating in the bracket (PvP), the season's score (Mythic+), or both mixed
  const statHead =
    rated && scored
      ? t('lfg.col.ratingScore')
      : rated
        ? t('lfg.rating')
        : scored
          ? t('lfg.score')
          : null;
  return (
    <div className={styles.scroll}>
      <table className={styles.table} data-compact={compact || undefined}>
        <thead>
          <tr className={styles.headRow}>
            <th className={styles.left}>{t('lfg.col.leader')}</th>
            {statHead && <th>{statHead}</th>}
            <th className={styles.left}>{only ? t(typeKey(only)) : t('lfg.col.listing')}</th>
            <th className={`${styles.left} ${styles.colLanguage}`}>{t('lfg.col.language')}</th>
            <th className={styles.colFaction}>{t('lfg.col.faction')}</th>
            <th>{t('lfg.col.wanted')}</th>
            <th className={styles.colSeats}>{t('lfg.col.seats')}</th>
            <th className={`${styles.left} ${styles.colWhen}`}>{t('lfg.col.when')}</th>
            {showPosted && <th className={styles.colPosted}>{t('lfg.col.posted')}</th>}
            {extra.map((x) => (
              <th key={x.key} aria-label={x.head ? undefined : x.label}>
                {x.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {listings.map((l) => (
            <Row
              key={l.id}
              listing={l}
              stat={!!statHead}
              typed={!only}
              extra={extra}
              highlightMine={highlightMine}
              showPosted={showPosted}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({
  listing: l,
  stat,
  typed,
  extra,
  highlightMine,
  showPosted,
}: {
  listing: ListingView;
  stat: boolean;
  typed: boolean;
  extra: readonly ExtraColumn[];
  highlightMine: boolean;
  showPosted: boolean;
}) {
  const { t, locale } = useI18n();
  const site = useSite();
  const navigate = useNavigate();
  const mode = modeOfType(l.type);
  const owner = l.owner.character;
  const to = mode === 'pvp' ? '/$game/$locale/pvp/lfg/$id' : '/$game/$locale/pve/lfg/$id';
  const params = { ...site, id: l.id };
  const standing = viewerStanding(l);
  const mine = highlightMine && standing !== 'none';
  const waiting = l.viewer.isOwner ? l.pendingCount : 0;
  // The whole row opens the listing (the user, 2026-12-17), but for its own links (the
  // leader's name: the overlay) and a click that ends a text selection. The listing's own
  // link in the row stays: keyboards, new tabs, screen readers.
  const openListing = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as Element).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    void navigate({ to, params });
  };
  const what = (
    <>
      {typed && <span className={styles.type}>{t(typeKey(l.type))}</span>}
      <ListingWhat listing={l} />
    </>
  );
  return (
    <tr
      className={styles.row}
      data-full={l.full || undefined}
      // The viewer's own listing, or one they asked to join, at any standing (the user,
      // 2026-12-17): marked, its standing on hover
      data-mine={mine || undefined}
      title={mine ? t(`lfg.standing.${standing}` as MessageKey) : undefined}
      onClick={openListing}
    >
      <td className={styles.left}>
        {waiting > 0 && (
          // The poster's: requests waiting on them, over the left border (the user, 2026-12-17: `notification.svg`)
          <span
            className={styles.notify}
            role="img"
            aria-label={t('lfg.pendingCount', { count: waiting })}
            title={t('lfg.pendingCount', { count: waiting })}
          >
            <NavGlyph icon="nav/notification" size="md" />
            <span className={styles.notifyCount} aria-hidden>
              {waiting}
            </span>
          </span>
        )}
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
          gender={owner.gender}
          link={{ mode, realm: owner.realmSlug }}
        />
      </td>
      {stat && (
        <td>
          <LeaderRating listing={l} />
        </td>
      )}
      <td className={styles.left}>
        {/* The row's way in: the listing's own page. A guild's name is the guild overlay's
            link (no link in a link): its way in is the Spots cell, never hidden. */}
        {l.type === 'guild' ? (
          <span className={styles.open}>{what}</span>
        ) : (
          <Link className={styles.open} to={to} params={params}>
            {what}
          </Link>
        )}
      </td>
      <td className={`${styles.left} ${styles.colLanguage}`}>
        <ListingLanguage listing={l} />
      </td>
      <td className={styles.colFaction}>
        <ListingFaction listing={l} />
      </td>
      <td>
        <WantedList listing={l} />
      </td>
      <td>
        {l.type === 'guild' ? (
          <Link className={styles.open} to={to} params={params}>
            <SeatSlots listing={l} />
          </Link>
        ) : (
          <SeatSlots listing={l} />
        )}
      </td>
      <td className={`${styles.left} ${styles.colWhen}`}>
        <ListingWhen listing={l} compact />
      </td>
      {showPosted && (
        <td className={styles.posted}>
          <time dateTime={l.createdAt} title={deviceDateTime(l.createdAt, locale.htmlLang)}>
            {relativeTime(l.createdAt, locale.htmlLang)}
          </time>
        </td>
      )}
      {extra.map((x) => (
        <td key={x.key}>{x.cell(l)}</td>
      ))}
    </tr>
  );
}

/** A standing's icon (the user, 2026-12-17): the site's own glyphs, none for the rest */
const STANDING_ICON: Partial<Record<string, string>> = {
  pending: 'nav/pending',
  approved: 'nav/check',
  rejected: 'nav/close',
};

/**
 * A request's standing (My groups) as its icon in a frame of its tone (the user, 2026-12-17):
 * waiting the clock, in the group the check, declined the ×; its word on hover and for
 * screen readers. A standing without an icon keeps the word.
 */
export function StandingBadge({ standing }: { standing: string }) {
  const { t } = useI18n();
  const word = t(`lfg.standing.${standing}` as MessageKey);
  const icon = STANDING_ICON[standing];
  if (!icon)
    return (
      <span className={styles.badge} data-standing={standing}>
        {word}
      </span>
    );
  return (
    <span
      className={styles.standing}
      data-standing={standing}
      role="img"
      aria-label={word}
      title={word}
    >
      <NavGlyph icon={icon} />
    </span>
  );
}
