import { createFileRoute } from '@tanstack/react-router';
import { LfgPage } from '@/components/lfg/LfgPage/LfgPage';
import { validateLfgSearch } from '@/lib/lfg/lfg';
import { pageHead } from '@/lib/site/seo';

/** Looking for group: the open PvP listings (`?type&region&role&class&spec&…&page`) */
export const Route = createFileRoute('/$game/$locale/pvp/lfg/')({
  validateSearch: validateLfgSearch('pvp'),
  head: (ctx) => pageHead(ctx, 'pvpLfg'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <LfgPage
        mode="pvp"
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
