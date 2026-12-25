/**
 * The server's entry: Start's, with a health check, compressed pages, and every page written
 * whole, in reading order.
 *
 * - `/healthz`: "ok" for Kubernetes' probes, answered before anything else.
 * - `/robots.txt` and the sitemaps (`server/sitemap.ts`).
 * - `/data/…`: the talent trees and enchantments (`server/raidbots.ts`).
 * - An address with a trailing slash: 308 to the one without.
 * - Pages are compressed here (`server/compress.ts`); static files are served pre-compressed
 *   by Nitro, and security headers come from Nitro's route rules (`vite.config.ts`).
 *
 * Pages: React's `prerender` waits for every query the page asks for (each at most
 * `SERVER_WAIT_MS`, `api/useQuery.ts`; most from the shared cache) and writes the HTML in
 * order: the content, the footer, then the data scripts. Start's default streams instead, and
 * then the content comes after the footer and ~500 KB of data scripts, hidden until a script
 * moves it into place: crawlers that run no script saw no content, and people saw the footer
 * jump down (CLS 0.30) and the content paint seconds late (measured 2026-12-18; crawlers got
 * this render first, everyone since the performance pass). A visitor who hangs up mid-render
 * is answered quietly (`server/pageResponse.ts`).
 */
import { createServerEntry } from '@tanstack/react-start/server-entry';
import {
  createStartHandler,
  defineHandlerCallback,
  StartServer,
} from '@tanstack/react-start/server';
import { prerender } from 'react-dom/static';
import { compress } from '@/server/compress';
import { pageResponse } from '@/server/pageResponse';
import { unrefQueryTimers } from '@/server/queryTimers';
import { loadRaidbots, raidbotsResponse } from '@/server/raidbots';
import { sitemapResponse } from '@/server/sitemap';

const handler = defineHandlerCallback((context) => {
  const { request, router, responseHeaders } = context;
  return pageResponse({
    router,
    responseHeaders,
    signal: request.signal,
    render: async () => {
      const { prelude } = await prerender(<StartServer router={router} />, {
        signal: request.signal,
        // Never split a large part out of line (as Start's own renderer does)
        progressiveChunkSize: Number.POSITIVE_INFINITY,
      });
      return new Response(prelude).text();
    },
  });
});

const start = createStartHandler(handler);

// Before any QueryClient exists: the caches' timers must not hold the process on SIGTERM
unrefQueryTimers();
loadRaidbots();

export default createServerEntry({
  async fetch(request, opts) {
    const { pathname } = new URL(request.url);
    if (pathname === '/healthz') {
      return new Response('ok\n', {
        headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
      });
    }
    // A trailing slash: the same page without it, for good (the router's own redirect is a
    // temporary 307, and search engines would keep both addresses)
    if (pathname.length > 1 && pathname.endsWith('/')) {
      const { search } = new URL(request.url);
      return new Response(null, {
        status: 308,
        headers: { location: `${pathname.replace(/\/+$/, '') || '/'}${search}` },
      });
    }
    const sitemap = await sitemapResponse(pathname);
    if (sitemap) return compress(request, sitemap);
    const data = await raidbotsResponse(request, pathname);
    if (data) return compress(request, data);
    const response = await start(request, opts);
    // Pages are drawn per visitor (the preferences cookie): never stored by a shared cache
    // until page caching decides otherwise
    if (
      response.headers.get('content-type')?.startsWith('text/html') &&
      !response.headers.has('cache-control')
    ) {
      response.headers.set('cache-control', 'private, no-cache');
    }
    return compress(request, response);
  },
});
