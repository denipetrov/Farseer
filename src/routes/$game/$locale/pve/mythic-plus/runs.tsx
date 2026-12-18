import { createFileRoute } from '@tanstack/react-router';
import { MplusRunsPage } from '@/components/pve/mythic-plus/MplusRunsPage/MplusRunsPage';
import { validateMplusRunsSearch } from '@/lib/pve/mythic-plus/mplusRuns';
import { pageHead } from '@/lib/site/seo';

/** The best timed runs: the current season's board (`?region&dungeon&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/runs')({
  validateSearch: validateMplusRunsSearch,
  head: (ctx) => pageHead(ctx, 'mplusRuns'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusRunsPage
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
