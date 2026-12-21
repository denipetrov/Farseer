import { createFileRoute } from '@tanstack/react-router';
import { MplusCompositionsPage } from '@/components/pve/mythic-plus/MplusCompositionsPage/MplusCompositionsPage';
import { validateMplusCompositionsSearch } from '@/lib/pve/mythic-plus/mplusCompositions';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { pageHead } from '@/lib/site/seo';

/** The most played compositions of a finished season (`?season&region&dungeon&top`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/stats/compositions')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusCompositionsSearch(search),
    ...validateMplusArchiveSearch(search),
  }),
  head: (ctx) => pageHead(ctx, 'mplusArchiveCompositions'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusCompositionsPage
        archive
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
