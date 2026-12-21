import { createFileRoute } from '@tanstack/react-router';
import { HeroTalentsPage } from '@/components/pvp/HeroTalentsPage/HeroTalentsPage';
import { validateHeroTalentStatsSearch } from '@/lib/pvp/heroTalentStats';
import { pageHead } from '@/lib/site/seo';

/** PvP Stats → Hero Talents (`?bracket&region&top&class&spec&role`) */
export const Route = createFileRoute('/$game/$locale/pvp/stats/hero-talents')({
  validateSearch: validateHeroTalentStatsSearch,
  head: (ctx) => pageHead(ctx, 'pvpHeroTalents'),
  component: function Page() {
    return <HeroTalentsPage search={Route.useSearch()} />;
  },
});
