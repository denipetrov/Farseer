import type { QueryClient } from '@tanstack/react-query';
import { loadQuery } from '@/api/useQuery';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { raidsQuery } from '@/api/pve';
import { RaidHallOfFamePage } from '@/components/pve/raids/RaidHallOfFamePage/RaidHallOfFamePage';
import { validateRaidSearch } from '@/lib/pve/raids/raids';
import { raidHead } from '@/lib/site/routeHeads';

/** A raid's Hall of Fame: `…/pve/raids/<raid slug>/hall-of-fame` (`?region&difficulty`) */
export const Route = createFileRoute('/$game/$locale/pve/raids/$raid/hall-of-fame')({
  validateSearch: validateRaidSearch,
  loader: ({ context, params }) => catalogueRaid(context.queryClient, params.raid),
  head: (ctx) => raidHead(ctx, 'raidHallOfFame', ctx.loaderData),
  component: function Page() {
    return <RaidHallOfFamePage raid={Route.useLoaderData()} search={Route.useSearch()} />;
  },
});

/** The raid in the catalogue (fetched once, shared with the menu), or a 404 */
async function catalogueRaid(queryClient: QueryClient, slug: string) {
  const { raids } = await loadQuery(queryClient, raidsQuery(), { ensure: true });
  const raid = raids.find((r) => r.slug === slug);
  if (!raid) throw notFound();
  return raid;
}
