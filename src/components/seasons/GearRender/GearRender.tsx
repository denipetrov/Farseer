import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import type { GearRender as Render } from '@/lib/seasons/gearRenders';
import type { ModelKind } from '../GearModelViewer/GearModelViewer';
import styles from './GearRender.module.css';

// three.js only loads when a model is opened
const GearModelViewer = lazy(() => import('../GearModelViewer/GearModelViewer'));

/**
 * A set's or weapon's render (the user, 2026-12-09): the exported picture, as it comes, and
 * on click its 3D model in a dialog. `wide`: a weapon, shown whole (a class's set is
 * cropped to the figure, which stands in the middle of a wide picture). `dialog`: a dialog of
 * its own in place of the model's (a season's weapons, stepped through), given how to close.
 */
export function GearRender({
  render,
  name,
  caption,
  wide = false,
  fill = false,
  dialog,
}: {
  render: Render;
  /** What it shows: the dialog's title and the picture's name ("Gladiator's Plate Armor") */
  name: string;
  /** A line under the picture (a weapon's type) */
  caption?: string;
  wide?: boolean;
  /**
   * Filling the height its parent gives it (a season's weapons: a class card's height; the
   * home widget's tiles), cropped as a set's, or whole with `wide`
   */
  fill?: boolean;
  dialog?: (close: () => void) => ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.preview}
        data-wide={wide || undefined}
        data-fill={fill || undefined}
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
      {open &&
        (dialog ? (
          dialog(() => setOpen(false))
        ) : (
          <ModelDialog model={render.model} name={name} onClose={() => setOpen(false)} />
        ))}
    </>
  );
}

/** Stepping through several models in one dialog: where it is, and a step either way */
export interface ModelNav {
  index: number;
  count: number;
  onStep: (by: -1 | 1) => void;
}

/**
 * The 3D model in a modal dialog: Escape, the × or a click outside it closes it. A gear
 * render's, a mount's (`kind="mount"`, its GLB's URL) or a weapon's (`kind="weapon"`). With
 * `nav`, arrows over the model (and the arrow keys) step to the previous or next one (the
 * user, 2026-12-10: a season's weapons, one after another).
 */
export function ModelDialog({
  model,
  name,
  kind = 'gear',
  nav,
  onClose,
}: {
  model: string;
  name: string;
  kind?: ModelKind;
  nav?: ModelNav;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);
  const many = nav && nav.count > 1;
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label={name}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (!many || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          nav.onStep(e.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <div className={styles.frame}>
        <div className={styles.bar}>
          <h2 className={styles.title}>{name}</h2>
          {many && (
            <span className={styles.count}>
              {t('rewards.modelOf', { index: nav.index + 1, count: nav.count })}
            </span>
          )}
          <button type="button" className={styles.close} onClick={onClose}>
            <span className={styles.cross} aria-hidden />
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
            <GearModelViewer model={model} kind={kind} />
          </Suspense>
          {many && (
            <>
              <button
                type="button"
                className={styles.step}
                data-side="prev"
                aria-label={t('rewards.previousModel')}
                title={t('rewards.previousModel')}
                onClick={() => nav.onStep(-1)}
              >
                <span className={styles.arrow} aria-hidden />
              </button>
              <button
                type="button"
                className={styles.step}
                data-side="next"
                aria-label={t('rewards.nextModel')}
                title={t('rewards.nextModel')}
                onClick={() => nav.onStep(1)}
              >
                <span className={styles.arrow} aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
