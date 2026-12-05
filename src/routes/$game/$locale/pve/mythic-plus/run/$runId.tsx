import { createFileRoute, notFound } from '@tanstack/react-router';
import { MplusRunPage } from '@/components/pve/mythic-plus/MplusRunPage/MplusRunPage';
import { validateArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';

/** One Mythic+ run: `…/pve/mythic-plus/run/<keystone run id>?season=<slug>` */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/run/$runId')({
  beforeLoad: ({ params }) => {
    if (!/^\d{1,12}$/.test(params.runId)) throw notFound();
  },
  validateSearch: validateArchiveSearch,
  component: function Page() {
    const { runId } = Route.useParams();
    const { season } = Route.useSearch();
    return <MplusRunPage runId={Number(runId)} season={season} />;
  },
});
