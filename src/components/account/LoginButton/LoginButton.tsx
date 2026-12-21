import { useState } from 'react';
import { useLogin } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { cx } from '@/lib/ui/cx';
import styles from './LoginButton.module.css';

interface LoginButtonProps {
  /** Default: "Log in with Battle.net" */
  label?: MessageKey;
  /** Smaller: a notice's button */
  compact?: boolean;
  className?: string;
}

/** Starts the Battle.net login; the page is left for Soulseeker and Battle.net */
export function LoginButton({ label = 'account.loginWith', compact, className }: LoginButtonProps) {
  const { t } = useI18n();
  const login = useLogin();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={cx(styles.button, className)}
      data-compact={compact || undefined}
      aria-busy={busy || undefined}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        login().catch(() => setBusy(false));
      }}
    >
      {t(label)}
    </button>
  );
}
