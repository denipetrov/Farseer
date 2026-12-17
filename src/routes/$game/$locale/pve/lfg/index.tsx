import { createFileRoute } from '@tanstack/react-router';
import { LfgPage } from '@/components/lfg/LfgPage/LfgPage';
import { validateLfgSearch } from '@/lib/lfg/lfg';

/** Looking for group: the open PvE listings (`?type&region&role&class&spec&…&page`) */
export const Route = createFileRoute('/$game/$locale/pve/lfg/')({
  validateSearch: validateLfgSearch('pve'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <LfgPage
        mode="pve"
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
