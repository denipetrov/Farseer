/**
 * Raidbots' copy of the game's data, read by the server and handed out in small pieces
 * (audit D1, 2026-12-19). The browser used to load both files itself: ~290 KB a visitor for
 * the ~9 KB a character page uses.
 *
 * - `/data/talents/<specId>.json`: one spec's trees (`lib/character/talentTree.ts`).
 * - `/data/enchantments.json`: each enchantment's item (`lib/character/enchantments.ts`).
 *
 * Both files are read when the server starts, then again by the first request after an hour
 * (with `If-None-Match`, so an unchanged file costs nothing). That request is answered from
 * the copy already held: nobody waits for a refresh. A refresh that fails, or brings data of
 * another shape, leaves the last good copy in place and is tried again a minute later. Only
 * the slimmed text is kept, never the raw 3 MB.
 *
 * The cluster lets the pods out to it through `networkPolicy.egress.internet`
 * (`deploy/helm/farseer/values.yaml`).
 */
import { enchantmentMap } from '@/lib/character/enchantments';
import type { SpecTrees, TreeEntry, TreeNode } from '@/lib/character/talentTree';

const SOURCE = 'https://www.raidbots.com/static/data/live';
/** How long a copy is used before it is asked for again: Raidbots' CDN keeps it an hour */
const FRESH_MS = 60 * 60_000;
/** After a failure: not asked again before this */
const RETRY_MS = 60_000;
/** A refresh that takes longer has failed */
const TIMEOUT_MS = 20_000;
/** Before the first copy has arrived, a request waits for it this long at most */
const FIRST_WAIT_MS = 5_000;

interface Piece {
  body: string;
  etag: string;
}

/** FNV-1a: the same text gives the same tag on every pod */
function tagOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  // Weak: the same data is sent compressed and not (compress.ts)
  return `W/"${text.length.toString(36)}-${hash.toString(36)}"`;
}

const piece = (data: unknown): Piece => {
  const body = JSON.stringify(data);
  return { body, etag: tagOf(body) };
};

const isNode = (n: unknown): n is TreeNode => {
  const node = n as Partial<TreeNode> | null;
  return (
    typeof node?.id === 'number' &&
    typeof node.posX === 'number' &&
    typeof node.posY === 'number' &&
    Array.isArray(node.next) &&
    Array.isArray(node.entries)
  );
};

const isNodes = (v: unknown): v is TreeNode[] => Array.isArray(v) && v.every(isNode);

const slimEntry = (e: TreeEntry): TreeEntry => ({
  id: e.id,
  name: e.name,
  spellId: e.spellId,
  icon: e.icon,
  maxRanks: e.maxRanks,
  type: e.type,
  traitSubTreeId: e.traitSubTreeId,
});

const slimNode = (n: TreeNode): TreeNode => ({
  id: n.id,
  name: n.name,
  type: n.type,
  posX: n.posX,
  posY: n.posY,
  maxRanks: n.maxRanks,
  next: n.next,
  entries: n.entries.map(slimEntry),
  subTreeId: n.subTreeId,
  freeNode: n.freeNode,
});

/** Raidbots' talents as one piece per spec id; a spec of another shape is left out */
export function talentPieces(raw: unknown): Map<string, Piece> {
  const pieces = new Map<string, Piece>();
  if (!Array.isArray(raw)) return pieces;
  for (const spec of raw as (Partial<SpecTrees> | null)[]) {
    if (typeof spec?.specId !== 'number') continue;
    const { specId, classNodes, specNodes, heroNodes, subTreeNodes } = spec;
    if (!isNodes(classNodes) || !isNodes(specNodes)) continue;
    if (!isNodes(heroNodes) || !isNodes(subTreeNodes)) continue;
    if (!classNodes.length || !specNodes.length) continue;
    const slim: SpecTrees = {
      specId,
      classNodes: classNodes.map(slimNode),
      specNodes: specNodes.map(slimNode),
      heroNodes: heroNodes.map(slimNode),
      subTreeNodes: subTreeNodes.map(slimNode),
    };
    pieces.set(String(specId), piece(slim));
  }
  return pieces;
}

/** Raidbots' enchantments as one piece: only those with an item, and only what is shown */
export function enchantmentPieces(raw: unknown): Map<string, Piece> {
  const items = enchantmentMap(raw);
  if (!items.size) return new Map();
  return new Map([['all', piece([...items].map(([id, item]) => ({ id, ...item })))]]);
}

/** One of Raidbots' files, kept in pieces */
export class RaidbotsFile {
  private pieces = new Map<string, Piece>();
  private etag: string | null = null;
  private nextAt = 0;
  private running: Promise<void> | null = null;

  constructor(
    private readonly file: string,
    private readonly cut: (raw: unknown) => Map<string, Piece>,
  ) {}

  /** Asks for the file again when it is time; never rejects */
  refresh(): Promise<void> {
    if (this.running) return this.running;
    if (Date.now() < this.nextAt) return Promise.resolve();
    this.running = this.load()
      .then(() => {
        this.nextAt = Date.now() + FRESH_MS;
      })
      .catch((error: unknown) => {
        this.nextAt = Date.now() + RETRY_MS;
        console.warn(`Raidbots ${this.file}: not refreshed`, error);
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  private async load(): Promise<void> {
    const res = await fetch(`${SOURCE}/${this.file}`, {
      headers: this.etag ? { 'if-none-match': this.etag } : {},
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 304) return;
    if (!res.ok) throw new Error(`status ${res.status}`);
    const fresh = this.cut(await res.json());
    if (!fresh.size) throw new Error('unexpected shape');
    // Over the old ones: a spec whose new data was left out keeps its last good trees
    this.pieces = new Map([...this.pieces, ...fresh]);
    this.etag = res.headers.get('etag');
  }

  async respond(request: Request, key: string): Promise<Response> {
    const refreshed = this.refresh();
    if (!this.pieces.size) {
      await Promise.race([refreshed, new Promise((resolve) => setTimeout(resolve, FIRST_WAIT_MS))]);
    }
    if (!this.pieces.size) {
      return new Response(null, {
        status: 503,
        headers: { 'retry-after': '60', 'cache-control': 'no-store' },
      });
    }
    const found = this.pieces.get(key);
    if (!found) return notFound();
    const headers = {
      etag: found.etag,
      'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
    };
    const known = request.headers.get('if-none-match')?.split(',') ?? [];
    if (known.some((tag) => tag.trim() === found.etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(request.method === 'HEAD' ? null : found.body, {
      headers: { ...headers, 'content-type': 'application/json; charset=utf-8' },
    });
  }
}

const notFound = () =>
  new Response(null, { status: 404, headers: { 'cache-control': 'public, max-age=300' } });

const talents = new RaidbotsFile('talents.json', talentPieces);
const enchantments = new RaidbotsFile('enchantments.json', enchantmentPieces);

/** Reads both files ahead of the first visitor (the server's start) */
export function loadRaidbots(): void {
  void talents.refresh();
  void enchantments.refresh();
}

/** The answer for an address under `/data/`; undefined for any other */
export async function raidbotsResponse(
  request: Request,
  pathname: string,
): Promise<Response | undefined> {
  if (!pathname.startsWith('/data/')) return undefined;
  if (pathname === '/data/enchantments.json') return enchantments.respond(request, 'all');
  const spec = /^\/data\/talents\/(\d{1,6})\.json$/.exec(pathname)?.[1];
  return spec ? talents.respond(request, spec) : notFound();
}
