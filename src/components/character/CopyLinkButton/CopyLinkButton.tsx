import { useRouter } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site/site';
import type { CharacterMode, CharacterRef } from '@/components/character/characterOverlayContext';

/** How long "Link copied" (or the failure) shows */
const NOTICE_MS = 2000;

/**
 * Copies the character page's full address (the user, 2026-12-04; PvP and PvE; a guild's too), the page's
 * even from the overlay, so the link opens it for anyone. A button of the header's row, after
 * Refresh and Armory (the user moved it there from beside the name): "Copy link", then "Link
 * copied" for a moment (announced too).
 */
export function CopyLinkButton({
  mode,
  region,
  realm,
  name,
}: CharacterRef & {
  /** A character's page (PvP / PvE), or a guild's (PvE) */
  mode: CharacterMode | 'guild';
}) {
  const { t } = useI18n();
  const site = useSite();
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const { href } = router.buildLocation({
      to:
        mode === 'pvp'
          ? '/$game/$locale/pvp/character/$region/$realm/$name'
          : mode === 'guild'
            ? '/$game/$locale/pve/guild/$region/$realm/$name'
            : '/$game/$locale/pve/character/$region/$realm/$name',
      params: { ...site, region, realm, name },
    });
    let next: 'copied' | 'failed' = 'copied';
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
    } catch {
      next = 'failed';
    }
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), NOTICE_MS);
  };

  return (
    <button
      type="button"
      className={tabBar.tab}
      onClick={copy}
      title={t('character.copyLink')}
      data-state={state}
    >
      {/* Announced when it changes ("Link copied") */}
      <span aria-live="polite">
        {state === 'copied'
          ? t('character.linkCopied')
          : state === 'failed'
            ? t('talents.copyFailed')
            : t('character.copyLinkShort')}
      </span>
      {/* After the text, as the row's other buttons */}
      <NavGlyph icon="nav/copy-link" />
    </button>
  );
}
