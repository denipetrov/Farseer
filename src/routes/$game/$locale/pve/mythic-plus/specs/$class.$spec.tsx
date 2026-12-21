import { createFileRoute, notFound } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch, type MplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { isSpecParams } from '@/lib/site/classParams';
import { mplusSpecHead } from '@/lib/site/routeHeads';

/**
 * One spec's Mythic+ board, the current season's: `…/specs/mage/fire`, or the whole class
 * `…/specs/mage/all` (Soulseeker's slugs). The All Characters page with its filter in the
 * path (`?region&page` in the query).
 */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/specs/$class/$spec')({
  beforeLoad: ({ params }) => {
    if (!isSpecParams(params)) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>): Pick<MplusBoardSearch, 'region' | 'page'> => {
    const { region, page } = validateMplusBoardSearch(search);
    return { region, page };
  },
  head: (ctx) => mplusSpecHead(ctx),
  component: function Page() {
    const { class: cls, spec } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        section={{ kind: 'specs', cls, spec }}
        search={Route.useSearch()}
        onSearch={({ region, page }) => void navigate({ search: { region, page } })}
      />
    );
  },
});
