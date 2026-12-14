import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { mplusLeaderboardQuery, type MplusAlt } from '@/api/pve';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { scoreColor } from '@/lib/pve/mythic-plus/mplusScoreColor';
import { classColorKey } from '@/lib/wow/classes';
import styles from './MplusAlts.module.css';

/** The highest key among an alt's best runs, and how many of them were timed */
const keys = (a: MplusAlt) => ({
  highest: Math.max(0, ...a.dungeonRuns.map((r) => r.mythicLevel)),
  timed: a.dungeonRuns.filter((r) => r.numChests > 0).length,
});

/**
 * The character's alts in Mythic+ (the user, 2026-12-14): every character of the same player
 * account on a current Mythic+ board, any region (`alts` of `/pve/character`, this one first).
 * Above the table: how many characters, the best score and the highest key among them, their
 * timed best runs. A row per character: race, class, spec and role, the name (to its PvE page),
 * its score in Raider.io's colour on the season's scale, its highest key, timed runs and
 * dungeons covered. Shown only when the account has another character.
 */
export function MplusAlts({ alts }: { alts: readonly MplusAlt[] }) {
  const { t, locale } = useI18n();
  const num = (n: number) => n.toLocaleString(locale.htmlLang);
  // The season's best score anywhere: the colour scale's top, as on the leaderboard
  const top = useQuery(mplusLeaderboardQuery({ pageSize: 1 })).data?.entries[0]?.mythicScore;
  const colored = (score: number) => ({ '--score-color': scoreColor(score, top) }) as CSSProperties;
  const best = Math.max(0, ...alts.map((a) => a.mythicScore));
  const highest = Math.max(0, ...alts.map((a) => keys(a).highest));
  const timed = alts.reduce((sum, a) => sum + keys(a).timed, 0);

  return (
    <section className={styles.alts}>
      <SectionTitle icon="nav/compositions">{t('alts.title')}</SectionTitle>

      <dl className={styles.summary}>
        <div className={styles.tile}>
          <dd className={styles.total}>{num(alts.length)}</dd>
          <dt>{t('alts.characters')}</dt>
        </div>
        <div className={styles.tile}>
          <dd className={styles.score} style={colored(best)}>
            {num(Math.round(best))}
          </dd>
          <dt>{t('alts.bestScore')}</dt>
        </div>
        <div className={styles.tile}>
          <dd>{highest ? `+${num(highest)}` : '—'}</dd>
          <dt>{t('alts.highestKey')}</dt>
        </div>
        <div className={styles.tile}>
          <dd>{num(timed)}</dd>
          <dt>{t('alts.timedRuns')}</dt>
        </div>
      </dl>

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.left}>
                {t('alts.character')}
              </th>
              <th scope="col">{t('alts.spec')}</th>
              <th scope="col">{t('mplus.score')}</th>
              <th scope="col">{t('alts.highestKey')}</th>
              <th scope="col">{t('alts.timedRuns')}</th>
              <th scope="col">{t('alts.dungeons')}</th>
            </tr>
          </thead>
          <tbody>
            {alts.map((a) => {
              const p = a.profile;
              const run = keys(a);
              return (
                <tr
                  key={`${a.region}-${a.realmSlug}-${a.characterName}`}
                  className={styles.row}
                  data-current={a.current || undefined}
                  aria-current={a.current || undefined}
                >
                  <td className={styles.left}>
                    <span className={styles.character}>
                      <RaceIcon
                        race={p.raceId ?? p.raceName}
                        gender={undefined}
                        faction={a.faction ?? undefined}
                        size="md"
                      />
                      <span className={styles.who}>
                        <PveCharacterLink
                          className={styles.name}
                          data-class-color={classColorKey(p.classId ?? p.className)}
                          region={a.region}
                          realm={a.realmSlug}
                          name={a.characterName}
                        >
                          {a.characterName}
                        </PveCharacterLink>
                        <span className={styles.realm}>
                          {a.realmName ?? a.realmSlug} · {regionLabel(t, a.region)}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className={styles.icons}>
                      <ClassIcon cls={p.classId ?? p.className} size="sm" />
                      {(p.specId ?? p.specName) != null && (
                        <SpecIcon spec={p.specId ?? p.specName} cls={p.classId} size="sm" />
                      )}
                      {p.role && <RoleIcon role={p.role} size="sm" />}
                    </span>
                  </td>
                  <td>
                    <span className={styles.score} style={colored(a.mythicScore)}>
                      {num(Math.round(a.mythicScore))}
                    </span>
                  </td>
                  <td className={styles.strong}>{run.highest ? `+${num(run.highest)}` : '—'}</td>
                  <td>{num(run.timed)}</td>
                  <td className={styles.muted}>{num(a.dungeonsCovered)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
