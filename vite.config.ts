import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { nitro } from 'nitro/vite';

/**
 * The server's own settings (`src/server/env.ts`) are read from its environment. Vite gives
 * the server only `VITE_*` from `.env.local`, so in development the rest is copied in here;
 * a variable already set wins. A production server reads its real environment.
 */
const SERVER_ENV_PREFIXES = ['RENDERER_CLIENT_', 'SOULSEEKER_INTERNAL_URL', 'FARSEER_'];

/** On every response (they were nginx's) */
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
};

export default defineConfig(({ command, mode }) => {
  if (command === 'serve') {
    for (const [name, value] of Object.entries(loadEnv(mode, process.cwd(), SERVER_ENV_PREFIXES))) {
      process.env[name] ??= value;
    }
  }
  return {
    plugins: [
      // Server rendering, the file routes and their code splitting. Must come before React's.
      tanstackStart(),
      // The production server (`.output/server/index.mjs`): Node, self-contained
      nitro({
        // Static files in gzip and Brotli beside the originals, sent to browsers that take
        // them (the pages themselves are compressed by `src/server/compress.ts`)
        compressPublicAssets: { gzip: true, brotli: true },
        routeRules: {
          '/**': { headers: SECURITY_HEADERS },
          // Vite's hashed build output never changes under its name
          '/assets/**': {
            headers: {
              ...SECURITY_HEADERS,
              'cache-control': 'public, max-age=31536000, immutable',
            },
          },
        },
      }),
      react(),
    ],
    resolve: {
      // Root-relative, not an absolute path: on Windows an absolute path can differ in
      // drive-letter case from the root, and Vite then loads the same module twice
      // (two React contexts, "must be used within Provider" errors).
      alias: { '@': '/src' },
    },
    server: { port: 5173 },
  };
});
