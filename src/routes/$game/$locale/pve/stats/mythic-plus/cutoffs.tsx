import { createFileRoute } from '@tanstack/react-router';
import { MplusCutoffsPage } from '@/components/pve/mythic-plus/MplusCutoffsPage/MplusCutoffsPage';
import { validateMplusCutoffsSearch } from '@/lib/pve/mythic-plus/mplusCutoffs';
import { pageHead } from '@/lib/site/seo';

/** This season's Mythic+ score cutoffs (`?region`) */
export const Route = createFileRoute('/$game/$locale/pve/stats/mythic-plus/cutoffs')({
  validateSearch: validateMplusCutoffsSearch,
  head: (ctx) => pageHead(ctx, 'mplusCutoffs'),
  component: function Page() {
    return <MplusCutoffsPage search={Route.useSearch()} />;
  },
});
