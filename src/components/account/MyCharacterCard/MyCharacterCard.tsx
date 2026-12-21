import type { ReactNode } from 'react';
import type { MyCharacter } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import { regionLabel } from '@/i18n/labels';
import { classColorKey } from '@/lib/wow/classes';
import { realmLabel } from '@/lib/wow/regions';
import { bracketKind } from '@/lib/pvp/pvpCharacter';
import { cx } from '@/lib/ui/cx';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import styles from './MyCharacterCard.module.css';

/**
 * One of the account's characters: race and class, name in its class colour, level, realm and
 * region, faction, its best rating and Mythic+ score this season. `children` go under the stats
 * (My characters: its PvP / PvE links). Only spans, so it can sit in a label or a button
 * (the LFG form's character picker).
 */
export function MyCharacterCard({
  character: c,
  className,
  selected = false,
  children,
}: {
  character: MyCharacter;
  className?: string;
  /** The picked one (the LFG form's picker): on the shared button's lit plate */
  selected?: boolean;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  /** Ladders come highest rating first */
  const best = c.pvp?.brackets[0];
  const bestKind = best && bracketKind(best.bracket);
  return (
    <span className={cx(styles.card, className)} data-selected={selected || undefined}>
      <span className={styles.icons}>
        <RaceIcon race={c.race} gender={c.gender} faction={c.faction} size="md" />
        <ClassIcon cls={c.class} size="md" />
      </span>
      <span className={styles.text}>
        <span className={styles.name} data-class-color={classColorKey(c.class)}>
          {c.name}
        </span>
        <span className={styles.meta}>
          {t('account.level', { level: c.level })} · {c.realmName || realmLabel(c.realm)} ·{' '}
          {regionLabel(t, c.region)}
        </span>
      </span>
      {c.faction && (
        <span className={styles.faction}>
          <FactionIcon faction={c.faction} size="sm" />
        </span>
      )}
      {(best || c.mplus || children) && (
        <span className={styles.foot}>
          {(best || c.mplus) && (
            <span className={styles.stats}>
              {best && (
                <span className={styles.stat}>
                  <span className={styles.value}>{best.rating}</span>
                  {bestKind ? t(`bracket.${bestKind}`) : best.bracket}
                </span>
              )}
              {c.mplus && (
                <span className={styles.stat}>
                  <span className={styles.value}>{Math.round(c.mplus.mythicScore)}</span>
                  {t('nav.mythicPlus')}
                </span>
              )}
            </span>
          )}
          {children}
        </span>
      )}
    </span>
  );
}
