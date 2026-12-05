import { useEffect, useRef, useState } from 'react';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';

/** How long "Copied" (or the failure) shows before the button reads "Copy" again */
const NOTICE_MS = 2000;

/**
 * Copies a player's talent loadout code (the game's import string) to the clipboard (the
 * user, 2026-11-30): pasted into the game's talent window or any calculator. Says
 * "Copied" for a moment, aloud too; inert (and says why) when the run has no code.
 */
export function CopyLoadoutButton({ code }: { code: string | null | undefined }) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    if (!code) return;
    let next: 'copied' | 'failed' = 'copied';
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      next = 'failed';
    }
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), NOTICE_MS);
  };

  const label =
    state === 'copied'
      ? t('talents.copied')
      : state === 'failed'
        ? t('talents.copyFailed')
        : t('talents.copy');
  return (
    <button
      type="button"
      className={tabBar.tab}
      onClick={copy}
      disabled={!code}
      title={code ? t('talents.copyHint') : t('widget.noLoadout')}
      data-state={state}
    >
      <NavGlyph icon="nav/copy" />
      {/* Announced when it changes ("Copied") */}
      <span aria-live="polite">{label}</span>
    </button>
  );
}
