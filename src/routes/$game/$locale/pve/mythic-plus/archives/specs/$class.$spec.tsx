import { createFileRoute, notFound } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch, type MplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { isSpecParams } from '@/lib/site/classParams';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { mplusSpecHead } from '@/lib/site/routeHeads';

/** A finished season's spec board: `…/specs/mage/fire`, or `…/specs/mage/all` (`?season&region&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/specs/$class/$spec')({
  beforeLoad: ({ params }) => {
    if (!isSpecParams(params)) throw notFound();
  },
  validateSearch: (
    search: Record<string, unknown>,
  ): Pick<MplusBoardSearch, 'season' | 'region' | 'page'> => {
    const { region, page } = validateMplusBoardSearch(search);
    return { ...validateMplusArchiveSearch(search), region, page };
  },
  head: (ctx) => mplusSpecHead(ctx, true),
  component: function Page() {
    const { class: cls, spec } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        archive
        section={{ kind: 'specs', cls, spec }}
        search={Route.useSearch()}
        onSearch={({ season, region, page }) => void navigate({ search: { season, region, page } })}
      />
    );
  },
});
