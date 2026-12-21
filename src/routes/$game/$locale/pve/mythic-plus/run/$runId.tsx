import { createFileRoute, notFound } from '@tanstack/react-router';
import { mplusRunQuery } from '@/api/pve';
import { lookupMissing } from '@/lib/site/missingPage';
import { MplusRunPage } from '@/components/pve/mythic-plus/MplusRunPage/MplusRunPage';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { mplusRunHead } from '@/lib/site/routeHeads';

/** One Mythic+ run: `…/pve/mythic-plus/run/<keystone run id>?season=<slug>` */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/run/$runId')({
  beforeLoad: ({ params }) => {
    if (!/^\d{1,12}$/.test(params.runId)) throw notFound();
  },
  validateSearch: validateMplusArchiveSearch,
  loaderDeps: ({ search }) => ({ season: search.season }),
  loader: ({ context, params, deps }) =>
    lookupMissing(context.queryClient, mplusRunQuery(Number(params.runId), deps.season)),
  head: (ctx) => mplusRunHead(ctx, ctx.match.search.season, ctx.loaderData?.missing),
  component: function Page() {
    const { runId } = Route.useParams();
    const { season } = Route.useSearch();
    return <MplusRunPage runId={Number(runId)} season={season} />;
  },
});
