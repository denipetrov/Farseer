# Using Soulseeker from Farseer

Farseer is the front end that Soulseeker serves; in production that is `https://rankwarden.gg`.
Soulseeker's API is at `https://api.rankwarden.gg`, or `http://localhost:3001` when you run it locally.

The [Soulseeker Handbook](https://claude.ai/artifact/NinpdHpweHpZmjF6N5kmxv) is the
reference for every endpoint, parameter and response. Soulseeker's `SKILLS.md` has the
details. This page covers only what the front end has to get right.

## Origins (CORS)

Soulseeker accepts token requests only from origins listed in its `CORS_ORIGINS`. Any
other origin gets **403 "origin not allowed"**.

| Where                            | Farseer origin                                                | Allowed by Soulseeker                       |
| -------------------------------- | ------------------------------------------------------------- | ------------------------------------------- |
| Local                            | `http://localhost:5173` (the Vite dev server; keep this port) | yes, by default                             |
| Production                       | `https://rankwarden.gg`                                       | yes                                         |
| Anything else (previews, `www.`) |                                                               | add it to Soulseeker's `CORS_ORIGINS` first |

## Tokens

Every call needs a token, except `/health*` and `/oidc/*`.

1. To get a token pair, send `POST {api}/oidc/token` with a form-encoded body:
   `grant_type=urn:soulseeker:grant-type:anonymous` and `client_id=soulseeker-web`.
2. Send `Authorization: Bearer <access_token>` on every call. The access token lasts **600 s**.
3. To renew, send `grant_type=refresh_token` with `client_id=soulseeker-web` and the
   `refresh_token`. The refresh token **rotates on every use**, and using an old one
   revokes the whole session. Run only one refresh at a time and share it between
   requests, so that two requests never refresh in parallel.
4. Logout is `POST {api}/oidc/token/revocation`.
5. Battle.net login is authorization code with PKCE through `/oidc/auth`; the user's own
   routes (`GET /me/characters`) need the `account` scope. Soulseeker's `SKILLS.md`
   ("Battle.net login") and Swagger (`/docs`) describe its side.

| Answer                      | Front-end action                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 401 `invalid_token`         | Refresh once, then retry. If the refresh fails, start a new anonymous grant.                                       |
| 429 + `Retry-After`         | Back off. Limits are 120 per minute per session and 600 per minute per IP. Token issuance is 10 per minute per IP. |
| 503 + `Retry-After`         | Soulseeker's upstream budget is used up and nothing is cached. Show "try again shortly".                           |
| 400 `{ message, issues[] }` | Bug in our query parameters. `issues` lists each bad field.                                                        |

## Conventions that shape the UI

- **Regions.** PvP boards accept `us eu kr tw world`. The PvP character page accepts `us eu kr tw`. PvE characters and guilds also accept `cn`. Mythic+ and raid boards default to `world`.
- **Slugs.** Class and spec are lowercase letters only (`deathknight`, `beastmastery`), and a spec always comes with its class. Raids, seasons and dungeons use Raider.io slugs, and `current` is a valid value.
- **Paging.** Send `page` (starts at 1) and `pageSize` (default 50, max 100). Answers include `total` and `totalPages`.
- **Stale data.** Character and guild pages may answer with `"stale": true`. Show it, don't hide it.
- **Shares differ by endpoint.** PvP `share` is 0–1. PvE `percent` and `rolePercent` are 0–100.
- **`isFullyCovered: false`** on the Mythic+ leaderboard means the score is a partial sum. Flag it in the UI.
- **`forceRefresh=true`** on character and guild pages works at most once every 5 minutes per character or guild.
- **`profileStatus`** on ladder rows, alts, favourites, search results and the user's characters: `missing` or `unparseable` means Blizzard has no usable profile. Show the name greyed out, with a hint, and don't link to its page.

## Swagger

When you run Soulseeker locally, `http://localhost:3001/docs` lists every route, generated from the same schemas that validate requests.

## How Farseer implements it

- [`src/api/auth/tokenManager.ts`](../src/api/auth/tokenManager.ts) gets, stores and renews tokens.
  - Tokens are stored in localStorage under `farseer:auth`, so a reload doesn't spend a new anonymous grant.
  - It renews 30 s before the token expires.
  - Within a tab, concurrent callers share one renewal. Across tabs, renewals take turns under a Web Lock, and a tab uses a token another tab already stored instead of refreshing again.
  - When the refresh grant answers `400 invalid_grant`, it first adopts tokens another tab stored meanwhile (a refresh token is good for one use). Without them, it starts a new anonymous session.
- [`src/api/client.ts`](../src/api/client.ts) adds `Authorization: Bearer …` to every request. On a 401, it renews the token and retries once. It doesn't retry `insufficient_scope`, because a new token won't fix that.
- [`src/api/queryClient.ts`](../src/api/queryClient.ts) retries network failures and 5xx twice. It retries 429 and 503 once, and only when `Retry-After` is 15 s or less; past that the page shows its error. It never retries other 4xx.
- Use `api.get<T>(path, params, signal)` from `@/api` inside query functions. Pass React Query's `signal` so that cancelled queries abort their request.

## The server renderer (SSR)

The Farseer server renders every page before the browser gets it, so it calls Soulseeker
too. It does not use the browser's flow.

- **Its own client.** It uses `farseer-renderer` with `client_credentials`, sending the
  secret with HTTP Basic. One token serves the whole server process, and renewals are
  single-flight ([`src/api/auth/rendererToken.ts`](../src/api/auth/rendererToken.ts)).
  Soulseeker gives this client a higher rate limit (3,000 per minute) than a visitor gets.
- **Inside the cluster.** It calls Soulseeker's Service (`SOULSEEKER_INTERNAL_URL`), not
  the public address. Soulseeker's NetworkPolicy admits the `farseer` namespace on port 3001.
- **Never personal.** A page is rendered as an anonymous visitor would see it. Queries for
  the account, favourites or the viewer's LFG standing are marked `meta.ssr: false`, and
  only the browser reads them, with the visitor's own token.
- **Shared answers.** The server keeps each answer for its query's `staleTime` and hands it
  to every request that asks ([`src/api/sharedQueryCache.ts`](../src/api/sharedQueryCache.ts)).
  When Soulseeker fails, the last good answer is served for a while longer.
- **Bounded waits.** A page waits at most 4 s for each query (`SERVER_WAIT_MS`). A query
  that is still late is left for the browser to finish.
- **Development.** Without `RENDERER_CLIENT_ID` and `RENDERER_CLIENT_SECRET`, the dev server
  uses an anonymous token, sent with `Origin: http://localhost:5173`. A production build
  refuses to read without the client. Every page then renders without data, and each read
  fails with an error that names the missing variables.

When Soulseeker rotates the renderer's secret, run Farseer's `create-secrets.sh` and
`deploy.sh` again. The [Farseer Handbook](https://claude.ai/artifact/QNZMevvir5XYEnvA7K8hH2#rotate) has the steps.
