import { useI18n } from '@/i18n/useI18n';
import styles from './MplusArchiveNote.module.css';

/**
 * Under the heading of every Mythic+ archive page (the user, 2026-11-29): the archive is
 * not the whole season, only its top runs. 10,000 on World, 2,000 a region.
 */
export function MplusArchiveNote() {
  const { t, locale } = useI18n();
  const num = (n: number) => n.toLocaleString(locale.htmlLang);
  return (
    <p className={styles.note}>{t('archive.mplusNote', { top: num(10000), region: num(2000) })}</p>
  );
}
