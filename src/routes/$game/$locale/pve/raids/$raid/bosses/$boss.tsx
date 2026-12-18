import type { QueryClient } from '@tanstack/react-query';
import { loadQuery } from '@/api/useQuery';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { raidsQuery } from '@/api/pve';
import { RaidBossPage } from '@/components/pve/raids/RaidBossPage/RaidBossPage';
import { validateRaidSearch } from '@/lib/pve/raids/raids';
import { raidBossHead } from '@/lib/site/routeHeads';

/** One boss's rankings: `…/pve/raids/<raid slug>/bosses/<boss slug>` (`?region&difficulty`) */
export const Route = createFileRoute('/$game/$locale/pve/raids/$raid/bosses/$boss')({
  validateSearch: validateRaidSearch,
  loader: async ({ context, params }) => {
    const raid = await catalogueRaid(context.queryClient, params.raid);
    const boss = raid.encounters.find((e) => e.slug === params.boss);
    if (!boss) throw notFound();
    return { raid, boss };
  },
  head: (ctx) => raidBossHead(ctx, ctx.loaderData),
  component: function Page() {
    const { raid, boss } = Route.useLoaderData();
    return <RaidBossPage raid={raid} boss={boss} search={Route.useSearch()} />;
  },
});

/** The raid in the catalogue (fetched once, shared with the menu), or a 404 */
async function catalogueRaid(queryClient: QueryClient, slug: string) {
  const { raids } = await loadQuery(queryClient, raidsQuery(), { ensure: true });
  const raid = raids.find((r) => r.slug === slug);
  if (!raid) throw notFound();
  return raid;
}
