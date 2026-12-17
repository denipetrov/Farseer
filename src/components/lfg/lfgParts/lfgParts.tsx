import { useQuery } from '@tanstack/react-query';
import type { ListingView, WantedSpec } from '@/api/lfg';
import { gameNamesQuery } from '@/api/gameNames';
import { mplusSeasonsQuery, raidName } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { deviceTime } from '@/lib/lfg/deviceFormat';
import { formatSlot, nextSlot, seatList, slotIsLive } from '@/lib/lfg/lfg';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import styles from './lfgParts.module.css';

/**
 * The pieces every LFG view shares (browse rows, a listing's page, My groups): what a listing
 * is for, when, who it wants, and its seats.
 */

/** A dungeon's name in the page's language, by its slug in the current seasons */
function useDungeonName() {
  const { name } = useI18n();
  const seasons = useQuery(mplusSeasonsQuery());
  return (slug: string, english: string) => {
    for (const s of seasons.data?.seasons ?? []) {
      const d = s.dungeons.find((x) => x.slug === slug);
      if (d) return name('dungeons', d.id, d.name ?? english);
    }
    return english;
  };
}

/**
 * What the listing is for: the bracket and rating, the dungeons and key, the raid, the guild.
 * Two lines (browse rows), or `inline`: one, "2v2 Arena · 2,200+ rating" (a listing's title).
 */
export function ListingWhat({
  listing,
  inline = false,
}: {
  listing: ListingView;
  inline?: boolean;
}) {
  const { t, locale } = useI18n();
  const names = useQuery(gameNamesQuery(locale.code)).data;
  const dungeon = useDungeonName();
  const num = (n: number) => n.toLocaleString(locale.htmlLang);

  let main: string;
  let extra: string | null = null;
  switch (listing.type) {
    case 'pvp':
      main = t(`bracket.${listing.details.bracket}`);
      if (listing.details.minRating != null)
        extra = t('lfg.minRating', { rating: num(listing.details.minRating) });
      break;
    case 'mplus': {
      const { dungeons, minKeyLevel } = listing.details;
      main = dungeons.length
        ? dungeons.map((d) => dungeon(d.slug, d.name)).join(', ')
        : t('lfg.anyDungeon');
      if (minKeyLevel != null) extra = t('lfg.minKey', { level: minKeyLevel });
      break;
    }
    case 'raid':
      main = raidName(names, listing.details.raid);
      extra = `${t(`difficulty.${listing.details.difficulty}`)} · ${t('lfg.groupSize', {
        size: listing.details.groupSize,
      })}`;
      break;
    case 'guild':
      main = `<${listing.details.guildName}>`;
      break;
  }
  if (inline)
    return (
      <span className={styles.inline}>
        {main}
        {extra && <span className={styles.inlineExtra}> · {extra}</span>}
      </span>
    );
  return (
    <span className={styles.what}>
      <span className={styles.main}>{main}</span>
      {extra && <span className={styles.extra}>{extra}</span>}
    </span>
  );
}

/** The guild's weekly schedule: "Wed, Thu · 19:00–23:00 (Europe/Berlin)", on the device's clock */
function guildSchedule(
  listing: Extract<ListingView, { type: 'guild' }>,
  t: ReturnType<typeof useI18n>['t'],
  lang: string,
) {
  const { days, hours, timeZone } = listing.details;
  const dayNames = days.map((d) => t(`lfg.dayShort.${d}` as MessageKey)).join(', ');
  return {
    days: dayNames,
    hours: `${deviceTime(hours.start, lang)}–${deviceTime(hours.end, lang)}`,
    timeZone,
  };
}

/** When: the next window (with "Live now" while one is open), or the guild's week */
export function ListingWhen({ listing, all = false }: { listing: ListingView; all?: boolean }) {
  const { t, locale } = useI18n();
  if (listing.type === 'guild') {
    const g = guildSchedule(listing, t, locale.htmlLang);
    return (
      <span className={styles.what}>
        <span className={styles.main}>{g.days}</span>
        <span className={styles.extra}>
          {g.hours} ({g.timeZone})
        </span>
      </span>
    );
  }
  const shown = all ? listing.slots : [nextSlot(listing.slots)].filter((s) => s != null);
  return (
    <ul className={styles.slots}>
      {shown.map((slot) => (
        <li key={slot.start}>
          {slotIsLive(slot) && <span className={styles.live}>{t('lfg.liveNow')}</span>}
          <time dateTime={slot.start}>{formatSlot(slot, locale.htmlLang)}</time>
        </li>
      ))}
      {!all && listing.slots.length > 1 && (
        <li className={styles.extra}>{t('lfg.moreSlots', { count: listing.slots.length - 1 })}</li>
      )}
    </ul>
  );
}

/** One wanted class or spec as an icon */
function Wanted({ wanted }: { wanted: WantedSpec }) {
  return wanted.spec ? (
    <SpecIcon spec={wanted.spec} cls={wanted.class} size="sm" />
  ) : (
    <ClassIcon cls={wanted.class} size="sm" />
  );
}

/** Who it wants: role icons, then class and spec icons; "Anyone" when it names none */
export function WantedList({ listing }: { listing: ListingView }) {
  const { t } = useI18n();
  if (!listing.roles.length && !listing.specs.length)
    return <span className={styles.extra}>{t('lfg.anyone')}</span>;
  return (
    <span className={styles.wanted}>
      {listing.roles.map((role) => (
        <RoleIcon key={role} role={role} size="sm" />
      ))}
      {listing.specs.map((w) => (
        <Wanted key={`${w.class}/${w.spec ?? ''}`} wanted={w} />
      ))}
    </span>
  );
}

/**
 * The group's seats as placeholders, one per seat (the user, 2026-12-17): a filled seat shows
 * its player's spec (else class), an open one an empty frame. Groups too big for that (raids,
 * guilds) show the count.
 */
export function SeatSlots({ listing }: { listing: ListingView }) {
  const { t } = useI18n();
  const seats = seatList(listing);
  if (seats.length > MAX_SEAT_SLOTS) {
    const taken = seats.filter((s) => s != null).length;
    return (
      <span className={styles.seatCount}>
        {taken}/{seats.length}
      </span>
    );
  }
  return (
    <span className={styles.seats}>
      {seats.map((c, i) =>
        c ? (
          <span key={i} className={styles.seat} title={c.characterName}>
            {c.spec ? (
              <SpecIcon spec={c.spec} cls={c.class} size="sm" />
            ) : (
              <ClassIcon cls={c.class} size="sm" />
            )}
          </span>
        ) : (
          <span
            key={i}
            className={styles.openSeat}
            role="img"
            aria-label={t('lfg.openSeat')}
            title={t('lfg.openSeat')}
          />
        ),
      )}
    </span>
  );
}

/** Seats drawn one by one up to a rated battleground's 10; bigger groups show the count */
const MAX_SEAT_SLOTS = 10;

/** The listing's faction; both icons when either faction may join */
export function ListingFaction({ listing }: { listing: ListingView }) {
  const { t } = useI18n();
  if (listing.faction) return <FactionIcon faction={listing.faction} size="sm" />;
  return (
    <span className={styles.factions} title={t('lfg.anyFaction')}>
      <FactionIcon faction="alliance" size="sm" />
      <FactionIcon faction="horde" size="sm" />
    </span>
  );
}

/** The listing's language; "Any language" when it names none */
export function ListingLanguage({ listing }: { listing: ListingView }) {
  const { t } = useI18n();
  return listing.language ? (
    <span>{t(`lfg.language.${listing.language}` as MessageKey)}</span>
  ) : (
    <span className={styles.extra}>{t('lfg.anyLanguage')}</span>
  );
}

/** A PvP leader's rating in the listing's bracket, in its rank's colour; nothing without one */
export function LeaderRating({ listing }: { listing: ListingView }) {
  const { locale } = useI18n();
  const rating = listing.owner.character.pvpRating;
  if (listing.type !== 'pvp' || rating == null) return null;
  const rank = rankForRating({ rating, bracket: listing.details.bracket });
  return (
    <span className={styles.leaderRating} data-rank={rank.id}>
      {rating.toLocaleString(locale.htmlLang)}
    </span>
  );
}
