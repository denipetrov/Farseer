import { createFileRoute } from '@tanstack/react-router';
import { MplusCompositionsPage } from '@/components/pve/mythic-plus/MplusCompositionsPage/MplusCompositionsPage';
import { validateMplusCompositionsSearch } from '@/lib/pve/mythic-plus/mplusCompositions';
import { pageHead } from '@/lib/site/seo';

/** The most played Mythic+ group compositions this season (`?region&dungeon&top`) */
export const Route = createFileRoute('/$game/$locale/pve/stats/mythic-plus/compositions')({
  validateSearch: validateMplusCompositionsSearch,
  head: (ctx) => pageHead(ctx, 'mplusCompositions'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusCompositionsPage
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
