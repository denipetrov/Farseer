/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SOULSEEKER_API_URL?: string;
  readonly VITE_GEAR_ASSETS_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
