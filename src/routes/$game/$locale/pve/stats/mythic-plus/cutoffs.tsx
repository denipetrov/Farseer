import { createFileRoute } from '@tanstack/react-router';
import { MplusCutoffsPage } from '@/components/pve/mythic-plus/MplusCutoffsPage/MplusCutoffsPage';
import { validateMplusCutoffsSearch } from '@/lib/pve/mythic-plus/mplusCutoffs';

/** This season's Mythic+ score cutoffs (`?region`) */
export const Route = createFileRoute('/$game/$locale/pve/stats/mythic-plus/cutoffs')({
  validateSearch: validateMplusCutoffsSearch,
  component: function Page() {
    return <MplusCutoffsPage search={Route.useSearch()} />;
  },
});
