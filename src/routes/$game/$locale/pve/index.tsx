import { useQuery } from '@/api/useQuery';
import { createFileRoute } from '@tanstack/react-router';
import { raidsQuery } from '@/api/pve';
import { LfgWidget } from '@/components/lfg/LfgWidget/LfgWidget';
import { NewsWidget } from '@/components/news/NewsWidget/NewsWidget';
import { HomeSection } from '@/components/pages/HomeSection/HomeSection';
import { ModeHome } from '@/components/pages/ModeHome/ModeHome';
import { MplusCompositionsWidget } from '@/components/pve/mythic-plus/MplusCompositionsWidget/MplusCompositionsWidget';
import { MplusTopRunsWidget } from '@/components/pve/mythic-plus/MplusTopRunsWidget/MplusTopRunsWidget';
import { PveHomeRole } from '@/components/pve/mythic-plus/PveHomeRole/PveHomeRole';
import { RaidHallWidget } from '@/components/pve/raids/RaidHallWidget/RaidHallWidget';
import { RaidRankingsGroup } from '@/components/pve/raids/RaidRankingsWidget/RaidRankingsWidget';
import {
  MplusRewardsWidget,
  RaidRewardsWidget,
} from '@/components/seasons/RewardsWidgets/RewardsWidgets';
import { TwitchWidget } from '@/components/twitch/TwitchWidget/TwitchWidget';
import { WidgetGrid } from '@/components/widgets/WidgetGrid/WidgetGrid';
import { useI18n } from '@/i18n/useI18n';
import { currentExpansionRaids } from '@/lib/pve/raids/raids';
import { useNow } from '@/lib/ui/clock';
import { pageHead } from '@/lib/site/seo';

/**
 * The PvE home, by content (the user, 2026-11-29). Mythic+: each role's tier list over its
 * top 10, two by two (the user, 2026-11-28): Melee DPS and Ranged DPS, then Healers and
 * Tanks. Raids: the newest raid's RWF Tracker, then the rankings of every raid of the current
 * expansion (the user, 2026-11-30), three, two or one a row as the width allows, a last row's
 * sharing its whole width. Above them all (the user, 2026-12-07): News, Blizzard's newest
 * forum posts, then the live WoW streams on Twitch. Each section ends its grid with its
 * rewards in brief (the user, 2026-12-11): the Mythic+ season's, the raid in progress's; and
 * last (the user, 2026-12-17) its newest groups looking for players.
 */
export const Route = createFileRoute('/$game/$locale/pve/')({
  head: (ctx) => pageHead(ctx, 'pveHome'),
  component: function PveHome() {
    const { t } = useI18n();
    const now = useNow();
    const raids = useQuery(raidsQuery()).data?.raids;
    return (
      <ModeHome mode="pve">
        <WidgetGrid>
          <NewsWidget mode="pve" />
          <TwitchWidget />
        </WidgetGrid>
        <HomeSection art="game-modes/mplus" title={t('nav.mythicPlus')}>
          <WidgetGrid>
            {/* Across the top: the season's best runs, and beside them the most played
                parties (the user, 2026-11-29) */}
            <MplusTopRunsWidget />
            <MplusCompositionsWidget region="world" size="medium" />
            <PveHomeRole role="melee" />
            <PveHomeRole role="ranged" />
            <PveHomeRole role="healer" />
            <PveHomeRole role="tank" />
            <MplusRewardsWidget />
            <LfgWidget type="mplus" />
          </WidgetGrid>
        </HomeSection>
        <HomeSection art="game-modes/raid" title={t('nav.raids')}>
          <WidgetGrid>
            <RaidHallWidget />
            <RaidRewardsWidget />
          </WidgetGrid>
          <RaidRankingsGroup raids={currentExpansionRaids(raids ?? [], new Date(now))} />
          <WidgetGrid>
            <LfgWidget type="raid" />
          </WidgetGrid>
        </HomeSection>
      </ModeHome>
    );
  },
});
