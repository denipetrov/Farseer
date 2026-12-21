import { createFileRoute } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { pageHead } from '@/lib/site/seo';

/** A finished season's character board (`?season&region&class&spec&role&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/characters')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusBoardSearch(search),
    ...validateMplusArchiveSearch(search),
  }),
  head: (ctx) => pageHead(ctx, 'mplusArchiveCharacters'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        archive
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
