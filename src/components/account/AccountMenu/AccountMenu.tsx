import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { logout, useAccount } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import { splitBattletag } from '@/lib/site/battletag';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import styles from './AccountMenu.module.css';

interface AccountMenuProps {
  /** In the mobile drawer: the menu's items are shown open, one below the other */
  inline?: boolean;
}

/**
 * The header's account: the login icon when logged out; once logged in, the BattleTag's
 * name, opening the full BattleTag and My characters, and beside it the logout icon. In the
 * mobile drawer, all of it as text rows. Nothing while the feature is off (`config.loginEnabled`).
 *
 * A disclosure: the button toggles the panel; Escape, a click outside or choosing an item
 * closes it.
 */
export function AccountMenu({ inline }: AccountMenuProps) {
  const { t } = useI18n();
  const site = useSite();
  const { enabled, loggedIn, battletag } = useAccount();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!enabled) return null;
  if (!loggedIn) return <LoginButton label="account.login" compact={!inline} />;

  const tag = splitBattletag(battletag ?? '');
  const leave = () => {
    setLeaving(true);
    void logout().finally(() => {
      setLeaving(false);
      setOpen(false);
    });
  };

  const characters = (
    <Link
      className={styles.item}
      to="/$game/$locale/account"
      params={site}
      onClick={() => setOpen(false)}
    >
      {t('account.characters')}
    </Link>
  );

  const name = battletag ? (
    <span className={styles.tag}>
      <span className={styles.name}>{tag.name}</span>
      {tag.number && <span className={styles.number}>{tag.number}</span>}
    </span>
  ) : (
    <span className={styles.tag}>{t('account.menu')}</span>
  );

  if (inline) {
    return (
      <div className={styles.inline} aria-label={t('account.menu')} role="group">
        {name}
        {characters}
        <button type="button" className={styles.item} disabled={leaving} onClick={leave}>
          {t('account.logout')}
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={panelId}
        title={t('account.menu')}
        onClick={() => setOpen((o) => !o)}
      >
        {/* Only the name here, to keep the header narrow: the full BattleTag heads the panel */}
        <span className={styles.tag}>
          <span className={styles.name}>{battletag ? tag.name : t('account.menu')}</span>
        </span>
        <span className={styles.chevron} aria-hidden />
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          {battletag && <div className={styles.panelTag}>{name}</div>}
          {characters}
        </div>
      )}
      <button
        type="button"
        className={styles.logout}
        aria-label={t('account.logout')}
        title={t('account.logout')}
        disabled={leaving}
        onClick={leave}
      >
        <NavGlyph icon="nav/logout" />
      </button>
    </div>
  );
}
