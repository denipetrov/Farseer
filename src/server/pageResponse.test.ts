// @vitest-environment node
import type { AnyRouter } from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_GONE, pageResponse } from './pageResponse';

/** A router whose request state is set up, as Start leaves it for a live request. */
function liveRouter() {
  const cleanup = vi.fn();
  const router = {
    serverSsr: {
      cleanup,
      setRenderFinished: vi.fn(),
      hydrationScripts: { reserveFastPath: () => true, release: vi.fn() },
    },
  };
  return { router: router as unknown as AnyRouter, cleanup };
}

afterEach(() => vi.restoreAllMocks());

describe('pageResponse', () => {
  it('answers the page as Start does', async () => {
    const { router, cleanup } = liveRouter();

    const response = await pageResponse({
      router,
      responseHeaders: new Headers({ 'content-type': 'text/html' }),
      signal: new AbortController().signal,
      render: async () => '<html><body>page</body></html>',
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<!DOCTYPE html><html><body>page</body></html>');
    expect(cleanup).toHaveBeenCalled();
  });

  it('drops the page of a visitor who hung up mid-render, without logging', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const visitor = new AbortController();
    // As on a closed request: Start has cleared the router's state before the render ends
    const router = { serverSsr: undefined } as unknown as AnyRouter;

    const response = await pageResponse({
      router,
      responseHeaders: new Headers(),
      signal: visitor.signal,
      render: async () => {
        visitor.abort();
        return '<html></html>';
      },
    });

    expect(response.status).toBe(CLIENT_GONE);
    expect(error).not.toHaveBeenCalled();
  });

  it('logs any other failure and answers 500', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { router, cleanup } = liveRouter();

    const response = await pageResponse({
      router,
      responseHeaders: new Headers(),
      signal: new AbortController().signal,
      render: () => Promise.reject(new Error('render broke')),
    });

    expect(response.status).toBe(500);
    expect(error).toHaveBeenCalledWith('Render to string error:', expect.any(Error));
    expect(cleanup).toHaveBeenCalled();
  });
});
