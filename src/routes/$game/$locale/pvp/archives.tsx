import { createFileRoute } from '@tanstack/react-router';
import { ArchivesPage } from '@/components/pvp/ArchivesPage/ArchivesPage';
import { validatePvpArchiveSearch } from '@/lib/pvp/archive';
import { pageHead } from '@/lib/site/seo';

/** PvP Archives: a finished season's ladder (`?season&bracket&role&region&page`) */
export const Route = createFileRoute('/$game/$locale/pvp/archives')({
  validateSearch: validatePvpArchiveSearch,
  head: (ctx) => pageHead(ctx, 'pvpArchives'),
  component: function Page() {
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    return <ArchivesPage search={search} onSearch={(next) => void navigate({ search: next })} />;
  },
});
