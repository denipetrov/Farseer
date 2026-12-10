import { useEffect, useRef, useState } from 'react';
import {
  AnimationMixer,
  Box3,
  Clock,
  LoadingManager,
  LoopRepeat,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type AnimationAction,
  type Object3D,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import {
  boxFrame,
  dispose,
  frameBox,
  frameGear,
  frameWeapon,
  lightGearScene,
  loadGearModel,
} from '@/lib/seasons/gearScene';
import { loadMountModel, mountBox, mountClip, type MountClip } from '@/lib/seasons/mountScene';
import styles from './GearModelViewer.module.css';

/** What a model is: a set (OBJ or glTF), a mount's GLB, or a weapon's */
export type ModelKind = 'gear' | 'mount' | 'weapon';

/** The clip buttons a mount shows, in order */
const CLIPS: MountClip[] = ['stand', 'special'];

/**
 * A gear model in 3D (the user, 2026-12-09: the picture first, the model on click): their
 * wow.export OBJ (with its .mtl; its item pieces blended as their models say) or glTF as
 * exported (materials and textures untouched), on a transparent canvas,
 * lit evenly from above and the front. Drag to turn, scroll to zoom; it turns slowly by
 * itself until touched (not for people who ask for less motion). Loaded on its own (three.js
 * is large), when a model is opened.
 *
 * A mount (`kind="mount"`, the user 2026-12-10) is its animated GLB: it stands in its Stand
 * clip, and a button plays its MountSpecial; framed over both, so the special stays in view.
 * For people who ask for less motion it holds still until a clip is picked.
 *
 * A weapon (`kind="weapon"`, the user 2026-12-10) is its GLB from the same export, seen from
 * its broad side, its Stand clip playing (glows that pulse).
 */
export default function GearModelViewer({
  model,
  kind = 'gear',
}: {
  model: string;
  kind?: ModelKind;
}) {
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  // A mount's clips the model has, the one playing, and how to play another
  const [clips, setClips] = useState<MountClip[]>([]);
  const [playing, setPlaying] = useState<MountClip | null>(null);
  const play = useRef<(clip: MountClip) => void>(() => {});

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setState('loading');
    setClips([]);
    setPlaying(null);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new Scene();
    lightGearScene(scene);

    const camera = new PerspectiveCamera(30, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.autoRotate = !still;
    controls.autoRotateSpeed = 1.2;
    controls.addEventListener('start', () => (controls.autoRotate = false));

    // The canvas is sized by CSS; only its drawing buffer follows the box
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    fit();

    let gone = false;
    let root: Object3D | null = null;
    let mixer: AnimationMixer | null = null;
    const clock = new Clock();
    // A mount's frame the camera is easing to (a clip changed)
    let goal: ReturnType<typeof boxFrame> | null = null;
    const ease = (dt: number) => {
      if (!goal) return;
      const k = still ? 1 : 1 - Math.exp(-dt * 5);
      controls.target.lerp(goal.centre, k);
      const away = camera.position.clone().sub(controls.target);
      away.setLength(away.length() + (goal.reach - away.length()) * k);
      camera.position.copy(controls.target).add(away);
      controls.minDistance = Math.min(controls.minDistance, goal.distance * 0.35);
      controls.maxDistance = Math.max(controls.maxDistance, goal.distance * 2.5);
      camera.far = Math.max(camera.far, goal.distance * 10);
      camera.updateProjectionMatrix();
      if (
        controls.target.distanceTo(goal.centre) < 1e-3 &&
        Math.abs(away.length() - goal.reach) < 1e-3
      )
        goal = null;
    };

    const shown = (
      model3d: Object3D,
      frame: () => { centre: typeof controls.target; distance: number },
    ) => {
      root = model3d;
      scene.add(root);
      // Framed whole from the front, a little room around it
      const { centre, distance } = frame();
      controls.target.copy(centre);
      controls.minDistance = distance * 0.35;
      controls.maxDistance = distance * 2.5;
      setState('ready');
    };

    const loaded =
      kind === 'mount'
        ? loadMountModel(model, new LoadingManager()).then(({ root: model3d, clips: all }) => {
            if (gone) return dispose(model3d);
            const actions = new Map<MountClip, AnimationAction>();
            const found = CLIPS.flatMap((c) => {
              const clip = mountClip(all, c);
              return clip ? [[c, clip] as const] : [];
            });
            // Each clip framed on its own: the Swift Nether Drake is ~6 wide at rest, ~16
            // with its wings spread in the special; one frame for both leaves it small
            const boxes = new Map(found.map(([c, clip]) => [c, mountBox(model3d, [clip])]));
            mixer = new AnimationMixer(model3d);
            for (const [c, clip] of found)
              actions.set(c, mixer.clipAction(clip).setLoop(LoopRepeat, Infinity));
            let current: AnimationAction | null = null;
            play.current = (c) => {
              const next = actions.get(c);
              if (!next || !mixer) return;
              mixer.timeScale = 1;
              next.reset().play();
              if (current && current !== next) {
                next.crossFadeFrom(current, 0.3, false);
                // The camera eases to the clip's frame, from where it looks now
                const box = boxes.get(c);
                if (box) goal = boxFrame(camera, box, 1.2);
              }
              current = next;
              setPlaying(c);
            };
            setClips(found.map(([c]) => c));
            // The stand pose to start; held still for people who ask for less motion
            if (actions.has('stand')) {
              play.current('stand');
              if (still) {
                mixer.update(0);
                mixer.timeScale = 0;
              }
            }
            const first = boxes.get('stand') ?? mountBox(model3d, []);
            shown(model3d, () => frameBox(camera, first, 1.2));
          })
        : kind === 'weapon'
          ? loadMountModel(model, new LoadingManager()).then(({ root: model3d, clips: all }) => {
              if (gone) return dispose(model3d);
              const stand = mountClip(all, 'stand');
              if (stand && !still) {
                mixer = new AnimationMixer(model3d);
                mixer.clipAction(stand).setLoop(LoopRepeat, Infinity).play();
              }
              shown(model3d, () => frameWeapon(camera, new Box3().setFromObject(model3d)));
            })
          : loadGearModel(model, new LoadingManager()).then((model3d) => {
              if (gone) return dispose(model3d);
              shown(model3d, () => frameGear(camera, model3d));
            });
    loaded.catch(() => !gone && setState('error'));

    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const dt = clock.getDelta();
      mixer?.update(dt);
      ease(dt);
      controls.update();
      renderer.render(scene, camera);
    };
    draw();

    return () => {
      gone = true;
      play.current = () => {};
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      mixer?.stopAllAction();
      if (root) dispose(root);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [model, kind]);

  const pick = (c: MountClip) => {
    play.current(c);
  };

  return (
    <div className={styles.viewer}>
      <div ref={host} className={styles.stage} data-ready={state === 'ready' || undefined} />
      {state === 'loading' && (
        <div className={styles.status}>
          <LoadingDots />
        </div>
      )}
      {state === 'error' && (
        <p className={styles.status} role="alert">
          {t('rewards.modelError')}
        </p>
      )}
      {state === 'ready' && clips.length > 1 && (
        <div className={styles.clips} role="group" aria-label={t('rewards.animation')}>
          {clips.map((c) => (
            <button
              key={c}
              type="button"
              className={styles.clip}
              aria-pressed={playing === c}
              onClick={() => pick(c)}
            >
              {t(c === 'stand' ? 'rewards.clipStand' : 'rewards.clipSpecial')}
            </button>
          ))}
        </div>
      )}
      {state === 'ready' && <p className={styles.hint}>{t('rewards.modelHint')}</p>}
    </div>
  );
}
