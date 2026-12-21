import { createFileRoute, notFound } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch, type MplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { isClassRoleParams } from '@/lib/site/classParams';
import { validateMplusArchiveSearch } from '@/lib/pve/mythic-plus/mplusParams';
import { mplusRoleHead } from '@/lib/site/routeHeads';

/** A finished season's class in one role: `…/roles/druid/melee`, or `…/roles/druid/all` (`?season&region&page`) */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/archives/roles/$class/$role')({
  beforeLoad: ({ params }) => {
    if (!isClassRoleParams(params)) throw notFound();
  },
  validateSearch: (
    search: Record<string, unknown>,
  ): Pick<MplusBoardSearch, 'season' | 'region' | 'page'> => {
    const { region, page } = validateMplusBoardSearch(search);
    return { ...validateMplusArchiveSearch(search), region, page };
  },
  head: (ctx) => mplusRoleHead(ctx, true),
  component: function Page() {
    const { class: cls, role } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        archive
        section={{ kind: 'roles', cls, role }}
        search={Route.useSearch()}
        onSearch={({ season, region, page }) => void navigate({ search: { season, region, page } })}
      />
    );
  },
});
