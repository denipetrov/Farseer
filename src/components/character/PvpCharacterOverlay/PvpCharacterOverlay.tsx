import { Link, useRouter } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  OverlayContext,
  OverlaySwitchContext,
  type CharacterMode,
  type CharacterRef,
  type OverlayMode,
} from '@/components/character/characterOverlayContext';
import { PveCharacterView } from '@/components/pve/character/PveCharacterView/PveCharacterView';
import { GuildView } from '@/components/pve/guild/GuildView/GuildView';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site/site';
import { PvpCharacterView } from '@/components/pvp/character/PvpCharacterView/PvpCharacterView';
import styles from './PvpCharacterOverlay.module.css';

export type { CharacterRef } from '@/components/character/characterOverlayContext';

/**
 * A character over the page (the user: an overlay on desktop, the character's page on
 * phones), its PvP side (2026-12-01) or its PvE side (2026-12-02), or a guild (2026-12-04).
 * One for the site, in the layout: `PvpCharacterLink`, `PveCharacterLink` and `GuildLink`
 * (characterLinks.tsx) open it; a name inside the guild opens its character in its place. A modal dialog (focus kept
 * inside, Escape closes), closed by a click outside it and on any navigation; "Open page"
 * goes to the side's page; the views' PvP / PvE switch flips the side in place.
 */
export function PvpCharacterOverlayProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [shown, setShown] = useState<{ who: CharacterRef; mode: OverlayMode } | null>(null);
  const open = useCallback((who: CharacterRef, mode: OverlayMode) => setShown({ who, mode }), []);
  // Any navigation closes it (the PvE page, "Open page", the browser's back): coming back
  // does not open it again
  useEffect(() => router.subscribe('onBeforeNavigate', () => setShown(null)), [router]);
  return (
    <OverlayContext.Provider value={open}>
      {children}
      {shown && (
        <Overlay
          who={shown.who}
          mode={shown.mode}
          onMode={(mode) => setShown({ who: shown.who, mode })}
          onClose={() => setShown(null)}
        />
      )}
    </OverlayContext.Provider>
  );
}

function Overlay({
  who,
  mode,
  onMode,
  onClose,
}: {
  who: CharacterRef;
  mode: OverlayMode;
  onMode: (mode: CharacterMode) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const site = useSite();
  const dialog = useRef<HTMLDialogElement>(null);
  // Leaving: it slides out to the right, then goes (the user, 2026-12-01)
  const [leaving, setLeaving] = useState(false);
  const close = () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) onClose();
    else setLeaving(true);
  };
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!el.open) el.showModal();
    // The page under it keeps still
    document.documentElement.dataset.overlay = '';
    return () => {
      // Not `close()`: its close event would close it again when React remounts the effect
      // (development's double run); a dialog taken out of the page closes anyway
      delete document.documentElement.dataset.overlay;
    };
  }, []);
  const key = `${mode}/${who.region}/${who.realm}/${who.name}`;
  return (
    <dialog
      ref={dialog}
      className={styles.overlay}
      data-leaving={leaving || undefined}
      aria-label={who.name}
      onClose={onClose}
      // Escape: the same way out as the close button, sliding away
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onAnimationEnd={(e) => leaving && e.target === e.currentTarget && onClose()}
      // A click on the backdrop (the dialog itself, outside its content) closes it
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className={styles.content}>
        <div className={styles.bar}>
          {mode === 'guild' ? (
            <Link
              className={styles.page}
              to="/$game/$locale/pve/guild/$region/$realm/$name"
              params={{ ...site, ...who }}
            >
              {t('pvpChar.openPage')}
              <span aria-hidden>→</span>
            </Link>
          ) : mode === 'pvp' ? (
            <Link
              className={styles.page}
              to="/$game/$locale/pvp/character/$region/$realm/$name"
              params={{ ...site, ...who }}
            >
              {t('pvpChar.openPage')}
              <span aria-hidden>→</span>
            </Link>
          ) : (
            <Link
              className={styles.page}
              to="/$game/$locale/pve/character/$region/$realm/$name"
              params={{ ...site, ...who }}
            >
              {t('pvpChar.openPage')}
              <span aria-hidden>→</span>
            </Link>
          )}
          <button type="button" className={styles.close} onClick={close}>
            <span className="sr-only">{t('pvpChar.close')}</span>
          </button>
        </div>
        <OverlaySwitchContext.Provider value={onMode}>
          {mode === 'guild' ? (
            <GuildView key={key} {...who} heading="h2" />
          ) : mode === 'pvp' ? (
            <PvpCharacterView key={key} {...who} heading="h2" />
          ) : (
            <PveCharacterView key={key} {...who} heading="h2" />
          )}
        </OverlaySwitchContext.Provider>
      </div>
    </dialog>
  );
}
