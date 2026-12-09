import { useEffect, useRef, useState } from 'react';
import { LoadingManager, PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import { dispose, frameGear, lightGearScene, loadGearModel } from '@/lib/seasons/gearScene';
import styles from './GearModelViewer.module.css';

/**
 * A gear model in 3D (the user, 2026-12-09: the picture first, the model on click): their
 * wow.export OBJ (with its .mtl; its item pieces blended as their models say) or glTF as
 * exported (materials and textures untouched), on a transparent canvas,
 * lit evenly from above and the front. Drag to turn, scroll to zoom; it turns slowly by
 * itself until touched (not for people who ask for less motion). Loaded on its own (three.js
 * is large), when a model is opened.
 */
export default function GearModelViewer({ model }: { model: string }) {
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setState('loading');
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new Scene();
    lightGearScene(scene);

    const camera = new PerspectiveCamera(30, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    loadGearModel(model, new LoadingManager()).then(
      (model3d) => {
        if (gone) return dispose(model3d);
        root = model3d;
        scene.add(root);
        // Framed whole from the front, a little room around it
        const { centre, distance } = frameGear(camera, root);
        controls.target.copy(centre);
        controls.minDistance = distance * 0.35;
        controls.maxDistance = distance * 2.5;
        setState('ready');
      },
      () => !gone && setState('error'),
    );

    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      controls.update();
      renderer.render(scene, camera);
    };
    draw();

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      if (root) dispose(root);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [model]);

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
      {state === 'ready' && <p className={styles.hint}>{t('rewards.modelHint')}</p>}
    </div>
  );
}
