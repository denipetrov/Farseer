import { useQuery } from '@/api/useQuery';
import { Fragment, useState, type CSSProperties } from 'react';
import { mplusSeasonsQuery, type PveCharacter, type PveRun } from '@/api/pve';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { ViewSwitch } from '@/components/ui/ViewSwitch/ViewSwitch';
import { MplusRunWidget } from '@/components/pve/mythic-plus/MplusRunWidget/MplusRunWidget';
import { useI18n } from '@/i18n/useI18n';
import { mplusSeasonName, openedSeasons } from '@/lib/pve/mythic-plus/mplusBoard';
import { useNow } from '@/lib/ui/clock';
import { preciseClock } from '@/lib/pve/mplusRun';
import {
  pveRunId,
  rankRows,
  roleScores,
  RUN_LISTS,
  runRoles,
  runsOf,
  type PveRole,
  type RankTab,
  type RunList,
} from '@/lib/pve/character/pveCharacter';
import { TopPercentBadge } from '@/components/pve/character/TopPercentBadge/TopPercentBadge';
import { useSeasonScores } from '@/components/pve/character/useSeasonScores';
import styles from './MplusProgression.module.css';

const RANK_TABS: readonly RankTab[] = ['overall', 'class', 'spec'];

/**
 * The PvE character's Mythic+ (the user's design, 2026-12-02), the PvE view's first widget:
 * - a season dropdown (the Mythic+ seasons): another season asks the character endpoint for
 *   that season's scores (`mplusSeasonScore`);
 * - a card per role played: its score in Raider.io's colour, and the top-% band reached;
 * - the current season's ranks (Overall, Class, Spec: world, region, realm);
 * - the current season's runs (best per dungeon, highest keys, recent, this week), by role;
 *   each opens to the run's widget.
 * Ranks and runs are the current season's only: the endpoint gives no other.
 */
export function MplusProgression({
  data,
  season: chosen,
  onSeason,
}: {
  data: PveCharacter;
  /** The season shown (null: the current one); the view holds it, the header shows it too */
  season: string | null;
  onSeason: (season: string) => void;
}) {
  const { t, locale, expansionName } = useI18n();
  const now = useNow();
  // Seasons opened somewhere: one listed before it opens has no runs yet
  const seasons = openedSeasons(useQuery(mplusSeasonsQuery()).data?.seasons, new Date(now));
  const { season, isCurrent, scores, pending } = useSeasonScores(data, chosen);
  const roles = roleScores(scores);
  // The top-% band is the season's best score's: shown in the card of the role it was set in
  const topRole = roles[0]?.role;
  const num = (n: number, digits = 1) =>
    n.toLocaleString(locale.htmlLang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  return (
    <section className={styles.mplus}>
      <header className={styles.head}>
        <SectionTitle icon="nav/mplus-runs">{t('pveChar.mplus')}</SectionTitle>
        {seasons.length > 0 && (
          <SeasonSelect
            options={seasons.map((s) => ({
              value: s.slug,
              label: mplusSeasonName(s, expansionName),
            }))}
            value={season}
            onChange={onSeason}
          />
        )}
      </header>

      {pending ? (
        <div className={styles.skeleton} aria-busy />
      ) : roles.length ? (
        <ul className={styles.scores}>
          {roles.map((r) => (
            <li
              key={r.role}
              className={styles.score}
              // Raider.io's colour for the score: a data value, so a custom property
              style={r.color ? ({ '--score': r.color } as CSSProperties) : undefined}
            >
              <RoleIcon role={r.role} size="sm" />
              <strong className={styles.scoreValue}>{num(r.score)}</strong>
              {r.role === topRole && scores?.topPercent && (
                <span className={styles.scoreBadge}>
                  <TopPercentBadge topPercent={scores.topPercent} region={data.region} />
                </span>
              )}
              <span className={styles.scoreLabel}>
                {t(`role.${r.role}`)}
                <span className={styles.muted}> · {t('pveChar.mplusScore')}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>{t('pveChar.noScore')}</p>
      )}

      {isCurrent ? (
        <>
          <Ranks data={data} />
          <Runs data={data} />
        </>
      ) : (
        <p className={styles.note}>{t('pveChar.currentOnly')}</p>
      )}
    </section>
  );
}

/** The current season's ranks: Overall, Class or Spec rows, world / region / realm */
function Ranks({ data }: { data: PveCharacter }) {
  const { t, name, locale } = useI18n();
  const [tab, setTab] = useState<RankTab>('overall');
  const rows = rankRows(data.mythicPlusRanks, tab);
  const c = data.character;
  const className = name('classes', c.classId ?? -1, c.class ?? '');
  const num = (n: number) => (n > 0 ? n.toLocaleString(locale.htmlLang) : '–');
  return (
    <div className={styles.block}>
      <ViewSwitch
        label={t('pveChar.ranks')}
        value={tab}
        options={RANK_TABS.map((k) => ({ value: k, label: t(`pveChar.rankTab.${k}`) }))}
        onChange={setTab}
      />
      {rows.length ? (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.left}>
                {t('pveChar.leaderboard')}
              </th>
              <th scope="col">{t('region.world')}</th>
              <th scope="col">{t('widget.region')}</th>
              <th scope="col">{t('pveChar.realm')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row" className={styles.left}>
                  <span className={styles.rowName}>
                    {r.specId != null ? (
                      <SpecIcon spec={r.specId} cls={c.classId} size="sm" />
                    ) : r.role ? (
                      <RoleIcon role={r.role} size="sm" />
                    ) : tab === 'class' ? (
                      <ClassIcon cls={c.classId} size="sm" />
                    ) : null}
                    {r.specId != null
                      ? `${name('specs', r.specId, '')} ${className}`.trim()
                      : tab === 'class'
                        ? r.role
                          ? `${className} · ${t(`role.${r.role}`)}`
                          : className
                        : r.role
                          ? t(`role.${r.role}`)
                          : t('pveChar.allCharacters')}
                  </span>
                </th>
                {(['world', 'region', 'realm'] as const).map((k) => (
                  <td key={k} className={styles.rank} data-top={r.rank[k] === 1 || undefined}>
                    {num(r.rank[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={styles.muted}>{t('pveChar.noRanks')}</p>
      )}
    </div>
  );
}

/** The current season's runs: a list, a role, a row each that opens to the run */
function Runs({ data }: { data: PveCharacter }) {
  const { t, name, locale } = useI18n();
  const [list, setList] = useState<RunList>('best');
  const all = runsOf(data, list);
  const roles = runRoles(all);
  const [chosenRole, setRole] = useState<PveRole | null>(null);
  const role = chosenRole && roles.includes(chosenRole) ? chosenRole : (roles[0] ?? null);
  const runs = role ? all.filter((r) => r.role === role) : all;
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const roleScore = role ? data.mythicPlusScores?.[0]?.scores[role] : undefined;

  return (
    <div className={styles.block}>
      <div className={styles.controls}>
        {roles.length > 1 && (
          <ViewSwitch
            label={t('run.role')}
            value={role ?? roles[0]!}
            options={roles.map((r) => ({ value: r, label: t(`role.${r}`) }))}
            onChange={setRole}
          />
        )}
        <ViewSwitch
          label={t('pveChar.runs')}
          value={list}
          options={RUN_LISTS.map((k) => ({ value: k, label: t(`pveChar.list.${k}`) }))}
          onChange={setList}
        />
      </div>
      {runs.length ? (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col" className={styles.colToggle}>
                  <span className="sr-only">{t('run.details')}</span>
                </th>
                <th scope="col" className={styles.left}>
                  {t('pveChar.dungeon')}
                  {roleScore != null && roleScore > 0 && (
                    <span className={styles.muted}>
                      {' '}
                      ({t('mplus.score')}: {roleScore.toLocaleString(locale.htmlLang)})
                    </span>
                  )}
                </th>
                <th scope="col">{t('pveChar.level')}</th>
                <th scope="col">{t('mplus.score')}</th>
                <th scope="col">{t('pveChar.time')}</th>
                <th scope="col">{t('pveChar.affixes')}</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run, i) => {
                const ref = pveRunId(run.url);
                const key = `${run.dungeon}-${run.completed_at}-${i}`;
                const isOpen = open.has(key);
                return (
                  <Fragment key={key}>
                    <tr className={styles.row} data-open={isOpen || undefined}>
                      <td className={styles.colToggle}>
                        {ref && (
                          <button
                            type="button"
                            className={styles.toggle}
                            aria-expanded={isOpen}
                            aria-label={t(isOpen ? 'pveChar.hideRun' : 'pveChar.showRun', {
                              dungeon: run.dungeon,
                            })}
                            onClick={() => toggle(key)}
                          />
                        )}
                      </td>
                      <td className={styles.left}>
                        <Dungeon run={run} />
                      </td>
                      <td>
                        <Level run={run} />
                      </td>
                      <td className={styles.number}>
                        {run.score.toLocaleString(locale.htmlLang, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </td>
                      <td
                        className={styles.time}
                        data-timed={(run.num_keystone_upgrades ?? 0) > 0 ? 'yes' : 'no'}
                      >
                        {preciseClock(run.clear_time_ms).slice(3, 8)}
                      </td>
                      <td>
                        <span className={styles.affixes}>
                          {run.affixes.map((a) => {
                            const label = name('affixes', a.id, '');
                            return a.icon_url ? (
                              <img
                                loading="lazy"
                                key={a.id}
                                src={a.icon_url}
                                alt={label}
                                title={label}
                                draggable={false}
                              />
                            ) : null;
                          })}
                        </span>
                      </td>
                    </tr>
                    {isOpen && ref && (
                      <tr className={styles.details}>
                        <td colSpan={6}>
                          <MplusRunWidget runId={ref.id} season={ref.season} permalink />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.muted}>{t('pveChar.noRuns')}</p>
      )}
    </div>
  );
}

/** The dungeon: its icon (Raider.io's) and name in the site's language */
function Dungeon({ run }: { run: PveRun }) {
  const { name } = useI18n();
  // The dungeon's slug is its background picture's name (…/base/den-of-nalorakk.jpg)
  const slug = run.background_image_url?.match(/([^/]+)\.jpg$/)?.[1];
  return (
    <span className={styles.dungeon}>
      {run.icon_url && <img loading="lazy" src={run.icon_url} alt="" draggable={false} />}
      {slug ? name('dungeons', slug, run.dungeon) : run.dungeon}
    </span>
  );
}

/** "+25" and a star per keystone upgrade; over the timer, muted */
function Level({ run }: { run: PveRun }) {
  const upgrades = run.num_keystone_upgrades ?? 0;
  return (
    <span className={styles.level} data-depleted={upgrades === 0 || undefined}>
      +{run.mythic_level}
      {upgrades > 0 && <span className={styles.stars}>{'★'.repeat(upgrades)}</span>}
    </span>
  );
}
