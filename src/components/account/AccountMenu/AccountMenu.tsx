import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { logout, useAccount } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { inlineSvg } from '@/lib/assets/inlineIcons';
import { GAME_MODE_LABELS } from '@/lib/site/gameMode';
import { splitBattletag } from '@/lib/site/battletag';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import styles from './AccountMenu.module.css';

/** How long the panel stays after the pointer leaves, so it can cross the gap into it */
const CLOSE_DELAY_MS = 200;

/** The user's art in its own colours: drawn inline, as the menu's multi-colour icons */
const ACCOUNT_ICON = inlineSvg('nav/account');

interface AccountMenuProps {
  /** In the mobile drawer: the menu's items are shown open, one below the other */
  inline?: boolean;
}

/**
 * The header's account (the user, 2026-12-15): one icon (`nav/account`, the user's
 * multi-colour art, drawn as is), opening a panel on hover. Logged out, the panel holds Log in
 * with Battle.net; logged in, the full BattleTag, My characters and Log out. A click, a tap or
 * Enter opens it too (no hover on touch or keyboard); Escape, a click outside or focus leaving
 * closes it. In the mobile drawer, all of it as rows, always open.
 *
 * Favorites (the user, 2026-12-15) are its own section, logged in or not: they live in this
 * browser, not the account, so the menu is shown even while login is off
 * (`config.loginEnabled`), then with Favorites alone.
 */
export function AccountMenu({ inline }: AccountMenuProps) {
  const { t } = useI18n();
  const site = useSite();
  const { enabled, loggedIn, battletag } = useAccount();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const panelId = useId();

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const show = () => {
    cancelClose();
    setOpen(true);
  };
  const hideSoon = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  useEffect(() => cancelClose, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const tag = splitBattletag(battletag ?? '');
  const name = battletag ? (
    <span className={styles.tag}>
      <span className={styles.name}>{tag.name}</span>
      {tag.number && <span className={styles.number}>{tag.number}</span>}
    </span>
  ) : (
    <span className={styles.tag}>{t('account.menu')}</span>
  );

  const leave = () => {
    setLeaving(true);
    void logout(queryClient).finally(() => {
      setLeaving(false);
      setOpen(false);
    });
  };

  const close = () => setOpen(false);
  // The two Favorites pages, each with its half's art
  const favorites = (
    <div className={styles.section} role="group" aria-labelledby={`${panelId}-favorites`}>
      <span className={styles.label} id={`${panelId}-favorites`}>
        {t('favorites.menu')}
      </span>
      <Link className={styles.item} to="/$game/$locale/pvp/favorites" params={site} onClick={close}>
        <img loading="lazy" className={styles.mode} src={iconUrl('game-modes/pvp')} alt="" />
        {GAME_MODE_LABELS.pvp}
      </Link>
      <Link className={styles.item} to="/$game/$locale/pve/favorites" params={site} onClick={close}>
        <img loading="lazy" className={styles.mode} src={iconUrl('game-modes/pve')} alt="" />
        {GAME_MODE_LABELS.pve}
      </Link>
    </div>
  );

  const items = loggedIn ? (
    <>
      <Link
        className={styles.item}
        to="/$game/$locale/account"
        params={site}
        onClick={() => setOpen(false)}
      >
        {t('account.characters')}
      </Link>
      <Link
        className={styles.item}
        to="/$game/$locale/account/groups"
        params={site}
        onClick={() => setOpen(false)}
      >
        {t('account.groups')}
      </Link>
      <button type="button" className={styles.item} disabled={leaving} onClick={leave}>
        {t('account.logout')}
      </button>
    </>
  ) : null;

  if (inline) {
    return (
      <div className={styles.inline} aria-label={t('account.menu')} role="group">
        {loggedIn ? (
          <>
            {name}
            {items}
          </>
        ) : (
          enabled && <LoginButton />
        )}
        {favorites}
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={styles.wrap}
      onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && hideSoon()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={battletag ? `${t('account.menu')}: ${battletag}` : t('account.menu')}
        title={battletag ?? t('account.menu')}
        // Opens only: with a mouse, hovering opened it already, and a click must not shut it
        onClick={show}
      >
        {ACCOUNT_ICON && (
          <span
            aria-hidden
            className={styles.icon}
            // Our own file, bundled at build time: safe to insert as markup
            dangerouslySetInnerHTML={{ __html: ACCOUNT_ICON }}
          />
        )}
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          {loggedIn ? (
            <>
              {battletag && <div className={styles.panelTag}>{name}</div>}
              {favorites}
              <div className={styles.section}>{items}</div>
            </>
          ) : (
            <>
              {enabled && <LoginButton className={styles.login} />}
              {favorites}
            </>
          )}
        </div>
      )}
    </div>
  );
}
