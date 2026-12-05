import { createFileRoute } from '@tanstack/react-router';
import { MplusRunsPage } from '@/components/pve/mythic-plus/MplusRunsPage/MplusRunsPage';
import { validateArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { validateMplusRunsSearch } from '@/lib/pve/mythic-plus/mplusRuns';

/** A finished season's best timed runs (`?season&region&dungeon&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/runs')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusRunsSearch(search),
    ...validateArchiveSearch(search),
  }),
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
