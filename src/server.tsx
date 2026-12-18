/**
 * The server's entry: Start's, with a health check, compressed pages, and crawlers getting the
 * whole page in reading order.
 *
 * - `/healthz`: "ok" for Kubernetes' probes, answered before anything else.
 * - `/robots.txt` and the sitemaps (`server/sitemap.ts`).
 * - Pages are compressed here (`server/compress.ts`); static files are served pre-compressed
 *   by Nitro, and security headers come from Nitro's route rules (`vite.config.ts`).
 *
 * - People: React streams the page, and parts still waiting for data arrive later in the same
 *   response (Start's default).
 * - Crawlers and link previews (`isbot`): React's `prerender` waits for every query the page
 *   asks for (each at most `SERVER_WAIT_MS`, `api/useQuery.ts`) and writes the HTML in order.
 *   Streamed, the content would come after the footer, hidden until a script moves it: fine
 *   for Google, not for crawlers that run no script.
 */
import { createServerEntry } from '@tanstack/react-start/server-entry';
import {
  createStartHandler,
  defaultStreamHandler,
  defineHandlerCallback,
  StartServer,
} from '@tanstack/react-start/server';
import { renderSsrHtmlResponse } from '@tanstack/react-router/ssr/server';
import { isbot } from 'isbot';
import { prerender } from 'react-dom/static';
import { compress } from '@/server/compress';
import { sitemapResponse } from '@/server/sitemap';

const handler = defineHandlerCallback((context) => {
  if (!isbot(context.request.headers.get('user-agent'))) return defaultStreamHandler(context);
  const { request, router, responseHeaders } = context;
  return renderSsrHtmlResponse({
    router,
    responseHeaders,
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

export default createServerEntry({
  async fetch(request, opts) {
    const { pathname } = new URL(request.url);
    if (pathname === '/healthz') {
      return new Response('ok\n', {
        headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
      });
    }
    const sitemap = await sitemapResponse(pathname);
    if (sitemap) return compress(request, sitemap);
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
