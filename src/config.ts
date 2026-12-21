/**
 * Runtime configuration, so the same image can be deployed anywhere; `.env.local` covers
 * local development.
 *
 * - The server reads it from its environment (`server/env.ts`).
 * - The page it renders sets `window.__FARSEER_CONFIG__` to the same values (`__root.tsx`),
 *   so the browser renders exactly what the server did.
 */
import { serverEnv } from '@/server/env';

interface RuntimeConfig {
  /** The site's public address (canonical and hreflang links), no trailing slash */
  siteUrl?: string;
  soulseekerApiUrl?: string;
  /** Where the gear renders are served from (Cloudflare R2), no trailing slash */
  gearAssetsUrl?: string;
  /** Show Log in with Battle.net (needs Soulseeker's login, SKILLS.md auth rule 8) */
  loginEnabled?: boolean;
  /** Google Analytics 4 measurement id (`G-…`); empty = no analytics */
  gaMeasurementId?: string;
  /** AdSense publisher id (`ca-pub-…`); empty = no AdSense script, no consent banner */
  adsenseClientId?: string;
  /** AdSense ad unit ids of the home page's side rails; an empty one draws no rail */
  adSlots?: { homeLeft?: string; homeRight?: string };
  /** A ladder row with an Elite rating shows as Gladiator from these (`lib/pvp/pvpRank.ts`) */
  gladiatorRow?: { wins?: number; rating?: number };
}

declare global {
  interface Window {
    __FARSEER_CONFIG__?: RuntimeConfig;
  }
}

/** A whole number from a setting; undefined when it is empty or not one */
const wholeNumber = (value: string | undefined) =>
  value && /^\d+$/.test(value) ? Number(value) : undefined;

/** On the server, from its environment; the page it renders hands the result to the browser */
function serverRuntime(): RuntimeConfig {
  const login = serverEnv('FARSEER_LOGIN_ENABLED');
  return {
    siteUrl: serverEnv('FARSEER_SITE_URL'),
    soulseekerApiUrl: serverEnv('FARSEER_SOULSEEKER_API_URL'),
    gearAssetsUrl: serverEnv('FARSEER_GEAR_ASSETS_URL'),
    loginEnabled: login === undefined ? undefined : login === 'true',
    gaMeasurementId: serverEnv('FARSEER_GA_MEASUREMENT_ID'),
    adsenseClientId: serverEnv('FARSEER_ADSENSE_CLIENT_ID'),
    adSlots: {
      homeLeft: serverEnv('FARSEER_AD_SLOT_HOME_LEFT'),
      homeRight: serverEnv('FARSEER_AD_SLOT_HOME_RIGHT'),
    },
    gladiatorRow: {
      wins: wholeNumber(serverEnv('FARSEER_GLADIATOR_ROW_WINS')),
      rating: wholeNumber(serverEnv('FARSEER_GLADIATOR_ROW_RATING')),
    },
  };
}

const runtime: RuntimeConfig = import.meta.env.SSR
  ? serverRuntime()
  : typeof window !== 'undefined'
    ? (window.__FARSEER_CONFIG__ ?? {})
    : {};

export const config = {
  siteUrl: (runtime.siteUrl || import.meta.env.VITE_SITE_URL || 'https://rankwarden.gg').replace(
    /\/+$/,
    '',
  ),
  soulseekerApiUrl: runtime.soulseekerApiUrl || import.meta.env.VITE_SOULSEEKER_API_URL || '',
  gearAssetsUrl: (runtime.gearAssetsUrl || import.meta.env.VITE_GEAR_ASSETS_URL || '').replace(
    /\/+$/,
    '',
  ),
  loginEnabled: runtime.loginEnabled ?? import.meta.env.VITE_LOGIN_ENABLED === 'true',
  gaMeasurementId: runtime.gaMeasurementId || import.meta.env.VITE_GA_MEASUREMENT_ID || '',
  adsenseClientId: runtime.adsenseClientId || import.meta.env.VITE_ADSENSE_CLIENT_ID || '',
  adSlots: {
    homeLeft: runtime.adSlots?.homeLeft || import.meta.env.VITE_AD_SLOT_HOME_LEFT || '',
    homeRight: runtime.adSlots?.homeRight || import.meta.env.VITE_AD_SLOT_HOME_RIGHT || '',
  },
  gladiatorRow: {
    wins: runtime.gladiatorRow?.wins ?? 150,
    rating: runtime.gladiatorRow?.rating ?? 2650,
  },
};
