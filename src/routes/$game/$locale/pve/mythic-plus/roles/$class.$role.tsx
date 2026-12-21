import { createFileRoute, notFound } from '@tanstack/react-router';
import { MplusCharactersPage } from '@/components/pve/mythic-plus/MplusCharactersPage/MplusCharactersPage';
import { validateMplusBoardSearch, type MplusBoardSearch } from '@/lib/pve/mythic-plus/mplusBoard';
import { isClassRoleParams } from '@/lib/site/classParams';
import { mplusRoleHead } from '@/lib/site/routeHeads';

/**
 * One class in one role on the Mythic+ board, the current season's: `…/roles/druid/melee`
 * (`tank`, `healer`, `melee` or `ranged`, one the class plays), or the whole class
 * `…/roles/druid/all`. The All Characters page with its filter in the path.
 */
export const Route = createFileRoute('/$game/$locale/pve/mythic-plus/roles/$class/$role')({
  beforeLoad: ({ params }) => {
    if (!isClassRoleParams(params)) throw notFound();
  },
  validateSearch: (search: Record<string, unknown>): Pick<MplusBoardSearch, 'region' | 'page'> => {
    const { region, page } = validateMplusBoardSearch(search);
    return { region, page };
  },
  head: (ctx) => mplusRoleHead(ctx),
  component: function Page() {
    const { class: cls, role } = Route.useParams();
    const navigate = Route.useNavigate();
    return (
      <MplusCharactersPage
        section={{ kind: 'roles', cls, role }}
        search={Route.useSearch()}
        onSearch={({ region, page }) => void navigate({ search: { region, page } })}
      />
    );
  },
});
