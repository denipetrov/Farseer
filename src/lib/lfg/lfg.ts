/**
 * Looking for group (the user, 2026-12-17; Soulseeker's `/lfg`): the browse page's URL, the
 * create form's rules (Soulseeker's, checked before sending so the form can say what's wrong
 * where), and reading a listing's times.
 *
 * The pages are split by mode as the rest of the site: `/pvp/lfg` lists PvP groups (2v2, 3v3,
 * RBG); `/pve/lfg` Mythic+, raid and guild listings, one type at a time (Soulseeker filters by
 * one type).
 */
import { siteValues } from '@/lib/site/siteValues';
import { deviceHour12 } from './deviceFormat';
import {
  LFG_DIFFICULTIES,
  LFG_REGIONS,
  LFG_ROLES,
  LISTING_BRACKETS,
  WEEKDAYS,
  type CharacterCard,
  type CreateListingBody,
  type LfgDifficulty,
  type LfgFaction,
  type LfgRegion,
  type LfgRole,
  type ListingBracket,
  type ListingLanguage,
  type ListingType,
  type ListingView,
  type ListingsFilter,
  type OwnCharacter,
  type RequestStatus,
  type Slot,
  type WantedSpec,
  type Weekday,
} from '@/api/lfg';

export type LfgMode = 'pvp' | 'pve';

/** The listing types each mode's page shows, the first by default */
export const MODE_TYPES: Readonly<Record<LfgMode, readonly ListingType[]>> = {
  pvp: ['pvp'],
  pve: ['mplus', 'raid', 'guild'],
};

export const modeOfType = (type: ListingType): LfgMode => (type === 'pvp' ? 'pvp' : 'pve');

/** The browse page's URL, all optional, an invalid value dropped */
export interface LfgSearch {
  /** PvE only (PvP has one type): mplus (absent), raid or guild */
  type?: ListingType;
  region?: LfgRegion;
  role?: LfgRole;
  class?: string;
  spec?: string;
  /** PvP */
  bracket?: ListingBracket;
  /** Mythic+ */
  dungeon?: string;
  /** Raid */
  raid?: string;
  difficulty?: LfgDifficulty;
  page?: number;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const oneOf = <T extends string>(values: readonly T[], v: unknown): T | undefined =>
  typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : undefined;
const slugOf = (v: unknown) => (typeof v === 'string' && SLUG.test(v) ? v : undefined);

/** Drops undefined keys, so the URL and the query key stay short */
const compact = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function validateLfgSearch(mode: LfgMode) {
  return (search: Record<string, unknown>): LfgSearch => {
    const types = MODE_TYPES[mode];
    const picked = oneOf(types, search.type);
    // The mode's first type is the default: kept out of the URL
    const type = picked && picked !== types[0] ? picked : undefined;
    const effective = type ?? types[0]!;
    const page = Number(search.page);
    const cls = slugOf(search.class);
    return compact({
      type,
      region: oneOf(LFG_REGIONS, search.region),
      role: oneOf(LFG_ROLES, search.role),
      class: cls,
      spec: cls ? slugOf(search.spec) : undefined,
      bracket: effective === 'pvp' ? oneOf(LISTING_BRACKETS, search.bracket) : undefined,
      dungeon: effective === 'mplus' ? slugOf(search.dungeon) : undefined,
      raid: effective === 'raid' ? slugOf(search.raid) : undefined,
      difficulty: effective === 'raid' ? oneOf(LFG_DIFFICULTIES, search.difficulty) : undefined,
      page: Number.isInteger(page) && page > 1 ? page : undefined,
    });
  };
}

/** The listing type a page shows */
export const searchType = (mode: LfgMode, search: LfgSearch): ListingType =>
  search.type ?? MODE_TYPES[mode][0]!;

/** What the browse page asks Soulseeker for */
export const listingsFilter = (mode: LfgMode, search: LfgSearch): ListingsFilter =>
  compact({ ...search, type: searchType(mode, search), page: search.page ?? 1 });

// ---- Times ---------------------------------------------------------------------------------

/** The first window not over yet (the listing's next), else the last one */
export function nextSlot(slots: readonly Slot[] | null, now = Date.now()): Slot | null {
  if (!slots?.length) return null;
  return slots.find((s) => Date.parse(s.end) > now) ?? slots.at(-1)!;
}

/** True while a window is open */
export const slotIsLive = (slot: Slot, now = Date.now()) =>
  Date.parse(slot.start) <= now && now < Date.parse(slot.end);

/**
 * A window in two short parts, for the browse table (the user, 2026-12-17: the full line took
 * too much room): the start's day ("Fri, Dec 18") and the hours ("8:00 PM – 12:00 AM"; an end
 * past midnight is the next day, windows being at most a day long). Visitor's time zone,
 * words in `lang`, the device's clock.
 */
export function slotParts(
  slot: Slot,
  lang: string,
  hour12 = deviceHour12(),
): { day: string; hours: string } {
  const start = new Date(slot.start);
  const end = new Date(slot.end);
  // "8:00 PM" on a 12-hour clock, "00:00" (not "0:00") on a 24-hour one
  const hour = hour12 ? 'numeric' : '2-digit';
  const time: Intl.DateTimeFormatOptions = { hour, minute: '2-digit', hour12 };
  return {
    day: start.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' }),
    hours: `${start.toLocaleTimeString(lang, time)} – ${end.toLocaleTimeString(lang, time)}`,
  };
}

/** "Thu 18 Dec, 19:00 – 23:00" in the visitor's time zone; the end's day too when it differs */
export function formatSlot(slot: Slot, lang: string, hour12 = deviceHour12()): string {
  const start = new Date(slot.start);
  const end = new Date(slot.end);
  const day: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
  // Words in the site's language, the clock the device's (as the form)
  const time: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12 };
  const sameDay = start.toDateString() === end.toDateString();
  const from = start.toLocaleString(lang, { ...day, ...time });
  const to = end.toLocaleString(lang, sameDay ? time : { ...day, ...time });
  return `${from} – ${to}`;
}

// ---- The create form -----------------------------------------------------------------------

/** A window as the form holds it: a local date and two local times */
export interface SlotDraft {
  /** `2026-12-18` */
  date: string;
  /** `19:00` */
  start: string;
  /** `23:00`; at or before `start`: the next day */
  end: string;
}

export interface ListingDraft {
  type: ListingType;
  /** `region/realm/name` of one of the account's characters; '' none picked */
  character: string;
  language: ListingLanguage | '';
  faction: LfgFaction | '';
  roles: LfgRole[];
  specs: WantedSpec[];
  message: string;
  discordUrl: string;
  bracket: ListingBracket;
  minRating: string;
  dungeons: string[];
  minKeyLevel: string;
  raid: string;
  difficulty: LfgDifficulty;
  groupSize: string;
  slots: SlotDraft[];
  guildName: string;
  guildRealmSlug: string;
  days: Weekday[];
  hoursStart: string;
  hoursEnd: string;
  timeZone: string;
  /** The guild post's last day, `2027-01-15` */
  endsOn: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** A local date as `YYYY-MM-DD` */
export const localDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The form as it opens: tonight 19:00–23:00, any role and class, a guild post for two weeks */
export function emptyDraft(type: ListingType, now = new Date()): ListingDraft {
  const inTwoWeeks = new Date(now);
  inTwoWeeks.setDate(now.getDate() + 14);
  return {
    type,
    character: '',
    language: '',
    faction: '',
    roles: [],
    specs: [],
    message: '',
    discordUrl: '',
    bracket: '3v3',
    minRating: '',
    dungeons: [],
    minKeyLevel: '',
    raid: '',
    difficulty: 'heroic',
    groupSize: '20',
    slots: [{ date: localDate(now), start: '19:00', end: '23:00' }],
    guildName: '',
    guildRealmSlug: '',
    days: ['wednesday', 'thursday'],
    hoursStart: '19:00',
    hoursEnd: '23:00',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    endsOn: localDate(inTwoWeeks),
  };
}

const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * The form filled from a listing, to edit it (Soulseeker db9bb97): its windows in local date
 * and times (those already over left out; tonight's default when none is left), a guild
 * post's last day from its end. What can't change (type, poster, bracket, raid, guild) is
 * carried as it is.
 */
export function draftFromListing(l: ListingView, now = new Date()): ListingDraft {
  const o = l.owner.character;
  const base: ListingDraft = {
    ...emptyDraft(l.type, now),
    character: ownCharacterKey({ region: o.region, realm: o.realmSlug, name: o.characterName }),
    language: l.language ?? '',
    faction: l.faction ?? '',
    roles: [...l.roles],
    specs: [...l.specs],
    message: l.message,
    discordUrl: l.discordUrl ?? '',
  };
  if (l.type !== 'guild') {
    const left = l.slots.filter((s) => Date.parse(s.end) > now.getTime());
    if (left.length)
      base.slots = left.map((s) => {
        const start = new Date(s.start);
        return { date: localDate(start), start: clock(start), end: clock(new Date(s.end)) };
      });
  }
  switch (l.type) {
    case 'pvp':
      return {
        ...base,
        bracket: l.details.bracket,
        minRating: l.details.minRating == null ? '' : String(l.details.minRating),
      };
    case 'mplus':
      return {
        ...base,
        dungeons: l.details.dungeons.map((d) => d.slug),
        minKeyLevel: l.details.minKeyLevel == null ? '' : String(l.details.minKeyLevel),
      };
    case 'raid':
      return {
        ...base,
        raid: l.details.raid.slug,
        difficulty: l.details.difficulty,
        groupSize: String(l.details.groupSize),
      };
    case 'guild':
      return {
        ...base,
        guildName: l.details.guildName,
        guildRealmSlug: l.details.realmSlug,
        days: [...l.details.days],
        hoursStart: l.details.hours.start,
        hoursEnd: l.details.hours.end,
        timeZone: l.details.timeZone,
        endsOn: localDate(new Date(l.expiresAt)),
      };
  }
}

/** The key the form uses for a character */
export const ownCharacterKey = (c: { region: string; realm: string; name: string }) =>
  `${c.region}/${c.realm}/${c.name}`;

const parseKey = (key: string): OwnCharacter | null => {
  const [region, realmSlug, characterName] = key.split('/');
  return region && realmSlug && characterName && oneOf(LFG_REGIONS, region)
    ? { region: region as LfgRegion, realmSlug, characterName }
    : null;
};

/** A window in UTC from the form's local date and times; null when malformed */
export function slotFromDraft(d: SlotDraft): Slot | null {
  const start = new Date(`${d.date}T${d.start}`);
  const end = new Date(`${d.date}T${d.end}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  // An end at or before the start runs past midnight
  if (end <= start) end.setDate(end.getDate() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

const DISCORD =
  /^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[\w-]+\/?$/i;
const GUILD_NAME = /^[\p{L}' -]{2,24}$/u;

/** A problem with the form: the field and the message key */
export interface DraftIssue {
  field: keyof ListingDraft | `slots.${number}`;
  key: string;
}

const intOf = (s: string) => (s.trim() === '' ? null : Number(s));

/**
 * The body to post, or what's wrong (Soulseeker's rules, `listing-body.dto.ts`): a character;
 * a message of at most 500 characters; a Discord invite or nothing; 1–20 windows, each ending
 * later than it starts, at most a day long, ending in the future and within 30 days; and the
 * type's own fields.
 */
export function buildListing(
  d: ListingDraft,
  now = Date.now(),
): { body: CreateListingBody; issues: [] } | { body: null; issues: DraftIssue[] } {
  const issues: DraftIssue[] = [];
  const issue = (field: DraftIssue['field'], key: string) => issues.push({ field, key });
  const L = siteValues().lfg;

  const character = parseKey(d.character);
  if (!character) issue('character', 'lfg.form.needCharacter');
  if (d.message.length > L.messageMax) issue('message', 'lfg.form.messageTooLong');
  if (d.discordUrl.trim() && !DISCORD.test(d.discordUrl.trim()))
    issue('discordUrl', 'lfg.form.badDiscord');

  const maxEnd = now + L.maxListingDays * 86_400_000;
  const slots: Slot[] = [];
  if (d.type !== 'guild') {
    if (!d.slots.length) issue('slots', 'lfg.form.needSlot');
    if (d.slots.length > L.maxSlots) issue('slots', 'lfg.form.tooManySlots');
    d.slots.forEach((draft, i) => {
      const slot = slotFromDraft(draft);
      if (!slot) return issue(`slots.${i}`, 'lfg.form.badSlot');
      const start = Date.parse(slot.start);
      const end = Date.parse(slot.end);
      if (end - start > L.maxSlotHours * 3_600_000) issue(`slots.${i}`, 'lfg.form.slotTooLong');
      else if (end <= now) issue(`slots.${i}`, 'lfg.form.slotPast');
      else if (end > maxEnd) issue(`slots.${i}`, 'lfg.form.slotTooFar');
      else slots.push(slot);
    });
    slots.sort((a, b) => a.start.localeCompare(b.start));
  }

  const inRange = (field: keyof ListingDraft, v: number | null, min: number, max: number) => {
    if (v != null && (!Number.isInteger(v) || v < min || v > max))
      issue(field, 'lfg.form.outOfRange');
  };

  let typed: Record<string, unknown> = {};
  switch (d.type) {
    case 'pvp': {
      const minRating = intOf(d.minRating);
      inRange('minRating', minRating, L.rating.min, L.rating.max);
      typed = { bracket: d.bracket, minRating, slots };
      break;
    }
    case 'mplus': {
      const minKeyLevel = intOf(d.minKeyLevel);
      inRange('minKeyLevel', minKeyLevel, L.keyLevel.min, L.keyLevel.max);
      if (d.dungeons.length > L.maxDungeons) issue('dungeons', 'lfg.form.outOfRange');
      typed = {
        dungeons: d.dungeons.map((dungeon) => ({ dungeon, keyLevel: null })),
        minKeyLevel,
        slots,
      };
      break;
    }
    case 'raid': {
      const groupSize = intOf(d.groupSize);
      if (!d.raid) issue('raid', 'lfg.form.needRaid');
      const max = d.difficulty === 'mythic' ? L.raidSize.mythicMax : L.raidSize.max;
      if (groupSize == null) issue('groupSize', 'lfg.form.outOfRange');
      else inRange('groupSize', groupSize, L.raidSize.min, max);
      typed = { raid: d.raid, difficulty: d.difficulty, groupSize, slots };
      break;
    }
    case 'guild': {
      if (!GUILD_NAME.test(d.guildName.trim())) issue('guildName', 'lfg.form.badGuild');
      if (!d.guildRealmSlug) issue('guildRealmSlug', 'lfg.form.badGuild');
      if (!d.days.length) issue('days', 'lfg.form.needDay');
      if (d.hoursStart === d.hoursEnd) issue('hoursEnd', 'lfg.form.sameHours');
      // The post ends at the end of its last day, local time
      const ends = new Date(`${d.endsOn}T23:59`);
      if (Number.isNaN(ends.getTime()) || ends.getTime() <= now)
        issue('endsOn', 'lfg.form.slotPast');
      else if (ends.getTime() > maxEnd) issue('endsOn', 'lfg.form.slotTooFar');
      typed = {
        guildName: d.guildName.trim(),
        guildRealmSlug: d.guildRealmSlug,
        days: WEEKDAYS.filter((w) => d.days.includes(w)),
        hours: { start: d.hoursStart, end: d.hoursEnd },
        timeZone: d.timeZone,
        endsAt: Number.isNaN(ends.getTime()) ? '' : ends.toISOString(),
      };
      break;
    }
  }

  if (issues.length || !character) return { body: null, issues };
  return {
    body: {
      type: d.type,
      character,
      language: d.language || null,
      faction: d.faction || null,
      roles: d.roles,
      specs: d.specs,
      message: d.message.trim(),
      discordUrl: d.discordUrl.trim() || null,
      ...typed,
    } as CreateListingBody,
    issues: [],
  };
}

// ---- A listing to its viewer ---------------------------------------------------------------

/** Where the viewer stands: the poster, a request's status, or nothing yet */
export type ViewerStanding = 'owner' | RequestStatus | 'none';

export const viewerStanding = (l: ListingView): ViewerStanding =>
  l.viewer.isOwner ? 'owner' : (l.viewer.request?.status ?? 'none');

/** Seats taken and in all, the poster counted: "3/5" */
export const seats = (l: ListingView) => ({ taken: l.approved.length + 1, total: l.capacity + 1 });

/**
 * The group's seats in order, the poster counted: the poster, the approved players, then null
 * for each seat still open (the browse page draws one placeholder each).
 */
export const seatList = (l: ListingView): (CharacterCard | null)[] => [
  l.owner.character,
  ...l.approved.map((r) => r.character),
  ...Array<null>(Math.max(0, l.capacity - l.approved.length)).fill(null),
];
