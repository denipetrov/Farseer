/**
 * Runtime configuration. `/config.js` (loaded before the app) wins, so the same
 * image can be deployed anywhere; `.env.local` covers local development.
 */
interface RuntimeConfig {
  soulseekerApiUrl?: string;
  /** Where the gear renders are served from (Cloudflare R2), no trailing slash */
  gearAssetsUrl?: string;
}

declare global {
  interface Window {
    __FARSEER_CONFIG__?: RuntimeConfig;
  }
}

const runtime = typeof window !== 'undefined' ? (window.__FARSEER_CONFIG__ ?? {}) : {};

export const config = {
  soulseekerApiUrl: runtime.soulseekerApiUrl || import.meta.env.VITE_SOULSEEKER_API_URL || '',
  gearAssetsUrl: (runtime.gearAssetsUrl || import.meta.env.VITE_GEAR_ASSETS_URL || '').replace(
    /\/+$/,
    '',
  ),
};
