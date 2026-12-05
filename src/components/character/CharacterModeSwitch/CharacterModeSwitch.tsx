import { useNavigate } from '@tanstack/react-router';
import { IconToggle } from '@/components/layout/header/IconToggle/IconToggle';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { GAME_MODES, GAME_MODE_LABELS } from '@/lib/site/gameMode';
import { useSite } from '@/lib/site/site';
import {
  useOverlaySwitch,
  type CharacterMode,
  type CharacterRef,
} from '@/components/character/characterOverlayContext';

/** The header's PvP / PvE art (GameModeToggle's) */
const MODE_OPTIONS = GAME_MODES.map((mode) => ({
  value: mode,
  label: GAME_MODE_LABELS[mode],
  icon: iconUrl(`game-modes/${mode}`),
}));

/**
 * A character's PvP / PvE switch, the header's art and look (IconToggle): in the overlay it
 * shows the other side in place; on a page it opens the other side's page
 */
export function CharacterModeSwitch({ mode, who }: { mode: CharacterMode; who: CharacterRef }) {
  const site = useSite();
  const { t } = useI18n();
  const navigate = useNavigate();
  const switchInOverlay = useOverlaySwitch();
  const go = (next: CharacterMode) => {
    if (next === mode) return;
    if (switchInOverlay) return switchInOverlay(next);
    const params = { ...site, ...who };
    void navigate(
      next === 'pve'
        ? { to: '/$game/$locale/pve/character/$region/$realm/$name', params }
        : { to: '/$game/$locale/pvp/character/$region/$realm/$name', params },
    );
  };
  return (
    <IconToggle
      label={t('header.gameMode')}
      value={mode}
      options={MODE_OPTIONS}
      onChange={go}
      size="md"
    />
  );
}
