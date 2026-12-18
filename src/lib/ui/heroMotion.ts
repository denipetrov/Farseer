/**
 * The home hero's motion (the user's choice, 2026-12-18): falling snow over the art, and the
 * warden's eyes following the cursor. The eye lights look around on their own when the cursor
 * is still and on touch screens, and they blink now and then.
 *
 * The art is shown `object-fit: cover`, so `startHeroMotion` places the art's own pixel space
 * (1200 × 1485) over it with CSS variables, and the eye lights are positioned in art pixels.
 * Everything per frame is CSS variables on the root (`--look-x`, `--look-y`, `--lid`,
 * `--glow`); the stylesheet turns them into transforms and opacity.
 *
 * Stops while the hero is off screen or the tab hidden; no snow and still eyes with
 * `prefers-reduced-motion`.
 */

/** The hero art's size and its `object-position` y (keep in step with HeroScene.module.css) */
export const ART = { width: 1200, height: 1485, positionY: 0.26 } as const;

/** Between the two eye glints, in art pixels */
export const EYES_CENTRE = { x: 597, y: 613.4 } as const;

/** Where the art's pixel space sits over a `cover`-fitted box of `width` × `height` */
export function coverPlacement(width: number, height: number) {
  const scale = Math.max(width / ART.width, height / ART.height);
  return {
    scale,
    x: (width - ART.width * scale) / 2,
    y: (height - ART.height * scale) * ART.positionY,
  };
}

/** The cursor's distance (screen px) at which the eyes look fully towards it */
const FULL_LOOK_PX = 260;

/** Where to look, each axis -1…1, for a cursor `dx`, `dy` screen px from the eyes */
export function lookTarget(dx: number, dy: number): { x: number; y: number } {
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { x: 0, y: 0 };
  const k = Math.min(1, dist / FULL_LOOK_PX);
  return { x: (dx / dist) * k, y: (dy / dist) * k };
}

/** How long a blink takes, ms */
export const BLINK_MS = 140;

/** How open the eyes are (1 open, 0 shut), `t` ms into a blink */
export function blinkLid(t: number): number {
  if (t <= 0 || t >= BLINK_MS) return 1;
  return Math.abs(t - BLINK_MS / 2) / (BLINK_MS / 2);
}

/** How near the cursor must be (screen px) for the eyes to start brightening */
const GLOW_REACH_PX = 700;

/** Pointer idle this long (ms) → the eyes look around on their own */
const POINTER_IDLE_MS = 4000;

/** One flake per this many square px of hero */
const PX_PER_FLAKE = 5500;

interface Flake {
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number;
  sway: number;
  phase: number;
  freq: number;
}

/** A soft round flake, drawn once and stamped for every flake */
function flakeSprite(): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 32;
  const ctx = sprite.getContext('2d')!;
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(235,242,255,0.85)');
  grad.addColorStop(1, 'rgba(220,232,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return sprite;
}

/** A flake at a random depth: nearer ones are bigger, brighter, faster and sway more */
function newFlake(width: number, height: number, anywhere: boolean): Flake {
  const depth = Math.random() ** 1.6; // most flakes far away
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -10,
    r: 1.2 + depth * 4.2,
    alpha: 0.35 + depth * 0.55,
    speed: 10 + depth * 38,
    sway: 6 + depth * 14,
    phase: Math.random() * Math.PI * 2,
    freq: 0.25 + Math.random() * 0.5,
  };
}

/**
 * Runs the hero's motion: `root` gets the CSS variables, `canvas` the snow. Returns a cleanup
 * that stops everything.
 */
export function startHeroMotion(root: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  const sprite = flakeSprite();
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, at: -Infinity };
  const look = { x: 0, y: 0 };
  const idle = { x: 0, y: 0, next: 0 };
  let place = coverPlacement(1, 1);
  let width = 0;
  let height = 0;
  const flakes: Flake[] = [];
  let near = 0;
  let blinkAt = performance.now() + 3000 + Math.random() * 4000;
  let onScreen = true;
  let raf = 0;
  let last = 0;

  const set = (name: string, value: number, unit = '') =>
    root.style.setProperty(name, `${value.toFixed(3)}${unit}`);

  const layout = () => {
    width = root.clientWidth;
    height = root.clientHeight;
    place = coverPlacement(width, height);
    set('--hero-scale', place.scale);
    set('--hero-x', place.x, 'px');
    set('--hero-y', place.y, 'px');
    root.dataset.ready = '';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((width * height) / PX_PER_FLAKE);
    while (flakes.length < count) flakes.push(newFlake(width, height, true));
    flakes.length = count;
  };

  /** The resting state: eyes ahead and open, no snow */
  const still = () => {
    ctx?.clearRect(0, 0, width, height);
    set('--look-x', 0);
    set('--look-y', 0);
    set('--lid', 1);
    set('--glow', 0.3);
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += f.freq * dt * Math.PI * 2;
        if (f.y - f.r > height) Object.assign(f, newFlake(width, height, false));
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, f.x + Math.sin(f.phase) * f.sway - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
      ctx.globalAlpha = 1;
    }

    const rect = root.getBoundingClientRect();
    const dx = pointer.x - (rect.left + place.x + EYES_CENTRE.x * place.scale);
    const dy = pointer.y - (rect.top + place.y + EYES_CENTRE.y * place.scale);
    const following = now - pointer.at < POINTER_IDLE_MS;

    let target: { x: number; y: number };
    if (following) {
      target = lookTarget(dx, dy);
    } else {
      if (now > idle.next) {
        idle.x = Math.random() * 2 - 1;
        idle.y = Math.random() * 1.2 - 0.6;
        idle.next = now + 1800 + Math.random() * 2600;
      }
      target = idle;
    }
    const ease = 1 - Math.exp(-dt * (following ? 9 : 3));
    look.x += (target.x - look.x) * ease;
    look.y += (target.y - look.y) * ease;

    const nearTarget = following ? Math.max(0, 1 - Math.hypot(dx, dy) / GLOW_REACH_PX) : 0;
    near += (nearTarget - near) * (1 - Math.exp(-dt * 4));
    const breath = (Math.sin(now / 1400) + 1) / 2;

    const t = now - blinkAt;
    if (t >= BLINK_MS) blinkAt = now + 4000 + Math.random() * 5000;

    set('--look-x', look.x);
    set('--look-y', look.y);
    set('--lid', blinkLid(t));
    set('--glow', breath * 0.25 + near * 0.75);
  };

  const update = () => {
    const run = onScreen && !document.hidden && !reducedQuery.matches;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (reducedQuery.matches) still();
  };

  const onPointer = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.at = performance.now();
  };

  const resize = new ResizeObserver(() => {
    layout();
    if (!raf) update();
  });
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    update();
  });
  resize.observe(root);
  visibility.observe(root);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  document.addEventListener('visibilitychange', update);
  reducedQuery.addEventListener('change', update);
  layout();
  update();

  return () => {
    cancelAnimationFrame(raf);
    resize.disconnect();
    visibility.disconnect();
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onPointer);
    document.removeEventListener('visibilitychange', update);
    reducedQuery.removeEventListener('change', update);
  };
}
