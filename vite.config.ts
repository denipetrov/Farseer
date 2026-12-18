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
    // Icons are always files, never data URLs: the icon map is imported eagerly, so every
    // inlined icon (the small WebPs under 4 KB) would land in the startup chunk. Top level so
    // the server and client environments agree (else the render and hydration differ).
    build: {
      assetsInlineLimit: (file: string) =>
        file.includes('/src/assets/icons/') ? false : undefined,
    },
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              // What every page loads before it can run (the route tree, the layout, the
              // shared components: Rolldown's `$initial`) in two files, not ~140: the
              // libraries (unchanged between most deploys, so still cached) and the app.
              // Measured 2026-12-18: 157 module preloads and 47 stylesheets before the first
              // paint on the PvP home. Pages' own code stays split and lazy.
              codeSplitting: {
                groups: [
                  {
                    name: 'vendor',
                    // Not Start's own client packages: they import the app's route tree, and
                    // a group takes its modules' imports along (the whole app, measured)
                    test: (id) =>
                      /node_modules[\\/]/.test(id) && !/[\\/]@tanstack[\\/](react-)?start/.test(id),
                    tags: ['$initial'],
                    priority: 2,
                  },
                  { name: 'app', tags: ['$initial'], priority: 1 },
                ],
              },
            },
          },
        },
      },
    },
  };
});
