import { createFileRoute } from '@tanstack/react-router';
import { MplusCutoffsPage } from '@/components/pve/mythic-plus/MplusCutoffsPage/MplusCutoffsPage';
import { validateMplusCutoffsSearch } from '@/lib/pve/mythic-plus/mplusCutoffs';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { pageHead } from '@/lib/site/seo';

/** A finished season's score cutoffs (`?season&region`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/stats/cutoffs')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusCutoffsSearch(search),
    ...validateMplusArchiveSearch(search),
  }),
  head: (ctx) => pageHead(ctx, 'mplusArchiveCutoffs'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusCutoffsPage
        archive
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
