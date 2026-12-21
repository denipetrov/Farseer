import { useNumber } from '@/lib/ui/useNumber';
import { useI18n } from '@/i18n/useI18n';
import { siteValues } from '@/lib/site/siteValues';
import styles from './MplusArchiveNote.module.css';

/**
 * Under the heading of every Mythic+ archive page (the user, 2026-11-29): the archive is
 * not the whole season, only its top runs. How many: Soulseeker's (`siteValues`).
 */
export function MplusArchiveNote() {
  const { t } = useI18n();
  const num = useNumber();
  const { world, region } = siteValues().mplusArchive;
  return (
    <p className={styles.note}>
      {t('archive.mplusNote', { top: num(world), region: num(region) })}
    </p>
  );
}
