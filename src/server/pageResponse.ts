import type { AnyRouter } from '@tanstack/react-router';
import { getSsrStatus, transformHtmlStringWithRouter } from '@tanstack/react-router/ssr/server';

/** "Client closed request": what a page answers once its visitor has gone. Nobody reads it. */
export const CLIENT_GONE = 499;

/**
 * A rendered page as the response, as Start's `renderSsrHtmlResponse`, but quiet when the
 * visitor hangs up mid-render.
 *
 * On a closed request Start cleans up the router's server state at once, while React's
 * `prerender` may still finish; handing its HTML on then threw "Invariant failed:
 * router.serverSsr is required", logged as a render error with a 500 nobody received (105 of
 * them while Soulseeker stalled on 25 Dec 2026, burying the real errors). A gone visitor is no
 * error: its page is dropped unlogged. Any other failure is logged and answered 500, as before.
 */
export async function pageResponse({
  router,
  responseHeaders,
  signal,
  render,
}: {
  router: AnyRouter;
  responseHeaders: Headers;
  signal: AbortSignal;
  render: () => Promise<string>;
}): Promise<Response> {
  const gone = () => new Response(null, { status: CLIENT_GONE, headers: responseHeaders });
  try {
    const html = await render();
    if (signal.aborted) return gone();
    return new Response(await transformHtmlStringWithRouter(router, html), {
      status: getSsrStatus(router),
      headers: responseHeaders,
    });
  } catch (error) {
    if (signal.aborted) return gone();
    console.error('Render to string error:', error);
    return new Response('Internal Server Error', { status: 500, headers: responseHeaders });
  } finally {
    router.serverSsr?.cleanup();
  }
}
