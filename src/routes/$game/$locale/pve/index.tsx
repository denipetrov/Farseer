import { createFileRoute } from '@tanstack/react-router';
import { HomeSection } from '@/components/HomeSection';
import { ModeHome } from '@/components/ModeHome';
import { MplusCompositionsWidget } from '@/components/pve/MplusCompositionsWidget';
import { MplusTopRunsWidget } from '@/components/pve/MplusTopRunsWidget';
import { PveHomeRole } from '@/components/pve/PveHomeRole';
import { WidgetGrid } from '@/components/widgets/WidgetGrid';
import { useI18n } from '@/i18n/useI18n';

/**
 * The PvE home, by content: the Mythic+ section (the user, 2026-11-29; raids get their own
 * when they have widgets). In it, each role's tier list over its top 10, two by two (the
 * user, 2026-11-28): Melee DPS and Ranged DPS, then Healers and Tanks.
 */
export const Route = createFileRoute('/$game/$locale/pve/')({
  component: function PveHome() {
    const { t } = useI18n();
    return (
      <ModeHome mode="pve">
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
          </WidgetGrid>
        </HomeSection>
      </ModeHome>
    );
  },
});
