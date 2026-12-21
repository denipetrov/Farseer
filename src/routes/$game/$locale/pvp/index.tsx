import { createFileRoute } from '@tanstack/react-router';
import { LfgWidget } from '@/components/lfg/LfgWidget/LfgWidget';
import { NewsWidget } from '@/components/news/NewsWidget/NewsWidget';
import { ModeHome } from '@/components/pages/ModeHome/ModeHome';
import { PvpHomeBracket } from '@/components/pvp/PvpHomeBracket/PvpHomeBracket';
import { PvpRewardsWidget } from '@/components/seasons/RewardsWidgets/RewardsWidgets';
import { TwitchWidget } from '@/components/twitch/TwitchWidget/TwitchWidget';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
import { pageHead } from '@/lib/site/seo';

/**
 * The PvP home (the user's layout, 2026-11-26). On top (the user, 2026-12-07): News,
 * Blizzard's newest forum posts, then the live WoW streams on Twitch. Then Solo Shuffle and
 * 3v3 as medium boards, and 2v2, Blitz and RBG as small ones; each with its tier list above it
 * (2026-11-27). Then (the user, 2026-12-11): the running season's rewards in brief. Last (the
 * user, 2026-12-17): the newest PvP groups looking for players.
 */
export const Route = createFileRoute('/$game/$locale/pvp/')({
  head: (ctx) => pageHead(ctx, 'pvpHome'),
  component: () => (
    <ModeHome mode="pvp">
      <WidgetGrid>
        <NewsWidget mode="pvp" />
        <TwitchWidget />
        <PvpHomeBracket bracket="shuffle" size="medium" />
        <PvpHomeBracket bracket="3v3" size="medium" />
        <PvpHomeBracket bracket="2v2" size="small" />
        <PvpHomeBracket bracket="blitz" size="small" />
        <PvpHomeBracket bracket="rbg" size="small" />
        <PvpRewardsWidget />
        <LfgWidget type="pvp" />
      </WidgetGrid>
    </ModeHome>
  ),
});
