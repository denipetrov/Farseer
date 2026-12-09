import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import type { GearRender as Render } from '@/lib/seasons/gearRenders';
import styles from './GearRender.module.css';

// three.js only loads when a model is opened
const GearModelViewer = lazy(() => import('../GearModelViewer/GearModelViewer'));

/**
 * A set's or weapon's render (the user, 2026-12-09): the exported picture, as it comes, and
 * on click its 3D model in a dialog. `wide`: a weapon, shown whole (a class's set is
 * cropped to the figure, which stands in the middle of a wide picture).
 */
export function GearRender({
  render,
  name,
  caption,
  wide = false,
}: {
  render: Render;
  /** What it shows: the dialog's title and the picture's name ("Gladiator's Plate Armor") */
  name: string;
  /** A line under the picture (a weapon's type) */
  caption?: string;
  wide?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.preview}
        data-wide={wide || undefined}
        aria-label={t('rewards.view3d', { name })}
        title={t('rewards.view3d', { name })}
        onClick={() => setOpen(true)}
      >
        <img src={render.preview} alt="" loading="lazy" decoding="async" />
        <span className={styles.badge} aria-hidden>
          3D
        </span>
      </button>
      {caption && <span className={styles.caption}>{caption}</span>}
      {open && <ModelDialog model={render.model} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The 3D model in a modal dialog: Escape, the × or a click outside it closes it */
function ModelDialog({
  model,
  name,
  onClose,
}: {
  model: string;
  name: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={name}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.frame}>
        <div className={styles.bar}>
          <h2 className={styles.title}>{name}</h2>
          <button type="button" className={styles.close} onClick={onClose}>
            <span className="sr-only">{t('rewards.close')}</span>
          </button>
        </div>
        <div className={styles.body}>
          <Suspense
            fallback={
              <div className={styles.wait}>
                <LoadingDots />
              </div>
            }
          >
            <GearModelViewer model={model} />
          </Suspense>
        </div>
      </div>
    </dialog>
  );
}
