/**
 * The server's environment (SSR only). The browser never reads this: the server hands the
 * browser its public settings in the page (`config.ts`, `__root.tsx`), and the renderer's
 * credentials (`api/auth/rendererToken.ts`) never leave the server.
 *
 * Variables (deploy/helm/farseer/values.yaml):
 * - FARSEER_SITE_URL (the public address, for canonical links; default https://rankwarden.gg),
 *   FARSEER_SOULSEEKER_API_URL, FARSEER_GEAR_ASSETS_URL, FARSEER_LOGIN_ENABLED,
 *   FARSEER_GA_MEASUREMENT_ID, FARSEER_ADSENSE_CLIENT_ID, FARSEER_AD_SLOT_HOME_LEFT,
 *   FARSEER_AD_SLOT_HOME_RIGHT, FARSEER_GLADIATOR_ROW_WINS, FARSEER_GLADIATOR_ROW_RATING
 *   (`lib/pvp/pvpRank.ts`; empty = 150 and 2650): the public settings (before SSR a `/config.js` file served by nginx held them).
 * - SOULSEEKER_INTERNAL_URL: Soulseeker as the server reaches it (in the cluster, its
 *   service); empty = the public address.
 * - RENDERER_CLIENT_ID, RENDERER_CLIENT_SECRET: the renderer's own OAuth client
 *   (`client_credentials`); unset = an anonymous token, as a browser gets (development
 *   only: a production build refuses to read without them).
 * - PORT (8080 in the image), SERVER_SHUTDOWN_TIMEOUT (seconds open requests get to finish
 *   on SIGTERM, 5 by default), NODE_OPTIONS: read by Node and Nitro themselves.
 */

// Node's `process`, declared here alone: the app's types are the browser's.
declare const process: { env: Record<string, string | undefined> };

export function serverEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}
