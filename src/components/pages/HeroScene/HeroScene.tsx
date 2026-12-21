import { useEffect, useRef } from 'react';
import heroUrl from '@/assets/images/backgrounds/home-hero.webp';
import eyesPatchUrl from '@/assets/images/backgrounds/home-hero-eyes.webp';
import { startHeroMotion } from '@/lib/ui/heroMotion';
import styles from './HeroScene.module.css';

/**
 * The home hero's background (the user's design, 2026-11-28; motion 2026-12-18): their art
 * (`images/backgrounds/home-hero.webp`, as given) dimmed and faded out in CSS, with falling
 * snow, and the warden's eyes following the cursor (`heroMotion.ts`).
 *
 * The eyes: a small patch of the visor with the art's own glints painted out
 * (`home-hero-eyes.webp`, over the same spot) and two drawn glints in their place. Those sit
 * above the dimming, so they glow in the dark. Until the script places them (and without it)
 * the art's own eyes show.
 */
export function HeroScene() {
  const root = useRef<HTMLDivElement>(null);
  const snow = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!root.current || !snow.current) return;
    return startHeroMotion(root.current, snow.current);
  }, []);

  const eyes = (
    <>
      <span className={`${styles.eye} ${styles.eyeLeft}`}>
        <span className={styles.halo} />
        <span className={styles.glint} />
      </span>
      <span className={`${styles.eye} ${styles.eyeRight}`}>
        <span className={styles.halo} />
        <span className={styles.glint} />
      </span>
    </>
  );

  return (
    <div ref={root} className={styles.root} aria-hidden>
      <div className={styles.scene}>
        <img
          className={styles.art}
          src={heroUrl}
          alt=""
          draggable={false}
          // The page's largest image (its LCP): fetched ahead of the rest
          fetchPriority="high"
        />
        <div className={styles.frame}>
          <img
            className={styles.patch}
            src={eyesPatchUrl}
            alt=""
            draggable={false}
            loading="lazy"
          />
        </div>
        <canvas ref={snow} className={styles.snow} />
      </div>
      <div className={styles.lights}>
        <div className={styles.frame}>{eyes}</div>
      </div>
    </div>
  );
}
