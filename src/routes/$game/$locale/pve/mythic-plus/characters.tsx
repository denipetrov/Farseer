import { createFileRoute } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { pageHead } from '@/lib/site/seo';

/** Every character by Mythic+ score: the current season's board (`?region&class&spec&role&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/characters')({
  validateSearch: validateMplusBoardSearch,
  head: (ctx) => pageHead(ctx, 'mplusCharacters'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
