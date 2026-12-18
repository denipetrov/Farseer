// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { compress, pickEncoding } from './compress';

const html = '<!DOCTYPE html><html><body>' + 'Rankwarden '.repeat(500) + '</body></html>';
const page = (init?: ResponseInit, body: BodyInit | null = html) =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });
/** The body, decompressed by the web's own decoder (as a browser would) */
const unzip = (res: Response, format: string) =>
  new Response(res.body!.pipeThrough(new DecompressionStream(format as CompressionFormat))).text();
const request = (acceptEncoding?: string, method = 'GET') =>
  new Request('http://localhost/retail/en/pvp', {
    method,
    headers: acceptEncoding ? { 'accept-encoding': acceptEncoding } : {},
  });

describe('pickEncoding', () => {
  it('prefers Brotli, then gzip', () => {
    expect(pickEncoding('gzip, deflate, br, zstd')).toBe('br');
    expect(pickEncoding('gzip, deflate')).toBe('gzip');
    expect(pickEncoding('br;q=0, gzip;q=0.5')).toBe('gzip');
    expect(pickEncoding('*')).toBe('br');
  });

  it('gives none when nothing usable is accepted', () => {
    expect(pickEncoding(null)).toBeNull();
    expect(pickEncoding('identity')).toBeNull();
    expect(pickEncoding('gzip;q=0, deflate')).toBeNull();
  });
});

describe('compress', () => {
  it('sends a page in Brotli', async () => {
    const res = compress(request('gzip, br'), page());
    expect(res.headers.get('content-encoding')).toBe('br');
    expect(res.headers.get('vary')).toContain('Accept-Encoding');
    const size = (await res.clone().arrayBuffer()).byteLength;
    expect(size).toBeLessThan(html.length / 4);
    expect(await unzip(res, 'brotli')).toBe(html);
  });

  it('sends it in gzip to a browser without Brotli', async () => {
    const res = compress(request('gzip'), page({ status: 404 }));
    expect(res.status).toBe(404);
    expect(res.headers.get('content-encoding')).toBe('gzip');
    expect(await unzip(res, 'gzip')).toBe(html);
  });

  it('keeps a stream streaming: each chunk arrives before the next is written', async () => {
    let push!: (chunk: string) => void;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        push = (chunk) => controller.enqueue(new TextEncoder().encode(chunk));
      },
    });
    const res = compress(request('gzip'), page({}, body));
    const reader = res.body!.getReader();
    push('<html>' + 'first part '.repeat(200));
    // More than gzip's 10-byte header: the part itself, flushed
    const first = await reader.read();
    expect(first.done).toBe(false);
    expect(first.value!.length).toBeGreaterThan(10);
    await reader.cancel();
  });

  it('leaves alone what should not be compressed', () => {
    const same = (req: Request, res: Response) => expect(compress(req, res)).toBe(res);
    same(request(), page());
    same(request('br', 'HEAD'), page());
    same(request('br'), page({ headers: { 'content-type': 'image/png' } }));
    same(request('br'), page({ headers: { 'content-type': 'text/html', 'content-length': '10' } }));
    same(
      request('br'),
      page({ headers: { 'content-type': 'text/html', 'content-encoding': 'br' } }),
    );
    same(
      request('br'),
      page({ headers: { 'content-type': 'text/html', 'cache-control': 'no-transform' } }),
    );
    same(request('br'), page({ status: 307 }, null));
  });
});
