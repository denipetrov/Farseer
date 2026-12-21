import { describe, expect, it } from 'vitest';
import type { ListingView } from '@/api/lfg';
import {
  buildListing,
  draftFromListing,
  emptyDraft,
  listingsFilter,
  nextSlot,
  seatList,
  seats,
  slotFromDraft,
  slotParts,
  validateLfgSearch,
  viewerStanding,
  type ListingDraft,
} from './lfg';

const NOW = new Date('2026-12-17T12:00:00Z');

describe('LFG URL', () => {
  it('keeps the PvE type out of the URL when it is the default, and type-only filters to their type', () => {
    const pve = validateLfgSearch('pve');
    expect(pve({ type: 'mplus', dungeon: 'ara-kara', raid: 'x' })).toEqual({ dungeon: 'ara-kara' });
    expect(pve({ type: 'raid', raid: 'liberation-of-undermine', difficulty: 'mythic' })).toEqual({
      type: 'raid',
      raid: 'liberation-of-undermine',
      difficulty: 'mythic',
    });
    expect(pve({ type: 'pvp', bracket: '3v3' })).toEqual({});
  });

  it('drops malformed values, page 1 and a spec without a class', () => {
    const pvp = validateLfgSearch('pvp');
    expect(pvp({ bracket: 'shuffle', region: 'cn', role: 'x', page: '1', spec: 'fire' })).toEqual(
      {},
    );
    expect(pvp({ bracket: 'rbg', region: 'eu', class: 'mage', spec: 'fire', page: '3' })).toEqual({
      bracket: 'rbg',
      region: 'eu',
      class: 'mage',
      spec: 'fire',
      page: 3,
    });
  });

  it('asks for the page type and page 1 by default', () => {
    expect(listingsFilter('pve', {})).toEqual({ type: 'mplus', page: 1 });
    expect(listingsFilter('pvp', { region: 'us' })).toEqual({ type: 'pvp', region: 'us', page: 1 });
  });
});

describe('LFG windows', () => {
  it('runs past midnight when the end is not after the start', () => {
    const s = slotFromDraft({ date: '2026-12-18', start: '22:00', end: '02:00' })!;
    expect(Date.parse(s.end) - Date.parse(s.start)).toBe(4 * 3_600_000);
  });

  it('gives the next window not over yet', () => {
    const slots = [
      { start: '2026-12-16T18:00:00.000Z', end: '2026-12-16T22:00:00.000Z' },
      { start: '2026-12-18T18:00:00.000Z', end: '2026-12-18T22:00:00.000Z' },
    ];
    expect(nextSlot(slots, NOW.getTime())).toBe(slots[1]);
    expect(nextSlot(null)).toBeNull();
  });
});

describe('LFG form', () => {
  const draft = (over: Partial<ListingDraft>): ListingDraft => ({
    ...emptyDraft('pvp', NOW),
    character: 'eu/kazzak/Biba',
    slots: [{ date: '2026-12-18', start: '19:00', end: '23:00' }],
    ...over,
  });

  it('builds a PvP body', () => {
    const { body, issues } = buildListing(
      draft({ minRating: '2100', message: ' hi ' }),
      NOW.getTime(),
    );
    expect(issues).toEqual([]);
    expect(body).toMatchObject({
      type: 'pvp',
      character: { region: 'eu', realmSlug: 'kazzak', characterName: 'Biba' },
      bracket: '3v3',
      minRating: 2100,
      message: 'hi',
      language: null,
      discordUrl: null,
    });
    expect(body!.type === 'pvp' && body!.slots).toHaveLength(1);
  });

  it('says what is wrong, field by field', () => {
    const { body, issues } = buildListing(
      draft({
        character: '',
        discordUrl: 'https://evil.example/x',
        minRating: '9000',
        slots: [{ date: '2026-12-01', start: '19:00', end: '23:00' }],
      }),
      NOW.getTime(),
    );
    expect(body).toBeNull();
    expect(issues.map((i) => i.field)).toEqual(['character', 'discordUrl', 'slots.0', 'minRating']);
  });

  it('keeps a mythic raid to 20 and needs a raid', () => {
    const { issues } = buildListing(
      draft({ type: 'raid', raid: '', difficulty: 'mythic', groupSize: '25' }),
      NOW.getTime(),
    );
    expect(issues.map((i) => i.field)).toEqual(['raid', 'groupSize']);
  });

  it('builds a guild post with a weekly schedule and no windows', () => {
    const { body } = buildListing(
      draft({
        type: 'guild',
        guildName: 'Echo',
        guildRealmSlug: 'tarren-mill',
        days: ['thursday', 'monday'],
        slots: [],
      }),
      NOW.getTime(),
    );
    expect(body).toMatchObject({
      type: 'guild',
      guildName: 'Echo',
      days: ['monday', 'thursday'],
      hours: { start: '19:00', end: '23:00' },
    });
    expect(body).not.toHaveProperty('slots');
  });
});

describe('a listing to its viewer', () => {
  const listing = (viewer: ListingView['viewer']) =>
    ({ viewer, approved: [{}, {}], capacity: 4 }) as unknown as ListingView;

  it('tells the poster, a request and nobody apart', () => {
    expect(viewerStanding(listing({ isOwner: true, request: null }))).toBe('owner');
    expect(
      viewerStanding(
        listing({ isOwner: false, request: { id: 'r', status: 'rejected', requestedAt: '' } }),
      ),
    ).toBe('rejected');
    expect(viewerStanding(listing({ isOwner: false, request: null }))).toBe('none');
  });

  it('counts the poster in the seats', () => {
    expect(seats(listing({ isOwner: false, request: null }))).toEqual({ taken: 3, total: 5 });
  });

  it('lists the seats: the poster, the players in, then the open ones', () => {
    const l = {
      owner: { character: { characterName: 'Lead' } },
      approved: [{ character: { characterName: 'In' } }],
      capacity: 2,
    } as unknown as ListingView;
    expect(seatList(l).map((c) => c?.characterName ?? null)).toEqual(['Lead', 'In', null]);
  });
});

describe('editing a listing', () => {
  const owner = { region: 'eu', realmSlug: 'kazzak', characterName: 'Lead' };
  const at = (h: number) => new Date(2026, 11, 18, h).toISOString();

  it('fills the form from a listing, windows already over left out', () => {
    const now = new Date(2026, 11, 18, 12);
    const l = {
      type: 'pvp',
      owner: { character: owner },
      language: 'de',
      faction: null,
      roles: ['healer'],
      specs: [],
      message: 'hi',
      discordUrl: null,
      details: { bracket: '2v2', minRating: 2200 },
      slots: [
        { start: at(8), end: at(10) },
        { start: at(19), end: at(23) },
      ],
    } as unknown as ListingView;
    const d = draftFromListing(l, now);
    expect(d).toMatchObject({
      type: 'pvp',
      character: 'eu/kazzak/Lead',
      language: 'de',
      faction: '',
      bracket: '2v2',
      minRating: '2200',
      slots: [{ date: '2026-12-18', start: '19:00', end: '23:00' }],
    });
    // And back: the same body as posted
    expect(buildListing(d, now.getTime()).body).toMatchObject({
      type: 'pvp',
      bracket: '2v2',
      minRating: 2200,
      roles: ['healer'],
      character: { region: 'eu', realmSlug: 'kazzak', characterName: 'Lead' },
    });
  });

  it('keeps a guild post’s guild, schedule and last day', () => {
    const l = {
      type: 'guild',
      owner: { character: owner },
      language: null,
      faction: 'horde',
      roles: [],
      specs: [],
      message: '',
      discordUrl: 'https://discord.gg/x',
      expiresAt: new Date(2026, 11, 31, 23, 59).toISOString(),
      details: {
        guildName: 'Echo',
        realmSlug: 'tarren-mill',
        days: ['monday'],
        hours: { start: '20:00', end: '23:00' },
        timeZone: 'Europe/Paris',
      },
      slots: null,
    } as unknown as ListingView;
    expect(draftFromListing(l, new Date(2026, 11, 18))).toMatchObject({
      guildName: 'Echo',
      guildRealmSlug: 'tarren-mill',
      days: ['monday'],
      hoursStart: '20:00',
      timeZone: 'Europe/Paris',
      endsOn: '2026-12-31',
      discordUrl: 'https://discord.gg/x',
    });
  });
});

describe('slotParts', () => {
  it('splits a window into its day and its hours, on the clock asked for', () => {
    // Local times, so the test holds in any zone
    const slot = {
      start: new Date(2026, 11, 18, 20, 0).toISOString(),
      end: new Date(2026, 11, 19, 0, 0).toISOString(),
    };
    // ICU puts a narrow or a plain space before AM/PM, by version
    const us = slotParts(slot, 'en-US', true);
    expect(us.day).toBe('Fri, Dec 18');
    expect(us.hours.replace(/\s/g, ' ')).toBe('8:00 PM – 12:00 AM');
    expect(slotParts(slot, 'en-GB', false).hours).toBe('20:00 – 00:00');
  });
});
