import { createFileRoute } from '@tanstack/react-router';
import { PveRepresentationPage } from '@/components/pve/mythic-plus/PveRepresentationPage/PveRepresentationPage';
import { validatePveRepresentationSearch } from '@/lib/pve/mythic-plus/pveRepresentation';
import { pageHead } from '@/lib/site/seo';

/** Which specs are played in Mythic+, and how much (`?region&dungeon&role`) */
export const Route = createFileRoute('/$game/$locale/pve/stats/mythic-plus/representation')({
  validateSearch: validatePveRepresentationSearch,
  head: (ctx) => pageHead(ctx, 'mplusRepresentation'),
  component: function Page() {
    return <PveRepresentationPage search={Route.useSearch()} />;
  },
});
