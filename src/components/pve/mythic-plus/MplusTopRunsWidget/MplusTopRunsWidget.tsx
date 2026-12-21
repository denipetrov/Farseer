import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { mplusSeasonsQuery } from '@/api/pve';
import { WidgetFooter, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { liveSeason } from '@/lib/pve/mythic-plus/mplusBoard';
import { useSite } from '@/lib/site/site';
import { MplusRunsBoard } from '@/components/pve/mythic-plus/MplusRunsBoard/MplusRunsBoard';
import styles from '@/components/pve/mythic-plus/MplusRoleWidget/MplusRoleWidget.module.css';
import { useNow } from '@/lib/ui/clock';
import { RollText } from '@/components/ui/RollText/RollText';

/**
 * The PvE home's "Top Timed Mythic+ Runs" (the user's example, 2026-11-28): the World's top
 * five runs this season (the runs board, compact: rank, dungeon, level, the five names),
 * and a link to the full board.
 */
export function MplusTopRunsWidget() {
  const now = useNow();
  const { t } = useI18n();
  const site = useSite();
  const season = liveSeason(useQuery(mplusSeasonsQuery()).data?.seasons, 'world', new Date(now));
  return (
    <MplusRunsBoard
      size="compact"
      region="world"
      dungeons={season?.dungeons ?? []}
      label={t('runs.topTitle')}
      header={
        <WidgetHeader>
          <WidgetTitle>{t('runs.topTitle')}</WidgetTitle>
        </WidgetHeader>
      }
      footer={
        <WidgetFooter>
          <span className={styles.fullLink}>
            <Link to="/$game/$locale/pve/mythic-plus/runs" params={site}>
              <RollText>{t('widget.viewFullLeaderboard')}</RollText>
              <span aria-hidden>→</span>
            </Link>
          </span>
        </WidgetFooter>
      }
    />
  );
}
