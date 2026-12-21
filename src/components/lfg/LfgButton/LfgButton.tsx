import type { ComponentProps } from 'react';
import { lfgButtonClass, type LfgButtonTone } from './lfgButtonClass';

/**
 * An LFG action (create, join, approve, reject, remove), as the login button: an outlined
 * button, the accent for the main action, the danger colour for one that removes.
 */
export function LfgButton({
  tone = 'primary',
  icon = false,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & { tone?: LfgButtonTone; icon?: boolean }) {
  return <button type={type} className={lfgButtonClass(tone, className, icon)} {...props} />;
}
