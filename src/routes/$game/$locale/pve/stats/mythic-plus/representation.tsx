import { createFileRoute } from '@tanstack/react-router';
import { PveRepresentationPage } from '@/components/pve/PveRepresentationPage';
import { validatePveRepresentationSearch } from '@/lib/pveRepresentation';

/** Which specs are played in Mythic+, and how much (`?region&dungeon&role`) */
export const Route = createFileRoute('/$game/$locale/pve/stats/mythic-plus/representation')({
  validateSearch: validatePveRepresentationSearch,
  component: function Page() {
    return <PveRepresentationPage search={Route.useSearch()} />;
  },
});
