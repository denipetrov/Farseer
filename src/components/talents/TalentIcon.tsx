import { gameIconUrl } from '@/api/pve';
import { HoverIcon } from '@/components/HoverIcon';
import { useI18n } from '@/i18n/useI18n';
import type { Talent } from '@/lib/mplusRun';
import { useSpellTooltip } from '@/lib/wow/wowheadSpell';
import tipStyles from '@/components/WowheadTooltip.module.css';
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
      card={() => <TalentCard talent={talent} />}
    >
      {src && <img src={src} alt="" loading="lazy" draggable={false} />}
      {ranks && <span className={styles.ranks}>{ranks}</span>}
    </HoverIcon>
  );
}

/** Wowhead's tooltip for the talent's spell, its name until (or unless) it comes */
function TalentCard({ talent }: { talent: Talent }) {
  const { locale } = useI18n();
  const tooltip = useSpellTooltip(talent.spellId, locale.slug).data;
  return tooltip?.html ? (
    // Rebuilt from an allow-list by wowheadTooltipHtml: no links, scripts or attributes
    <div className={tipStyles.tooltip} dangerouslySetInnerHTML={{ __html: tooltip.html }} />
  ) : (
    <strong>{talent.name}</strong>
  );
}
