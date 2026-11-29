/**
 * The Mythic+ Stats placeholder pages, shared by the current season and the archives
 * (`/pve/mythic-plus/archives/stats/…`): the same title and icon, with "Archives" in the
 * subtitle on an archived one.
 */
import { ComingSoonPage } from '@/components/ComingSoonPage';
import { PVE_ICONS } from '@/components/nav/pveNav';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';

interface Section {
  /** An archived season's page */
  archive?: boolean;
}

/** "Mythic+ · Archives · Specs": where the page sits in the menu */
function useTrail(archive: boolean | undefined, ...keys: MessageKey[]) {
  const { t } = useI18n();
  return [
    t('nav.mythicPlus'),
    ...(archive ? [t('nav.archives')] : []),
    ...keys.map((k) => t(k)),
  ].join(' · ');
}

const STATS = {
  cutoffs: { title: 'nav.cutoffs', icon: PVE_ICONS.cutoffs },
} as const;

/** Cutoffs, for the current season or an archived one */
export function MplusStatsPage({ stat, archive }: Section & { stat: keyof typeof STATS }) {
  const { t } = useI18n();
  const trail = useTrail(archive, 'nav.stats');
  return <ComingSoonPage title={t(STATS[stat].title)} subtitle={trail} icon={STATS[stat].icon} />;
}
