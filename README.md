# Farseer

The World of Warcraft front end served at **https://rankwarden.gg**. It shows PvP ladders,
Mythic+ and raid rankings, characters, guilds, tier lists, statistics and Looking for
Group listings, in eight languages. Every number on it comes from the
[Soulseeker](../Soulseeker) API (`https://api.rankwarden.gg`).

| Read                                                                           | For                                                                                     |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| [Farseer Handbook](https://claude.ai/artifact/QNZMevvir5XYEnvA7K8hH2) (online) | Everyone: how the site works, its pages, configuration, deployment and operations.      |
| [docs/soulseeker.md](docs/soulseeker.md)                                       | How Farseer talks to Soulseeker: origins, tokens, the server renderer, error handling.  |
| [src/assets/README.md](src/assets/README.md)                                   | The icons, images and fonts, and the rules for adding art.                              |
| [SKILLS.md](SKILLS.md)                                                         | Agents and maintainers: conventions, traps, decisions and the current state, in detail. |
| [Soulseeker Handbook](https://claude.ai/artifact/NinpdHpweHpZmjF6N5kmxv)       | Every API endpoint with its parameters and response.                                    |

## How it works

```
browser ──► rankwarden.gg (Farseer, Node server) ──► Soulseeker, inside the cluster
   │              renders every page (SSR)               (the renderer's own client)
   └──────────► api.rankwarden.gg (Soulseeker), after the page has loaded
```

- **The server renders every page** (TanStack Start). Search engines and link previews
  get the full content; the browser then takes over (hydration).
- **The server reads Soulseeker inside the cluster** with its own OAuth client
  (`farseer-renderer`). It shares the answers between visitors for as long as each one is
  fresh, so Soulseeker sees a page's queries once, not once per visitor.
- **The browser then talks to Soulseeker directly** with an anonymous token, or the
  user's own after Battle.net login. Personal things (favourites, the account, LFG) are
  only ever read by the browser.
- **Preferences** (faction, language, game mode, ...) live in localStorage and are copied
  to a cookie, so the server renders the page the way the browser will show it.

## Stack

- React 19 and TypeScript 6. TypeScript stays on 6 until typescript-eslint supports 7.
- TanStack Start and Router: server rendering and file-based routes (`src/routes/`).
- TanStack Query: all server state.
- Nitro builds the production server (`.output/server/index.mjs`, self-contained).
- CSS Modules: one `Component.module.css` per component, with no styling library and no
  inline styles.
- Vite 8, Vitest with jsdom, ESLint and Prettier. Node 24 (`.nvmrc`).
- `@denipetrov/spirit-link`: constants shared with Soulseeker and Rankwarden. It is a
  private GitHub package, so `npm install` needs a GitHub Packages token with
  `read:packages` in `~/.npmrc`.

## Getting started

You need Node 24 and a local Soulseeker on `:3001` (see its README).

```bash
npm install
cp .env.example .env.local   # Soulseeker's address and the optional settings
npm run dev                  # http://localhost:5173
```

Keep the dev server on port **5173**: it is the only local origin Soulseeker's CORS allows.

| Command                | What it does                                                          |
| ---------------------- | --------------------------------------------------------------------- |
| `npm run dev`          | Dev server with server rendering, on http://localhost:5173            |
| `npm run check`        | Typecheck, lint, format check and unit tests: what CI runs            |
| `npm test`             | Unit tests only (`src/**/*.test.ts(x)`)                               |
| `npm run format`       | Formats every file with Prettier                                      |
| `npm run build`        | Production build into `.output/`                                      |
| `npm run docker:build` | Builds the image as `farseer:local` (reads the token from `~/.npmrc`) |
| `npm run docker:run`   | Serves that image on http://localhost:8080                            |

On Windows, run Vitest from PowerShell. From Git Bash's `/d/...` paths, Vitest can load
itself twice and report "failed to find the current suite".

If an antivirus or proxy re-signs HTTPS on your machine, point `DOCKER_EXTRA_CA` or
`NODE_EXTRA_CA_CERTS` at its root certificate before `npm run docker:build`, or `npm ci`
fails inside the image.

## Configuration

One image serves every environment. The server reads its settings from the environment
when it starts (`src/server/env.ts`) and hands the public ones to the browser inside each
page. Changing a value doesn't need a rebuild.

| Variable                                                                                                            | What it is                                                                                 |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `FARSEER_SITE_URL`                                                                                                  | The public address, for canonical links and sitemaps (default `https://rankwarden.gg`)     |
| `FARSEER_SOULSEEKER_API_URL`                                                                                        | Soulseeker's public address, which browsers call                                           |
| `SOULSEEKER_INTERNAL_URL`                                                                                           | Soulseeker as the server reaches it (in the cluster, its Service)                          |
| `RENDERER_CLIENT_ID`, `RENDERER_CLIENT_SECRET`                                                                      | The server's own Soulseeker client. A production server refuses to render data without it. |
| `FARSEER_GEAR_ASSETS_URL`                                                                                           | Where the 3D gear renders are served from (Cloudflare R2)                                  |
| `FARSEER_LOGIN_ENABLED`                                                                                             | Shows Log in with Battle.net                                                               |
| `FARSEER_GA_MEASUREMENT_ID`, `FARSEER_ADSENSE_CLIENT_ID`, `FARSEER_AD_SLOT_HOME_LEFT`, `FARSEER_AD_SLOT_HOME_RIGHT` | Google Analytics and AdSense; empty turns each off                                         |
| `FARSEER_GLADIATOR_ROW_WINS`, `FARSEER_GLADIATOR_ROW_RATING`                                                        | When a ladder row shows the Gladiator icon (default 150 wins, 2650 rating)                 |

Locally, `.env.local` sets the `VITE_*` equivalents (see `.env.example`). The dev server
also copies the server-only variables from it. In the cluster the Helm values set them
(`deploy/helm/farseer/values.yaml`).

## Deployment

Farseer follows Soulseeker's pattern: CI on every change, an image for each version tag,
and deploys run by hand.

| Workflow      | Trigger                                   | What it does                                                                                                                                                       |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ci.yml`      | pull request, push to `main` or `develop` | Typecheck, lint (no warnings allowed), format check, unit tests, build. Lints and renders the Helm chart, parses the scripts, builds the image without pushing it. |
| `release.yml` | tag `v*`                                  | Publishes `ghcr.io/denipetrov/farseer:<tag>` and `:sha-<commit>`. Never `latest`.                                                                                  |
| `deploy.yml`  | manual, input `image_tag`                 | Waits for the `production` environment's reviewer, connects to the DigitalOcean cluster, then runs `create-secrets.sh` and `deploy.sh`.                            |

```bash
git tag v0.1.0 && git push origin v0.1.0   # publishes the image
# then run the Deploy workflow with image_tag=v0.1.0
```

Farseer runs in the `farseer` namespace of the same cluster as Rankwarden and Soulseeker,
as one Helm release (`deploy/helm/farseer`):

- the Node server as uid 1000, with a read-only root filesystem and every capability
  dropped;
- 2–4 replicas under an autoscaler, with a PodDisruptionBudget;
- an HTTPRoute for `rankwarden.gg` on the cluster Gateway;
- a NetworkPolicy. Only the gateway namespace may connect in. The pods may connect out
  only to the cluster DNS, Soulseeker's Service and HTTPS on the internet, which they need
  for Raidbots' game data.

**Before the first deploy:**

1. Deploy Soulseeker with its renderer client first. Farseer's `create-secrets.sh` copies
   the client's secret from Soulseeker's Secret inside the cluster.
2. In GitHub, create a `production` environment with a required reviewer. Give it the
   secrets `DIGITALOCEAN_ACCESS_TOKEN`, `GHCR_USERNAME` and `GHCR_TOKEN`
   (`read:packages`), and the variable `DO_CLUSTER_NAME`.
3. The cluster Gateway (`public` in namespace `gateway`, listener `https`) exists: Rankwarden's
   `deploy/scripts/install-gateway.sh` creates it, with a Cloudflare Origin CA certificate.
   Point the proxied Cloudflare DNS records at the load balancer address it prints.
   The gear renders come from the R2 bucket's custom domain, `assets.rankwarden.gg`
   (`config.gearAssetsUrl`); its CORS policy must allow `https://rankwarden.gg`.
4. Soulseeker's `CORS_ORIGINS` and `OIDC_REDIRECT_URIS` must cover every hostname in
   `httpRoute.hostnames`. Today that is `https://rankwarden.gg` only.

To deploy by hand:

```bash
GHCR_USERNAME=… GHCR_TOKEN=… bash deploy/scripts/create-secrets.sh
bash deploy/scripts/deploy.sh v0.1.0
kubectl -n farseer port-forward svc/farseer 8080:80 && curl localhost:8080/healthz
```

The [handbook](https://claude.ai/artifact/QNZMevvir5XYEnvA7K8hH2) has the checks to run after a deploy, rollback, and what to do
when something fails.

## Layout

```
src/
  routes/       file routes: /<game>/<locale>/pvp/..., /pve/..., /account/...
  api/          the Soulseeker client, tokens, queries, the server's shared cache
  components/   one folder per component (Name.tsx + Name.module.css), grouped by
                area: layout/ pages/ ui/ widgets/ pvp/ pve/ character/ lfg/ ...
  lib/          plain logic (no JSX), grouped the same way
  server/       server-only code: environment, compression, sitemaps, Raidbots data
  server.tsx    the server's entry: health check, redirects, rendering
  preferences/  the visitor's preferences (localStorage and the cookie)
  i18n/         languages and the message files (8 languages)
  legal/        privacy and terms texts, per language
  styles/       palette.ts (the only hex values), tokens.css, shared button and glass styles
  assets/       icons, images and fonts (see its README)
  config.ts     the public settings, on the server and in the browser
public/         files with fixed addresses: favicons, ads.txt
deploy/
  helm/farseer  the Helm chart
  scripts/      create-secrets.sh, deploy.sh
docs/           the Soulseeker integration guide
scripts/        local tooling (docker-build.mjs)
```
