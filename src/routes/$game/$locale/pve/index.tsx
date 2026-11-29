import { createFileRoute } from '@tanstack/react-router';
import { ModeHome } from '@/components/ModeHome';
import { MplusCompositionsWidget } from '@/components/pve/MplusCompositionsWidget';
import { MplusTopRunsWidget } from '@/components/pve/MplusTopRunsWidget';
import { PveHomeRole } from '@/components/pve/PveHomeRole';
import { WidgetGrid } from '@/components/widgets/WidgetGrid';

/**
 * The PvE home: each role's Mythic+ tier list over its top 10, two by two (the user,
 * 2026-11-28): Melee DPS and Ranged DPS, then Healers and Tanks.
 */
export const Route = createFileRoute('/$game/$locale/pve/')({
  component: () => (
    <ModeHome mode="pve">
      <WidgetGrid>
        {/* Across the top: the season's best runs, and beside them the most played parties
            (the user, 2026-11-29) */}
        <MplusTopRunsWidget />
        <MplusCompositionsWidget region="world" size="medium" />
        <PveHomeRole role="melee" />
        <PveHomeRole role="ranged" />
        <PveHomeRole role="healer" />
        <PveHomeRole role="tank" />
      </WidgetGrid>
    </ModeHome>
  ),
});
