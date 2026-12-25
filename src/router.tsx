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
    // No preloading (the user, 2026-12-25). With 'intent', hovering a link (on a phone, every
    // touch) ran the target route's loader: sweeping the mouse down a 50-row ladder started a
    // character page load (`/pvp/character` and the rest) for each name it lingered on, and
    // Soulseeker took the load. A page now loads when it is opened.
    defaultPreload: false,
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
