import { cx } from '@/lib/ui/cx';
import styles from './LfgButton.module.css';

export type LfgButtonTone = 'primary' | 'plain' | 'danger' | 'success';

/**
 * The class names of an LFG action, for a Link that looks like one (LfgButton). `icon`: the
 * button shows only an icon (its name in aria-label and title), so it is square.
 */
export const lfgButtonClass = (tone: LfgButtonTone = 'primary', className?: string, icon = false) =>
  cx(styles.button, tone !== 'primary' && styles[tone], icon && styles.icon, className);
