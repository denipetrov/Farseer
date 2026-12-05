import { useState } from 'react';
import type { PvpCharacter } from '@/api/pvp';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { PvpTalentSlot } from '@/components/pvp/PvpTalentSlot/PvpTalentSlot';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { useCompareMarks } from '@/components/compare/compareContext';
import { mark, pvpTalentsFor } from '@/lib/compare/compare';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { CopyLoadoutButton } from '@/components/character/talents/CopyLoadoutButton/CopyLoadoutButton';
import { TalentTreesFull } from '@/components/character/talents/TalentTreesFull/TalentTreesFull';
import { useI18n } from '@/i18n/useI18n';
import { classColorKey } from '@/lib/wow/classes';
import { blizzardPicks } from '@/lib/pvp/pvpCharacter';
import { wowheadTalentUrl } from '@/lib/character/talents';
import { useSpellTooltip } from '@/lib/wowhead/wowheadSpell';
import styles from './PvpTalents.module.css';

/**
 * The character's talents (the user's design, 2026-12-01): a tab per spec with a loadout,
 * the active spec first chosen; the spec's full trees (TalentTreesFull, from Blizzard's
 * loadout: pvpCharacter.ts), Copy (the loadout code) and Wowhead, and its PvP talents.
 */
export function PvpTalents({ data }: { data: PvpCharacter }) {
  const { t, name, locale } = useI18n();
  const other = useCompareMarks();
  // In the game's order (by spec id), so two characters' tabs line up in a comparison
  const specs = (data.specializations?.specializations ?? [])
    .filter((s) => s.loadout)
    .sort((a, b) => a.specialization.id - b.specialization.id);
  const active = data.specializations?.activeSpecialization?.id ?? data.character.activeSpec?.id;
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const spec = specs.find((s) => s.specialization.id === (chosen ?? active)) ?? specs[0] ?? null;
  if (!spec?.loadout) return <p className={styles.muted}>{t('pvpChar.noTalents')}</p>;

  const loadout = spec.loadout;
  const picks = blizzardPicks([
    ...loadout.classTalents,
    ...loadout.specTalents,
    ...loadout.heroTalents,
  ]);
  const code = loadout.talentLoadoutCode;
  // In a comparison: the other character's PvP talents for this spec, by id
  const comparedPvp = other ? pvpTalentsFor(other, spec.specialization.id) : null;
  const classColor = classColorKey(data.character.class.id);
  const pvpTalents = spec.pvpTalentSlots
    .slice()
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((slot) => {
      const sel = slot.selected;
      return sel?.talent
        ? {
            slot: slot.slotNumber,
            id: sel.talent.id,
            name: sel.spell_tooltip?.spell?.name ?? sel.talent.name,
            spellId: sel.spell_tooltip?.spell?.id ?? null,
          }
        : null;
    });

  return (
    <section className={styles.talents}>
      <SectionTitle icon="nav/talents">{t('widget.talents')}</SectionTitle>
      {specs.length > 1 && (
        <div className={styles.specs} role="group" aria-label={t('pvpChar.specs')}>
          {specs.map((s) => (
            <button
              key={s.specialization.id}
              type="button"
              className={tabBar.tab}
              aria-pressed={s === spec}
              onClick={() => setChosen(s.specialization.id)}
            >
              <SpecIcon spec={s.specialization.id} cls={data.character.class.id} size="sm" />
              {name('specs', s.specialization.id, s.specialization.name)}
            </button>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        <CopyLoadoutButton code={code} />
        {code && (
          <a
            className={tabBar.tab}
            href={wowheadTalentUrl(code, locale.slug)}
            target="_blank"
            rel="noopener noreferrer"
            title={t('widget.loadoutLink', { name: data.character.name })}
          >
            <NavGlyph icon="nav/external" />
            Wowhead
          </a>
        )}
      </div>

      <TalentTreesFull
        specId={spec.specialization.id}
        loadout={picks}
        heroSubTreeId={loadout.heroTalentTree?.id}
      />

      {pvpTalents.some(Boolean) && (
        <div className={styles.pvp}>
          <h4 className={styles.pvpTitle}>{t('pvpChar.pvpTalents')}</h4>
          <ul className={styles.pvpList}>
            {pvpTalents.map((talent, i) => (
              <li
                key={i}
                className={styles.pvpTalent}
                // Compared by the talent, not its slot (the user, 2026-12-01)
                data-compare={comparedPvp && talent ? mark(comparedPvp, talent.id) : undefined}
              >
                <PvpTalentSlot talent={talent} classColor={classColor} />
                {talent && <PvpTalentName spellId={talent.spellId} fallback={talent.name} />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A PvP talent's name in the site's language (Wowhead's), else Blizzard's */
function PvpTalentName({ spellId, fallback }: { spellId: number | null; fallback: string }) {
  const { locale } = useI18n();
  const name = useSpellTooltip(spellId, locale.slug).data?.name;
  return <span>{name ?? fallback}</span>;
}
