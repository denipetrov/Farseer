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

/**
 * A character's PvP / PvE switch, the header's art and look (IconToggle): in the overlay it
 * shows the other side in place; on a page it opens the other side's page. `otherAvailable`
 * false (the API's `hasPvEData` / `hasPvPData`: the character is on none of the other side's
 * current boards) turns the other side's button off; unknown (older answers) leaves it on.
 */
export function CharacterModeSwitch({
  mode,
  who,
  otherAvailable,
}: {
  mode: CharacterMode;
  who: CharacterRef;
  otherAvailable?: boolean;
}) {
  const site = useSite();
  const { t } = useI18n();
  const navigate = useNavigate();
  const switchInOverlay = useOverlaySwitch();
  // The header's PvP / PvE art (GameModeToggle's)
  const options = GAME_MODES.map((m) => {
    const disabled = m !== mode && otherAvailable === false;
    return {
      value: m,
      label: GAME_MODE_LABELS[m],
      icon: iconUrl(`game-modes/${m}`),
      disabled,
      title: disabled ? t(m === 'pvp' ? 'character.noPvpData' : 'character.noPveData') : undefined,
    };
  });
  const go = (next: CharacterMode) => {
    if (next === mode || options.find((o) => o.value === next)?.disabled) return;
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
      options={options}
      onChange={go}
      size="md"
    />
  );
}
