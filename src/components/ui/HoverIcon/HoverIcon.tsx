import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { HoverCard } from '@/components/ui/HoverCard/HoverCard';

/**
 * How long the pointer rests on an icon before its card opens: a pointer only crossing rows
 * of icons opens nothing, so asks Wowhead nothing (the user saw a burst of requests)
 */
const HOVER_DELAY_MS = 250;

/**
 * An icon that shows a card (`card`) while the pointer rests on it or it has focus: the gear
 * and talent icons. A picture with a name (`label`) for screen readers, reachable by Tab.
 */
export function HoverIcon({
  label,
  className,
  card,
  children,
  data,
}: {
  label: string;
  className?: string;
  /** Made only while open, so what it asks for is asked for then */
  card: () => ReactNode;
  children: ReactNode;
  /** `data-*` attributes for the caller's styles */
  data?: Record<string, string | undefined>;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  // A card waiting to open goes with the icon
  useEffect(() => cancel, []);
  return (
    <span
      ref={anchor}
      className={className}
      tabIndex={0}
      role="img"
      aria-label={label}
      aria-describedby={open ? id : undefined}
      onMouseEnter={() => {
        cancel();
        timer.current = window.setTimeout(() => setOpen(true), HOVER_DELAY_MS);
      }}
      onMouseLeave={() => {
        cancel();
        setOpen(false);
      }}
      // From the keyboard, at once: focus is deliberate
      onFocus={() => setOpen(true)}
      onBlur={() => {
        cancel();
        setOpen(false);
      }}
      {...data}
    >
      {children}
      {open && (
        <HoverCard anchor={anchor} id={id}>
          {card()}
        </HoverCard>
      )}
    </span>
  );
}
