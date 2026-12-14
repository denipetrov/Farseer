import { Link } from '@tanstack/react-router';
import { useLayoutEffect, useRef } from 'react';
import logoUrl from '@/assets/images/logo/rankwarden-logo.svg';
import { useI18n } from '@/i18n/useI18n';
import { useGameMode } from '@/preferences/useGameMode';
import { FactionToggle } from '@/components/layout/header/FactionToggle/FactionToggle';
import { AssetStyleToggle } from '@/components/layout/header/AssetStyleToggle/AssetStyleToggle';
import { GameModeToggle } from '@/components/layout/header/GameModeToggle/GameModeToggle';
import { LanguageSelect } from '@/components/layout/header/LanguageSelect/LanguageSelect';
import { MobileMenu } from '@/components/layout/header/MobileMenu/MobileMenu';
import { SideNav } from '@/components/layout/nav/SideNav/SideNav';
import { SearchBar } from '@/components/layout/header/SearchBar/SearchBar';
import { useAccount } from '@/api/account';
import { AccountMenu } from '@/components/account/AccountMenu/AccountMenu';
import styles from './AppHeader.module.css';
import { useSite } from '@/lib/site/site';

/**
 * Desktop: left, the logo (home of the current game mode), the language dropdown and the
 * PvP / PvE switch; centre, the search; right, the icon style and faction switches. Three
 * grid columns, the outer two equal, so the search stays centred whatever the sides hold.
 * With Battle.net login on, the account (the login icon, or the BattleTag's menu and the
 * logout icon) ends the right, after the switches. It needs more room: below 1540px the
 * search moves to a row of its own, as below 1100px without it.
 * Below 1100px the search moves to a row of its own.
 *
 * Mobile (820px and below): the menu button and the search only. Everything else is in the
 * menu's drawer, one below the other (`MobileMenu`), with the left menu once it exists.
 */
export function AppHeader() {
  const [mode] = useGameMode();
  const { t } = useI18n();
  const site = useSite();
  const account = useAccount();
  const ref = useRef<HTMLElement>(null);

  // Publish the header's height as --header-height: the sticky sidebar sits right below it
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(([entry]) => {
      root.style.setProperty(
        '--header-height',
        `${Math.round(entry!.borderBoxSize[0]!.blockSize)}px`,
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={ref} className={styles.header}>
      <div className={styles.inner} data-account={account.enabled || undefined}>
        <div className={styles.menu}>
          <MobileMenu>
            <SideNav />
          </MobileMenu>
        </div>

        <div className={styles.start}>
          {/* A plain Link keeps the router's types; the class styles the <a> it renders */}
          <Link
            className={styles.brand}
            to={`/$game/$locale/${mode}`}
            params={site}
            aria-label={t('app.home')}
          >
            <img src={logoUrl} alt="Rankwarden" />
          </Link>
          <LanguageSelect />
          <GameModeToggle />
        </div>

        <div className={styles.center}>
          <SearchBar />
        </div>

        <div className={styles.endGroup}>
          <div className={styles.end}>
            <AssetStyleToggle />
            <span className={styles.divider} aria-hidden />
            <FactionToggle />
          </div>
          {account.enabled && (
            <>
              <span className={styles.divider} aria-hidden />
              <div className={styles.account}>
                <AccountMenu />
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
