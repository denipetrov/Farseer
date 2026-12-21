import { gameIconUrl } from '@/api/pve';
import { GamePicture } from '@/components/icons/GamePicture/GamePicture';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { useI18n } from '@/i18n/useI18n';
import type { Talent } from '@/lib/pve/mplusRun';
import { useSpellTooltip } from '@/lib/wowhead/wowheadSpell';
import tipStyles from '@/components/icons/WowheadTooltip.module.css';
import styles from './TalentIcon.module.css';

/**
 * A picked talent (Raider.io's icon, as given): "2/2" on a talent of several ranks. Its card
 * is Wowhead's tooltip of the talent's spell, asked for when it opens.
 */
export function TalentIcon({ talent }: { talent: Talent }) {
  const src = gameIconUrl(talent.icon);
  const ranks = talent.maxRanks > 1 ? `${talent.rank}/${talent.maxRanks}` : null;
  return (
    <HoverIcon
      label={ranks ? `${talent.name} ${ranks}` : talent.name}
      className={styles.talent}
      card={() => <SpellCard spellId={talent.spellId} name={talent.name} />}
    >
      {src && <GamePicture src={src} />}
      {ranks && <span className={styles.ranks}>{ranks}</span>}
    </HoverIcon>
  );
}

/** Wowhead's tooltip for a talent's spell, its name until (or unless) it comes */
export function SpellCard({ spellId, name }: { spellId: number | null; name: string }) {
  const { locale } = useI18n();
  const tooltip = useSpellTooltip(spellId, locale.slug).data;
  return tooltip?.html ? (
    // Rebuilt from an allow-list by wowheadTooltipHtml: no links, scripts or attributes
    <div className={tipStyles.tooltip} dangerouslySetInnerHTML={{ __html: tooltip.html }} />
  ) : (
    <strong>{name}</strong>
  );
}
