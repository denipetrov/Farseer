import { createFileRoute } from '@tanstack/react-router';
import { PveRepresentationPage } from '@/components/pve/mythic-plus/PveRepresentationPage/PveRepresentationPage';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { validatePveRepresentationSearch } from '@/lib/pve/mythic-plus/pveRepresentation';
import { pageHead } from '@/lib/site/seo';

/** Which specs were played in a finished Mythic+ season (`?season&region&dungeon&role`) */
export const Route = createFileRoute(
  '/$game/$locale/pve/mythic-plus/archives/stats/representation',
)({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validatePveRepresentationSearch(search),
    ...validateMplusArchiveSearch(search),
  }),
  head: (ctx) => pageHead(ctx, 'mplusArchiveRepresentation'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <PveRepresentationPage
        archive
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
