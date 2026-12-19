import { useLocation } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SideNav } from '@/components/layout/nav/SideNav/SideNav';
import { RailContext } from '@/components/layout/nav/railContext';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { useI18n } from '@/i18n/useI18n';
import { useMediaQuery } from '@/lib/ui/useMediaQuery';
import styles from './SideBar.module.css';

/** Smaller desktop windows; the same range as in SideBar.module.css and SideNav.module.css */
const COMPACT = '(min-width: 821px) and (max-width: 1599px)';

/**
 * The left menu's column on desktop. From 1600px it is the full menu beside the page. Below
 * that (the user, 2026-12-19) it is a rail of the top rows' icons, and the full menu opens
 * over the page as glass: from its button, or from a section's icon, which opens that
 * section too. Opening a page, Escape, or a click or focus outside closes it.
 *
 * The rail is drawn by CSS alone, so the server's page already has it.
 */
export function SideBar() {
  const { t } = useI18n();
  const compact = useMediaQuery(COMPACT);
  const pathname = useLocation({ select: (l) => l.pathname });
  // The page it was opened on: any other page closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const expanded = compact && openOn === pathname;
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const expand = useCallback(() => setOpenOn(pathname), [pathname]);
  const rail = useMemo(
    () => ({ collapsed: compact && !expanded, expand }),
    [compact, expanded, expand],
  );

  useEffect(() => {
    if (!expanded) return;
    const outside = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded]);

  const label = t(expanded ? 'nav.collapse' : 'nav.expand');
  return (
    <aside className={styles.sidebar} data-rail={expanded ? 'expanded' : 'collapsed'}>
      <div ref={panel} className={styles.panel}>
        <div className={styles.top}>
          <button
            ref={button}
            className={styles.toggle}
            type="button"
            aria-expanded={expanded}
            aria-label={label}
            title={expanded ? undefined : label}
            onClick={() => setOpenOn(expanded ? null : pathname)}
          >
            <span className={styles.arrow} aria-hidden>
              <NavGlyph icon="nav/page-last" size="sm" />
            </span>
            <span className={styles.label}>{label}</span>
          </button>
        </div>
        <RailContext value={rail}>
          <SideNav />
        </RailContext>
      </div>
    </aside>
  );
}
