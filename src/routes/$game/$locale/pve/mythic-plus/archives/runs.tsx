import { createFileRoute } from '@tanstack/react-router';
import { MplusRunsPage } from '@/components/pve/mythic-plus/MplusRunsPage/MplusRunsPage';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { validateMplusRunsSearch } from '@/lib/pve/mythic-plus/mplusRuns';
import { pageHead } from '@/lib/site/seo';

/** A finished season's best timed runs (`?season&region&dungeon&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/runs')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusRunsSearch(search),
    ...validateMplusArchiveSearch(search),
  }),
  head: (ctx) => pageHead(ctx, 'mplusArchiveRuns'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusRunsPage
        archive
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
