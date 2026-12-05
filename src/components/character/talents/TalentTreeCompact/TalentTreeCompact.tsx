import type { Talent } from '@/lib/pve/mplusRun';
import { TalentIcon } from '@/components/character/talents/TalentIcon/TalentIcon';
import section from '@/components/character/compactSection.module.css';

/**
 * One talent tree, compact (the user, 2026-11-30): a titled row of the talents picked, in the
 * tree's reading order, each with Wowhead's tooltip. The run widget's opened row shows the
 * class, spec and hero trees this way; the full talent tree builder (nodes laid out as in the
 * game) is to come and is a separate component.
 */
export function TalentTreeCompact({
  talents,
  title,
}: {
  /** One tree's picks (`talentTrees()` in mplusRun.ts) */
  talents: readonly Talent[];
  /** "Class talents", "Spec talents", "Hero talents" */
  title: string;
}) {
  return (
    <section className={section.section}>
      <h3 className={section.title}>{title}</h3>
      <div className={section.icons}>
        {talents.map((talent, i) => (
          <TalentIcon key={i} talent={talent} />
        ))}
      </div>
    </section>
  );
}
