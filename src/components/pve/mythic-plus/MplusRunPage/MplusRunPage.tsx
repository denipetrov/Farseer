import { Page } from '@/components/pages/Page/Page';
import { MplusRunWidget } from '@/components/pve/mythic-plus/MplusRunWidget/MplusRunWidget';
import styles from './MplusRunPage.module.css';

/**
 * One Mythic+ run's page (the user's design, 2026-11-30): the run widget, full width. Opened
 * from a run on the boards (a character's dungeon tile).
 */
export function MplusRunPage({ runId, season }: { runId: number; season?: string }) {
  return (
    <Page className={styles.page}>
      <MplusRunWidget runId={runId} season={season} />
    </Page>
  );
}
