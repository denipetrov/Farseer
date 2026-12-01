import { Link, useRouter } from '@tanstack/react-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site';
import { PvpCharacterView } from './PvpCharacterView';
import styles from './PvpCharacterOverlay.module.css';

/** Who the overlay shows */
export interface CharacterRef {
  region: string;
  realm: string;
  name: string;
}

/**
 * A desktop (the user: the overlay there, the character's page on phones): a mouse or a
 * trackpad, whatever the window's width. By width (over 820px) a desktop window narrowed by
 * docked developer tools or a high zoom counted as a phone, and its names opened the page
 * (the user took it for the overlay gone, 2026-12-01).
 */
const DESKTOP = '(hover: hover) and (pointer: fine)';

const OverlayContext = createContext<((who: CharacterRef) => void) | null>(null);

/**
 * The PvP character over the page (the user, 2026-12-01: an overlay on desktop, the
 * character's page on phones). One for the site, in the layout: `PvpCharacterLink` opens it.
 * A modal dialog (focus kept inside, Escape closes), closed by a click outside it and on
 * any navigation; "Open page" goes to the character's page.
 */
export function PvpCharacterOverlayProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [who, setWho] = useState<CharacterRef | null>(null);
  const open = useCallback((next: CharacterRef) => setWho(next), []);
  // Any navigation closes it (PvE, "Open page", the browser's back): the overlay is not
  // kept for the page it was opened on, so coming back does not open it again
  useEffect(() => router.subscribe('onBeforeNavigate', () => setWho(null)), [router]);
  return (
    <OverlayContext.Provider value={open}>
      {children}
      {who && <Overlay who={who} onClose={() => setWho(null)} />}
    </OverlayContext.Provider>
  );
}

function Overlay({ who, onClose }: { who: CharacterRef; onClose: () => void }) {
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
          <Link
            className={styles.page}
            to="/$game/$locale/pvp/character/$region/$realm/$name"
            params={{ ...site, ...who }}
          >
            {t('pvpChar.openPage')}
            <span aria-hidden>→</span>
          </Link>
          <button type="button" className={styles.close} onClick={close}>
            <span className="sr-only">{t('pvpChar.close')}</span>
          </button>
        </div>
        <PvpCharacterView key={`${who.region}/${who.realm}/${who.name}`} {...who} heading="h2" />
      </div>
    </dialog>
  );
}

/**
 * A link to a PvP character: on desktop it opens the overlay; on a phone, or with a modifier
 * key (a new tab), it is the page's link as usual
 */
export function PvpCharacterLink({
  region,
  realm,
  name,
  children,
  ...rest
}: CharacterRef & {
  children: ReactNode;
  className?: string;
  'data-class-color'?: string;
}) {
  const site = useSite();
  const open = useContext(OverlayContext);
  const params = useMemo(() => ({ ...site, region, realm, name }), [site, region, realm, name]);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!window.matchMedia(DESKTOP).matches) return;
    e.preventDefault();
    open({ region, realm, name });
  };
  return (
    <Link
      to="/$game/$locale/pvp/character/$region/$realm/$name"
      params={params}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Link>
  );
}
