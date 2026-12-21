/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SOULSEEKER_API_URL?: string;
  readonly VITE_GEAR_ASSETS_URL?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_LOGIN_ENABLED?: string;
  readonly VITE_GA_MEASUREMENT_ID?: string;
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_AD_SLOT_HOME_LEFT?: string;
  readonly VITE_AD_SLOT_HOME_RIGHT?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
