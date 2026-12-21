import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enchantmentPieces, RaidbotsFile, raidbotsResponse, talentPieces } from './raidbots';

const node = (id: number) => ({
  id,
  name: `N${id}`,
  type: 'single',
  posX: 0,
  posY: 0,
  next: [],
  prev: [1, 2],
  entries: [{ id: id * 10, name: 'x', spellId: id, definitionId: 5 }],
});
const spec = (specId: number, id = 1) => ({
  specId,
  className: 'Druid',
  fullNodeOrder: [1, 2, 3],
  classNodes: [node(id)],
  specNodes: [node(2)],
  heroNodes: [],
  subTreeNodes: [],
});

const ask = (headers: Record<string, string> = {}) =>
  new Request('http://localhost/data/talents/102.json', { headers });
const json = (data: unknown, etag = 'W/"a"') =>
  new Response(JSON.stringify(data), { headers: { etag } });

const HOUR = 60 * 60_000;
const fetched = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetched);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetched.mockReset();
});

describe('RaidbotsFile', () => {
  it('serves one spec, without the fields no page uses', async () => {
    fetched.mockResolvedValueOnce(json([spec(102), spec(103)]));
    const res = await new RaidbotsFile('talents.json', talentPieces).respond(ask(), '102');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('stale-while-revalidate');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.specId).toBe(102);
    expect(body).not.toHaveProperty('fullNodeOrder');
    expect(JSON.stringify(body)).not.toMatch(/prev|definitionId/);
  });

  it('answers 404 for an unknown spec and 304 for a known tag', async () => {
    fetched.mockResolvedValueOnce(json([spec(102)]));
    const file = new RaidbotsFile('talents.json', talentPieces);
    expect((await file.respond(ask(), '1')).status).toBe(404);
    const etag = (await file.respond(ask(), '102')).headers.get('etag')!;
    expect((await file.respond(ask({ 'if-none-match': etag }), '102')).status).toBe(304);
  });

  it('serves the old copy when a refresh fails or has another shape', async () => {
    fetched.mockResolvedValueOnce(json([spec(102)]));
    const file = new RaidbotsFile('talents.json', talentPieces);
    await file.refresh();
    for (const bad of [
      () => Promise.reject(new Error('down')),
      () => Promise.resolve(new Response('', { status: 500 })),
      () => Promise.resolve(json({ moved: true })),
      () => Promise.resolve(json([{ specId: 102, classNodes: 'no' }])),
    ]) {
      vi.advanceTimersByTime(HOUR + 1);
      fetched.mockImplementationOnce(bad);
      await file.refresh();
      expect((await file.respond(ask(), '102')).status).toBe(200);
    }
    expect(fetched).toHaveBeenCalledTimes(5);
  });

  it('asks again after an hour with the tag, and does not make the visitor wait', async () => {
    fetched.mockResolvedValueOnce(json([spec(102)], 'W/"one"'));
    const file = new RaidbotsFile('talents.json', talentPieces);
    await file.respond(ask(), '102');
    await file.respond(ask(), '102');
    expect(fetched).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(HOUR + 1);
    fetched.mockReturnValueOnce(new Promise(() => {}));
    expect((await file.respond(ask(), '102')).status).toBe(200);
    expect(fetched.mock.calls[1]![1]!.headers).toEqual({ 'if-none-match': 'W/"one"' });
  });

  it('answers 503 with Retry-After while there is no copy', async () => {
    fetched.mockRejectedValueOnce(new Error('down'));
    const res = await new RaidbotsFile('talents.json', talentPieces).respond(ask(), '102');
    expect(res.status).toBe(503);
    expect(res.headers.get('retry-after')).toBe('60');
  });
});

describe('the pieces', () => {
  it('keeps only enchantments with an item, and only its id, name and icon', () => {
    const body = enchantmentPieces([
      { id: 1, spellId: 2 },
      { id: 7, itemId: 8, itemName: 'Ruby', itemIcon: 'gem', stats: [] },
    ]).get('all')!.body;
    expect(JSON.parse(body)).toEqual([{ id: 7, itemId: 8, itemName: 'Ruby', itemIcon: 'gem' }]);
  });
});

describe('raidbotsResponse', () => {
  it('leaves other addresses alone, and has no other file under /data/', async () => {
    expect(await raidbotsResponse(ask(), '/retail/en/pvp')).toBeUndefined();
    expect((await raidbotsResponse(ask(), '/data/talents/x.json'))?.status).toBe(404);
  });
});
