import { ProfileGone } from '@/components/character/ProfileGone/ProfileGone';
import { profileGone } from '@/lib/pvp/profileStatus';
import { shownName } from '@/lib/character/characterNames';
import { useNumber } from '@/lib/ui/useNumber';
import { LADDER_COLUMNS, type PvpBracket } from '@/lib/pvp/pvpBoards';
import type { PvpAlt, PvpAltBracket } from '@/api/pvp';
import { PvpCharacterLink } from '@/components/character/characterLinks';
import { FavoriteName } from '@/components/favorites/FavoriteName/FavoriteName';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { ladderLabel, regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { classColorKey } from '@/lib/wow/classes';
import styles from './PvpAlts.module.css';
import { useDates } from '@/lib/ui/useDates';

/**
 * The character's alts (the user, 2026-12-14): every character of the same player account on
 * a current ladder, any region (`alts` of `/pvp/character`, this one first). Above the table,
 * how many characters and how much each ladder was played between them; then a row per
 * character: race, class and spec, the name (to its PvP page), its best rating on each ladder
 * in its rank's colour (Shuffle and Blitz with the spec of the ladder), when it last logged in.
 * Shown only when the account has another character. Each name has its favorite star.
 */
export function PvpAlts({ alts }: { alts: readonly PvpAlt[] }) {
  const dates = useDates();
  const { t } = useI18n();
  const num = useNumber();
  const played = (family: PvpBracket) =>
    alts.reduce(
      (sum, a) => sum + a.brackets.reduce((s, b) => s + (b.family === family ? b.played : 0), 0),
      0,
    );
  const ladder = (bracket: PvpBracket) => ladderLabel(t, bracket);

  return (
    <section className={styles.alts}>
      <SectionTitle icon="nav/compositions">{t('alts.title')}</SectionTitle>

      <dl className={styles.summary}>
        <div className={styles.tile}>
          <dd className={styles.total}>{num(alts.length)}</dd>
          <dt>{t('alts.characters')}</dt>
        </div>
        {LADDER_COLUMNS.map((f) => (
          <div key={f} className={styles.tile}>
            <dd>{num(played(f))}</dd>
            <dt>{t(f === 'shuffle' ? 'alts.rounds' : 'alts.games', { bracket: ladder(f) })}</dt>
          </div>
        ))}
      </dl>

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.left}>
                {t('alts.character')}
              </th>
              <th scope="col">{t('alts.spec')}</th>
              {LADDER_COLUMNS.map((f) => (
                <th key={f} scope="col">
                  {ladder(f)}
                </th>
              ))}
              <th scope="col">{t('alts.lastActive')}</th>
            </tr>
          </thead>
          <tbody>
            {alts.map((a) => (
              <tr
                key={`${a.region}-${a.characterId}`}
                className={styles.row}
                data-current={a.current || undefined}
                aria-current={a.current || undefined}
              >
                <td className={styles.left}>
                  <span className={styles.character}>
                    <RaceIcon
                      race={a.raceId ?? a.race}
                      gender={a.gender ?? undefined}
                      faction={a.faction ?? undefined}
                      size="md"
                    />
                    <span className={styles.who}>
                      {profileGone(a.profileStatus) ? (
                        <ProfileGone status={a.profileStatus} className={styles.name}>
                          {shownName(a.characterName)}
                        </ProfileGone>
                      ) : (
                        <FavoriteName
                          target={{
                            kind: 'pvp',
                            character: {
                              region: a.region,
                              realm: a.realmSlug,
                              name: a.characterName,
                            },
                          }}
                          name={a.characterName}
                        >
                          <PvpCharacterLink
                            className={styles.name}
                            data-class-color={classColorKey(a.classId ?? a.class)}
                            region={a.region}
                            realm={a.realmSlug}
                            name={a.characterName}
                          >
                            {a.characterName}
                          </PvpCharacterLink>
                        </FavoriteName>
                      )}
                      <span className={styles.realm}>
                        {a.realmName ?? a.realmSlug} · {regionLabel(t, a.region)}
                      </span>
                    </span>
                  </span>
                </td>
                <td>
                  <span className={styles.icons}>
                    <ClassIcon cls={a.classId ?? a.class} size="sm" />
                    {(a.specId ?? a.spec) != null && (
                      <SpecIcon spec={a.specId ?? a.spec} cls={a.classId ?? a.class} size="sm" />
                    )}
                  </span>
                </td>
                {LADDER_COLUMNS.map((f) => (
                  <Rating key={f} best={a.brackets.find((b) => b.family === f)} alt={a} />
                ))}
                <td
                  className={styles.muted}
                  title={a.lastLoginAt ? dates.dateTime(a.lastLoginAt) : undefined}
                >
                  {a.lastLoginAt ? dates.ago(a.lastLoginAt) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** A ladder's best rating, in its rank's colour; Shuffle and Blitz after the ladder's spec */
function Rating({ best, alt }: { best: PvpAltBracket | undefined; alt: PvpAlt }) {
  const { t, locale } = useI18n();
  if (!best) return <td className={styles.none}>—</td>;
  const spec = best.specId ?? best.spec;
  return (
    <td
      data-rank={rankForRating({ rating: best.rating, bracket: best.family }).id}
      title={t('alts.record', {
        won: best.won.toLocaleString(locale.htmlLang),
        lost: best.lost.toLocaleString(locale.htmlLang),
      })}
    >
      <span className={styles.rating}>
        {spec != null && <SpecIcon spec={spec} cls={best.class ?? alt.class} size="sm" />}
        {best.rating.toLocaleString(locale.htmlLang)}
      </span>
    </td>
  );
}
