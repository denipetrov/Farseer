import { useEffect } from 'react';
import buttonStyles from '@/styles/button.module.css';

/** The light's centre along a button, as a percentage of its width (0–100) */
export function lightPosition(clientX: number, left: number, width: number): number {
  if (width <= 0) return 50;
  return Math.min(100, Math.max(0, ((clientX - left) / width) * 100));
}

/**
 * Moves the shared button's hover light (button.module.css) to the cursor: one listener for
 * the whole page, so no button needs code of its own. Mounted once, in AppLayout.
 */
export function useButtonLight() {
  useEffect(() => {
    const selector = `.${buttonStyles.button}`;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
      const button = e.target.closest<HTMLElement>(selector);
      if (!button) return;
      const rect = button.getBoundingClientRect();
      button.style.setProperty(
        '--button-light-x',
        `${lightPosition(e.clientX, rect.left, rect.width).toFixed(1)}%`,
      );
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);
}
