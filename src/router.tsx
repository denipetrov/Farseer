import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { routeTree } from './routeTree.gen';
import { createQueryClient } from './api/queryClient';
import { adoptGameData, gameDataSnapshot } from './lib/wow/gameData';

/**
 * A new router, with its own query cache: on the server one per request (no visitor's data
 * reaches another's page), in the browser one per visit.
 *
 * The SSR query integration sends the server's cache with the page and fills the browser's
 * with it before hydration, so the browser renders the same data without fetching it again.
 * The game's lists (`lib/wow/gameData.ts`) travel the same way.
 */
export function getRouter() {
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    // Let React Query own caching; loaders just prime the query cache
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    // The game's lists the page was drawn with, in use in the browser before it hydrates
    dehydrate: () => ({ gameData: gameDataSnapshot() }),
    hydrate: (dehydrated) => adoptGameData(dehydrated.gameData),
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
