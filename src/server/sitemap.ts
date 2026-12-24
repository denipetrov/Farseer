/**
 * `/robots.txt`, `/sitemap.xml` and `/sitemaps/<game>/<lang>/<kind>.xml` (text built by
 * `lib/site/sitemap.ts`). The data they list (raids, the top of the boards) is read through
 * the shared cache with the renderer's client, at most once per `TTL_MS` per sitemap; a
 * source that fails is left out rather than failing the whole sitemap.
 */
import { QueryClient } from '@tanstack/react-query';
import { mplusLeaderboardQuery, raidBoardQuery, raidsQuery } from '@/api/pve';
import { currentPvpSeason, leaderboardQuery, PVP_BRACKETS, pvpSeasonsQuery } from '@/api/pvp';
import { loadQuery } from '@/api/useQuery';
import { raidOpens } from '@/lib/pve/raids/raids';
import { profileGone } from '@/lib/pvp/profileStatus';
import { loadGameData } from '@/lib/wow/gameData';
import {
  pagePaths,
  parseSitemapPath,
  profilePath,
  robotsTxt,
  sitemapIndex,
  urlset,
  type SitemapProfile,
  type SitemapRaid,
} from '@/lib/site/sitemap';

/** How long a built sitemap is served before it is built again */
const TTL_MS = 6 * 60 * 60_000;
/** Board pages of 50 read per board for the profiles: the top 100 */
const PROFILE_PAGES = [1, 2];

const built = new Map<string, { at: number; paths: Promise<string[]> }>();

/** A sitemap's paths (the same in every language), from memory while fresh (a failure is not kept) */
function cached(key: string, build: () => Promise<string[]>): Promise<string[]> {
  const hit = built.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.paths;
  const paths = build();
  built.set(key, { at: Date.now(), paths });
  paths.catch(() => built.delete(key));
  return paths;
}

const settled = async <T>(work: Promise<T[]>[]): Promise<T[]> =>
  (await Promise.allSettled(work)).flatMap((r) => (r.status === 'fulfilled' ? r.value : []));

async function raids(queryClient: QueryClient): Promise<SitemapRaid[]> {
  const { raids } = await loadQuery(queryClient, raidsQuery(), { ensure: true });
  // A raid not yet open has an empty page: Google crawls it and leaves it out (2026-12-24)
  const now = new Date();
  return raids
    .filter((r) => raidOpens(r, now) === null)
    .map((r) => ({ slug: r.slug, bosses: r.encounters.map((e) => e.slug) }));
}

async function pvpProfiles(queryClient: QueryClient): Promise<SitemapProfile[]> {
  const { seasons } = await loadQuery(queryClient, pvpSeasonsQuery());
  const seasonId = currentPvpSeason(seasons)?.seasonId;
  if (seasonId == null) return [];
  return settled(
    PVP_BRACKETS.flatMap((bracket) =>
      PROFILE_PAGES.map(async (page) => {
        const board = await loadQuery(
          queryClient,
          leaderboardQuery({ region: 'world', seasonId, bracket, page }),
        );
        // A character whose profile is gone answers 404: never list it (2026-12-24)
        return board.entries.flatMap((e) =>
          e.characterName && e.realmSlug && !profileGone(e.profileStatus)
            ? [
                {
                  kind: 'pvp/character' as const,
                  region: e.region,
                  realm: e.realmSlug,
                  name: e.characterName,
                },
              ]
            : [],
        );
      }),
    ),
  );
}

async function pveProfiles(queryClient: QueryClient): Promise<SitemapProfile[]> {
  const characters = PROFILE_PAGES.map(async (page): Promise<SitemapProfile[]> => {
    const board = await loadQuery(queryClient, mplusLeaderboardQuery({ page }));
    return board.entries.map((e) => ({
      kind: 'pve/character' as const,
      region: e.region,
      realm: e.realmSlug,
      name: e.characterName,
    }));
  });
  const guilds = loadQuery(queryClient, raidBoardQuery({ raidSlug: 'current' })).then(
    (board): SitemapProfile[] =>
      board.guilds.flatMap(({ guild: g }) =>
        g.name && g.realmSlug && g.region
          ? [{ kind: 'pve/guild' as const, region: g.region, realm: g.realmSlug, name: g.name }]
          : [],
      ),
  );
  return settled([...characters, guilds]);
}

/** Every profile once (a character on several boards is listed once) */
async function profilePaths(queryClient: QueryClient): Promise<string[]> {
  // One side's season or boards failing leaves the other's
  const all = await settled([pvpProfiles(queryClient), pveProfiles(queryClient)]);
  return [...new Set(all.map(profilePath))];
}

const xml = (body: string) =>
  new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });

/** The answer for robots and sitemap addresses; undefined for any other */
export async function sitemapResponse(pathname: string): Promise<Response | undefined> {
  if (pathname === '/robots.txt') {
    return new Response(robotsTxt(), {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    });
  }
  if (pathname === '/sitemap.xml') return xml(sitemapIndex());
  const parts = parseSitemapPath(pathname);
  if (!parts) return undefined;
  const { game, lang, kind } = parts;
  const queryClient = new QueryClient();
  // The class and spec tables come from Soulseeker's lists (the built-in ones until read)
  await loadGameData(queryClient);
  const paths = await cached(kind, async () =>
    kind === 'pages'
      ? pagePaths(await raids(queryClient).catch(() => []))
      : profilePaths(queryClient),
  );
  return xml(urlset(game, lang, paths));
}
