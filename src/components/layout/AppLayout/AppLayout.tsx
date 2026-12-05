import type { ReactNode } from 'react';
import { AppFooter } from '@/components/layout/AppFooter/AppFooter';
import { AppHeader } from '@/components/layout/AppHeader/AppHeader';
import { SideNav } from '@/components/layout/nav/SideNav/SideNav';
import { PvpCharacterOverlayProvider } from '@/components/character/PvpCharacterOverlay/PvpCharacterOverlay';
import { ScrollTopButton } from '@/components/layout/ScrollTopButton/ScrollTopButton';
import styles from './AppLayout.module.css';

/**
 * Every page's frame: the sticky header, then the left menu beside the page (`children`),
 * then the footer, and the back-to-top button. The PvP character overlay (desktop) opens
 * over all of it.
 */
export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <PvpCharacterOverlayProvider>
      <AppHeader />
      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarInner}>
            <SideNav />
          </div>
        </aside>
        <div className={styles.content}>{children}</div>
      </div>
      <AppFooter />
      <ScrollTopButton />
    </PvpCharacterOverlayProvider>
  );
}
