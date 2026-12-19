import { useEffect, useState, type RefObject } from 'react';

/** How far below the screen counts as near: the data is there before it is scrolled to */
const MARGIN = '600px';

/**
 * Whether an element has come near the screen, for widgets far down a page that wait with
 * their requests (`enabled`). Always true on the server, so its HTML holds every widget's
 * data; the browser then has it from the page, and asks nothing more.
 */
export function useNearScreen(ref: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(import.meta.env.SSR);
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [near, ref]);
  return near;
}
