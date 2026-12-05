import { useId, useRef, useState, type ReactNode } from 'react';
import { HoverCard } from '@/components/ui/HoverCard/HoverCard';
import styles from './Hint.module.css';

/**
 * A mark that explains itself in a HoverCard: at once on hover or focus, and on a click
 * (for touch; it stays until clicked again or focus leaves). Used where the browser's own
 * `title` is not enough: it waits before showing, and never shows on touch.
 */
export function Hint({
  text,
  className,
  state,
  tabStop = true,
  children,
}: {
  /** What the card says; also the mark's name for screen readers */
  text: string;
  className?: string;
  /** Set as `data-state`, for the caller's styles */
  state?: string;
  /** False where a page repeats the mark too often to tab through */
  tabStop?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  const open = hover || held;

  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={className ? `${styles.hint} ${className}` : styles.hint}
        data-state={state}
        tabIndex={tabStop ? undefined : -1}
        aria-label={text}
        onClick={() => setHeld((h) => !h)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => {
          setHover(false);
          setHeld(false);
        }}
      >
        {children}
      </button>
      {open && (
        <HoverCard anchor={anchor} id={id}>
          {text}
        </HoverCard>
      )}
    </>
  );
}
