import { createFileRoute } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch } from '@/lib/mplusBoard';
import { validateArchiveSearch } from '@/lib/mplusParams';

/** A finished season's character board (`?season&region&class&spec&role&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/characters')({
  validateSearch: (search: Record<string, unknown>) => ({
    ...validateMplusBoardSearch(search),
    ...validateArchiveSearch(search),
  }),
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
