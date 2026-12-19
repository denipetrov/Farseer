import { useNumber } from '@/lib/ui/useNumber';
import type { CSSProperties } from 'react';
import { useQuery } from '@/api/useQuery';
import type { ListingView, WantedSpec } from '@/api/lfg';
import { gameNamesQuery } from '@/api/gameNames';
import { mplusSeasonsQuery, raidIconUrl, raidName, raidsQuery } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { deviceTime } from '@/lib/lfg/deviceFormat';
import { formatSlot, nextSlot, seatList, slotIsLive, slotParts } from '@/lib/lfg/lfg';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { GuildLink } from '@/components/character/characterLinks';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import styles from './lfgParts.module.css';

/**
 * The pieces every LFG view shares (browse rows, a listing's page, My groups): what a listing
 * is for, when, who it wants, and its seats.
 */

/**
 * A listed dungeon: its name in the site's language, its short name and its icon. Only a
 * Mythic+ listing (`enabled`) asks for the seasons it reads them from.
 */
function useDungeon(enabled: boolean) {
  const { name } = useI18n();
  const seasons = useQuery({ ...mplusSeasonsQuery(), enabled });
  return (slug: string, english: string) => {
    for (const s of seasons.data?.seasons ?? []) {
      const d = s.dungeons.find((x) => x.slug === slug);
      if (d)
        return {
          name: name('dungeons', d.id, d.name ?? english),
          short: d.shortName,
          icon: d.iconUrl,
        };
    }
    return { name: english, short: null, icon: null };
  };
}

/**
 * What a listing's page queues for, as pictures (the user, 2026-12-17): under the title,
 * centred, the raid's or each dungeon's icon, large, its name below. Null for other types,
 * and for Mythic+ "any dungeon".
 */
export function ListingArt({ listing }: { listing: ListingView }) {
  const { locale } = useI18n();
  const names = useQuery(gameNamesQuery(locale.code)).data;
  const raids = useQuery({ ...raidsQuery(), enabled: listing.type === 'raid' }).data?.raids;
  const dungeon = useDungeon(listing.type === 'mplus');
  let tiles: { key: string; name: string; icon: string | null }[] = [];
  if (listing.type === 'mplus')
    tiles = listing.details.dungeons.map((d) => {
      const info = dungeon(d.slug, d.name);
      return { key: d.slug, name: info.name, icon: info.icon };
    });
  else if (listing.type === 'raid') {
    const raid = listing.details.raid;
    const known = raids?.find((r) => r.slug === raid.slug);
    tiles = [
      {
        key: raid.slug,
        name: raidName(names, raid),
        icon: raidIconUrl(known ?? { slug: raid.slug, icon: null }),
      },
    ];
  }
  if (!tiles.length) return null;
  return (
    <ul className={styles.art}>
      {tiles.map((x) => (
        <li key={x.key} className={styles.artTile}>
          {x.icon && <img loading="lazy" src={x.icon} alt="" draggable={false} />}
          <span>{x.name}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The browse rows' dungeons (the user, 2026-12-17): each its icon over its short name, as
 * the form's picker; the full name on hover.
 */
function DungeonChips({ dungeons }: { dungeons: readonly { slug: string; name: string }[] }) {
  const dungeon = useDungeon(true);
  return (
    <span className={styles.dungeons}>
      {dungeons.map((d) => {
        const info = dungeon(d.slug, d.name);
        return (
          <span key={d.slug} className={styles.dungeon} title={info.name}>
            {info.icon && <img src={info.icon} alt="" loading="lazy" draggable={false} />}
            <span className={styles.dungeonShort} aria-hidden>
              {info.short ?? info.name}
            </span>
            <span className={styles.srOnly}>{info.name}</span>
          </span>
        );
      })}
    </span>
  );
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
  const dungeon = useDungeon(listing.type === 'mplus');
  const num = useNumber();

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
        ? dungeons.map((d) => dungeon(d.slug, d.name).name).join(', ')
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
  // A guild's name opens the guild overlay (the user, 2026-12-17)
  const mainNode =
    listing.type === 'guild' ? (
      <GuildLink
        className={styles.guildLink}
        region={listing.region}
        realm={listing.details.realmSlug}
        name={listing.details.guildName}
      >
        {main}
      </GuildLink>
    ) : (
      main
    );
  if (inline)
    return (
      <span className={styles.inline}>
        {mainNode}
        {extra && <span className={styles.inlineExtra}> · {extra}</span>}
      </span>
    );
  return (
    <span className={styles.what}>
      {listing.type === 'mplus' && listing.details.dungeons.length > 0 ? (
        <DungeonChips dungeons={listing.details.dungeons} />
      ) : (
        <span className={styles.main}>{mainNode}</span>
      )}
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

/**
 * When: the next window (with "Live now" while one is open), or the guild's week. `all`: every
 * window (a listing's page). `compact`: the browse table's, the day over the hours and "+2"
 * for the windows after it (the user, 2026-12-17).
 */
export function ListingWhen({
  listing,
  all = false,
  compact = false,
}: {
  listing: ListingView;
  all?: boolean;
  compact?: boolean;
}) {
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
  if (compact) {
    const slot = nextSlot(listing.slots);
    if (!slot) return null;
    const { day, hours } = slotParts(slot, locale.htmlLang);
    const more = listing.slots.length - 1;
    return (
      <span className={styles.what}>
        <span className={styles.main}>
          {slotIsLive(slot) && <span className={styles.live}>{t('lfg.liveNow')}</span>}
          <time dateTime={slot.start}>{day}</time>
        </span>
        <span className={`${styles.extra} ${styles.nowrap}`}>
          {hours}
          {more > 0 && (
            <span className={styles.more} title={t('lfg.moreSlots', { count: more })}>
              {' '}
              · +{more}
            </span>
          )}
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

/**
 * A PvP leader's current rating in the listing's bracket (the browse table's Rating column),
 * in its rank's colour; a dash when Soulseeker has none
 */
export function LeaderRating({ listing }: { listing: ListingView }) {
  const { locale } = useI18n();
  const owner = listing.owner.character;
  // Mythic+: the leader's season score in Raider.io's colour (the user, 2026-12-17)
  if (listing.type === 'mplus') {
    // No score, or 0 (no runs this season): a muted dash, as PvP's
    if (!owner.mplusScore) return <span className={styles.extra}>–</span>;
    return (
      <span
        className={styles.leaderScore}
        // Raider.io's colour for the score: data, through a custom property
        style={
          owner.mplusScoreColor
            ? ({ '--score-color': owner.mplusScoreColor } as CSSProperties)
            : undefined
        }
      >
        {owner.mplusScore.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 })}
      </span>
    );
  }
  const rating = owner.pvpRating;
  if (listing.type !== 'pvp') return null;
  if (rating == null) return <span className={styles.extra}>–</span>;
  const rank = rankForRating({ rating, bracket: listing.details.bracket });
  return (
    <span className={styles.leaderRating} data-rank={rank.id}>
      {rating.toLocaleString(locale.htmlLang)}
    </span>
  );
}
