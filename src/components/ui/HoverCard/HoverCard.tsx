import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import styles from './HoverCard.module.css';

const GAP = 8;

/**
 * A card shown over an element (`anchor`) while it is hovered or focused: above it, or
 * below when there is no room above, kept inside the window. It is drawn at the end of the
 * page (a portal), so a scrolling or clipping parent (the large leaderboard scrolls
 * sideways) can't cut it. Inside an open modal dialog (the PvP character overlay) it is
 * drawn in the dialog instead: a modal sits on the browser's top layer, above anything at
 * the end of the page (the user found the talent and gear cards hidden behind it). Its place is set on two custom properties, `--card-x` and
 * `--card-y`: values only known once the card and the anchor are measured.
 */
export function HoverCard({
  anchor,
  id,
  side = 'above',
  children,
}: {
  anchor: RefObject<HTMLElement | null>;
  id: string;
  /** `right`: beside the element, level with its middle (the left menu's icons) */
  side?: 'above' | 'right';
  children: ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const c = el.getBoundingClientRect();
      if (side === 'right') {
        el.style.setProperty('--card-x', `${Math.round(a.right + GAP)}px`);
        el.style.setProperty('--card-y', `${Math.round(a.top + a.height / 2 - c.height / 2)}px`);
        el.dataset.placed = '';
        return;
      }
      const x = Math.min(
        Math.max(a.left + a.width / 2 - c.width / 2, GAP),
        window.innerWidth - c.width - GAP,
      );
      const above = a.top - c.height - GAP;
      const y = above >= GAP ? above : a.bottom + GAP;
      el.style.setProperty('--card-x', `${Math.round(x)}px`);
      el.style.setProperty('--card-y', `${Math.round(y)}px`);
      el.dataset.placed = '';
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    // Placed again whenever its size changes: a card first measured at the window's edge
    // (narrow, so tall) or before its tooltip arrives would otherwise float away from its
    // anchor (the user saw an achievement's card far above its name)
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  });

  const host = anchor.current?.closest('dialog') ?? document.body;
  return createPortal(
    <div ref={card} id={id} role="tooltip" className={styles.card}>
      {children}
    </div>,
    host,
  );
}
