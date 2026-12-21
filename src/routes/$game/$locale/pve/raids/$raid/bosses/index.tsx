import type { QueryClient } from '@tanstack/react-query';
import { loadQuery } from '@/api/useQuery';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { raidsQuery } from '@/api/pve';
import { RaidRankingsPage } from '@/components/pve/raids/RaidRankingsPage/RaidRankingsPage';
import { validateRaidRankingsSearch } from '@/lib/pve/raids/raids';
import { raidHead } from '@/lib/site/routeHeads';

/** A raid's guild rankings: `…/pve/raids/<raid slug>/bosses` (`?region&difficulty&page`) */
export const Route = createFileRoute('/$game/$locale/pve/raids/$raid/bosses/')({
  validateSearch: validateRaidRankingsSearch,
  loader: ({ context, params }) => catalogueRaid(context.queryClient, params.raid),
  head: (ctx) => raidHead(ctx, 'raidRankings', ctx.loaderData),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <RaidRankingsPage
        raid={Route.useLoaderData()}
        search={Route.useSearch()}
        onPage={(page) => void navigate({ search: (s) => ({ ...s, page }) })}
      />
    );
  },
});

/** The raid in the catalogue (fetched once, shared with the menu), or a 404 */
async function catalogueRaid(queryClient: QueryClient, slug: string) {
  const { raids } = await loadQuery(queryClient, raidsQuery(), { ensure: true });
  const raid = raids.find((r) => r.slug === slug);
  if (!raid) throw notFound();
  return raid;
}
