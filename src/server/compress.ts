/**
 * Compression of the server's own responses (the rendered pages): Brotli where the browser
 * takes it, else gzip. Static files are compressed at build time instead (Nitro's
 * `compressPublicAssets`, `vite.config.ts`).
 *
 * Every chunk is flushed as it comes, so a streamed page still arrives part by part.
 */
import { pipeline, Readable } from 'node:stream';
import { constants, createBrotliCompress, createGzip } from 'node:zlib';

type Encoding = 'br' | 'gzip';

/** Below this a known size is sent as it is: compressing it gains nothing */
const MIN_SIZE = 1024;

const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml|manifest\+json)|image\/svg\+xml)/i;

/** The encoding to send in, from `Accept-Encoding`; null for none */
export function pickEncoding(header: string | null): Encoding | null {
  if (!header) return null;
  const accepted = new Map<string, number>();
  for (const part of header.split(',')) {
    const [name = '', ...params] = part.trim().toLowerCase().split(';');
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    accepted.set(name.trim(), q ? Number(q.slice(2)) || 0 : 1);
  }
  const ok = (name: Encoding) => (accepted.get(name) ?? accepted.get('*') ?? 0) > 0;
  if (ok('br')) return 'br';
  if (ok('gzip')) return 'gzip';
  return null;
}

function compressor(encoding: Encoding) {
  return encoding === 'br'
    ? createBrotliCompress({
        flush: constants.BROTLI_OPERATION_FLUSH,
        // Quality 5: most of the gain at a small part of the CPU of the default 11
        params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
      })
    : createGzip({ flush: constants.Z_SYNC_FLUSH, level: 6 });
}

/** The response compressed for the request, or the same response when it should not be */
export function compress(request: Request, response: Response): Response {
  const headers = response.headers;
  const length = Number(headers.get('content-length') ?? Infinity);
  if (
    !response.body ||
    request.method === 'HEAD' ||
    response.status === 204 ||
    response.status === 304 ||
    headers.has('content-encoding') ||
    /no-transform/i.test(headers.get('cache-control') ?? '') ||
    !COMPRESSIBLE.test(headers.get('content-type') ?? '') ||
    length < MIN_SIZE
  ) {
    return response;
  }
  const encoding = pickEncoding(request.headers.get('accept-encoding'));
  if (!encoding) return response;

  // A failed or abandoned response ends both sides (the render stops when the visitor leaves)
  const zipped = pipeline(Readable.fromWeb(response.body), compressor(encoding), () => {});
  const out = new Headers(headers);
  out.set('content-encoding', encoding);
  out.delete('content-length');
  out.append('vary', 'Accept-Encoding');
  return new Response(Readable.toWeb(zipped), {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}
