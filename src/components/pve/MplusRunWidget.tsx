import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Fragment, useState } from 'react';
import { ApiError } from '@/api/errors';
import { gameIconUrl, mplusRunQuery, type MplusRunMember } from '@/api/pve';
import { GameIcon } from '@/components/GameIcon';
import { GearLoadout, type GearView } from '@/components/gear/GearLoadout';
import { ItemIcon } from '@/components/gear/ItemIcon';
import { NavGlyph } from '@/components/NavGlyph';
import { RoleIcon } from '@/components/RoleIcon';
import { SpecIcon } from '@/components/SpecIcon';
import { TalentIcon } from '@/components/talents/TalentIcon';
import { TalentLoadout, type TalentView } from '@/components/talents/TalentLoadout';
import { WidgetFrame } from '@/components/widgets/Widget';
import { useI18n } from '@/i18n/useI18n';
import {
  gear,
  partyItemLevel,
  partyOrder,
  preciseClock,
  raiderIoImage,
  runPace,
  talentSummary,
  talentTrees,
  tierSet,
  trinkets,
  type Talent,
} from '@/lib/mplusRun';
import { iconUrl } from '@/lib/assets';
import { useSite } from '@/lib/site';
import { classColorKey } from '@/lib/wow/classes';
import { wowheadTalentUrl } from '@/lib/wow/talents';
import styles from './MplusRunWidget.module.css';

const ITEM_LEVEL_ART = iconUrl('info/item-level');
const SCORE_ART = iconUrl('info/tier-set');

/**
 * One Mythic+ run, as a widget (the user's design, 2026-11-30; used by the run page, and
 * meant for other places): `/pve/mplus-run`.
 * - The key: "+24 Altar of Fangs", when and how fast it was cleared, under or over the timer
 *   by how much; the week's affixes and the party's average item level.
 * - The party, a row each: role, the player (spec, name in the class colour, a link to their
 *   Mythic+ page), item level, trinkets, tier pieces, a summary of the class, spec and hero
 *   talents (the important and choice nodes), their season score, and their loadout on
 *   Wowhead's talent calculator (a new tab; as on the PvP boards). A row opens to the player's gear
 *   and every talent of the three trees: the compact gear and talent tree components
 *   (GearLoadout: compact icons, or GearDetailed's paper doll with the player's render). The
 *   talents switch between compact rows and the full trees (TalentLoadout). Each switch
 *   is one choice for the whole party.
 *   Every icon tells what it is on hover.
 */
export function MplusRunWidget({
  runId,
  season,
  permalink = false,
}: {
  runId: number;
  season?: string;
  /** Inside another page (the runs board's opened row): a link to the run's own page */
  permalink?: boolean;
}) {
  const site = useSite();
  const { t, locale } = useI18n();
  const run = useQuery({
    ...mplusRunQuery(runId, season),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [talentView, setTalentView] = useState<TalentView>('compact');
  const [gearView, setGearView] = useState<GearView>('compact');
  const data = run.data;

  if (run.isError) {
    const missing = run.error instanceof ApiError && run.error.status === 404;
    return (
      <WidgetFrame size="large" aria-label={t('run.title')}>
        <p className={styles.message} role={missing ? undefined : 'alert'}>
          {t(missing ? 'run.missing' : 'widget.unavailable')}
        </p>
      </WidgetFrame>
    );
  }
  if (!data) return <div className={styles.skeleton} aria-busy />;

  const pace = runPace(data.time_remaining_ms, data.keystone_time_ms);
  const ilvl = partyItemLevel(data);
  const num = (n: number, digits = 0) =>
    n.toLocaleString(locale.htmlLang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const percent = (share: number) =>
    share.toLocaleString(locale.htmlLang, { style: 'percent', maximumFractionDigits: 1 });
  const dungeonArt = raiderIoImage(data.dungeon.icon_url);
  const title = `+${data.mythic_level} ${data.dungeon.name}`;
  const toggle = (i: number) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  return (
    <WidgetFrame size="large" aria-label={title}>
      <header className={styles.head}>
        {permalink && (
          <Link
            className={styles.permalink}
            to="/$game/$locale/pve/mythic-plus/run/$runId"
            params={{ ...site, runId: String(runId) }}
            search={{ season }}
          >
            {t('run.permalink')}
            <span aria-hidden>→</span>
          </Link>
        )}
        <h2 className={styles.title}>
          {dungeonArt && <GameIcon src={dungeonArt} label="" />}
          <span>{title}</span>
        </h2>
        <p className={styles.summary}>
          {data.completed_at && data.clear_time_ms != null && (
            <span>
              {t('run.cleared', {
                when: relative(data.completed_at, locale.htmlLang),
                // The timer's seconds, never rounded up
                time: preciseClock(data.clear_time_ms).slice(0, 8),
              })}
            </span>
          )}
          {pace && (
            <span className={styles.pace} data-timed={pace.timed || undefined}>
              {t(pace.timed ? 'run.under' : 'run.over', {
                time: preciseClock(pace.diffMs),
                share: pace.share != null ? percent(pace.share) : '–',
              })}
            </span>
          )}
        </p>
        <ul className={styles.facts}>
          {data.weekly_modifiers.map((a) => {
            const src = gameIconUrl(a.icon);
            return (
              <li key={a.id} title={a.description}>
                {src && <img src={src} alt="" draggable={false} />}
                <strong>{a.name}</strong>
                <span>{t('run.affix')}</span>
              </li>
            );
          })}
          {ilvl != null && (
            <li>
              {/* The site's item level art (info/item-level), over the number as the affixes' */}
              {ITEM_LEVEL_ART && (
                <img className={styles.round} src={ITEM_LEVEL_ART} alt="" draggable={false} />
              )}
              <strong className={styles.bigNumber}>{num(ilvl, 1)}</strong>
              <span>{t('run.partyItemLevel')}</span>
            </li>
          )}
          {data.score != null && (
            <li>
              {/* The site's tier set art (info/tier-set), over the score */}
              {SCORE_ART && (
                <img className={styles.round} src={SCORE_ART} alt="" draggable={false} />
              )}
              <strong className={styles.bigNumber}>{num(data.score, 1)}</strong>
              <span>{t('run.score')}</span>
            </li>
          )}
        </ul>
      </header>

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.colToggle}>
                <span className="sr-only">{t('run.details')}</span>
              </th>
              <th scope="col">{t('run.role')}</th>
              <th scope="col" className={styles.colPlayer}>
                {t('widget.player')}
              </th>
              <th scope="col">{t('run.ilvl')}</th>
              <th scope="col">{t('run.trinkets')}</th>
              <th scope="col">{t('run.tier')}</th>
              <th scope="col">{t('run.classTalents')}</th>
              <th scope="col">{t('run.specTalents')}</th>
              <th scope="col">{t('run.heroTalents')}</th>
              <th scope="col">{t('mplus.score')}</th>
              <th scope="col">{t('widget.talents')}</th>
            </tr>
          </thead>
          <tbody>
            {partyOrder(data.roster).map((m, i) => {
              const trees = talentTrees(m.character.talentLoadout?.loadout);
              const tier = tierSet(m);
              // The set pieces worn: an item's card counts them
              const worn = gear(m).flatMap((g) => (g.tier ? [g.name] : []));
              const isOpen = open.has(i);
              return (
                <Fragment key={m.character.id}>
                  <tr className={styles.row} data-open={isOpen || undefined}>
                    <td className={styles.colToggle}>
                      <button
                        type="button"
                        className={styles.toggle}
                        aria-expanded={isOpen}
                        aria-label={t(isOpen ? 'run.hide' : 'run.show', { name: m.character.name })}
                        onClick={() => toggle(i)}
                      />
                    </td>
                    <td className={styles.colRole}>
                      <RoleIcon role={m.role} size="sm" />
                    </td>
                    <td className={styles.colPlayer}>
                      <Player member={m} />
                    </td>
                    <td>{m.items?.item_level_equipped ?? '–'}</td>
                    <td>
                      <span className={styles.icons}>
                        {trinkets(m).map((item, j) => (
                          <ItemIcon key={j} item={item} worn={worn} />
                        ))}
                      </span>
                    </td>
                    <td>
                      <span className={styles.icons}>
                        <span className={styles.pieces}>
                          {t('run.pieces', { count: tier.pieces })}
                        </span>
                        {tier.item && <ItemIcon item={tier.item} worn={worn} />}
                      </span>
                    </td>
                    <td className={styles.colTalents}>
                      <Talents list={talentSummary(trees.classTree)} />
                    </td>
                    <td className={styles.colTalents}>
                      <Talents list={talentSummary(trees.specTree)} />
                    </td>
                    <td className={styles.colTalents}>
                      <Talents list={talentSummary(trees.heroTree)} />
                    </td>
                    <td className={styles.score}>
                      {m.ranks?.score != null ? num(m.ranks.score, 1) : '–'}
                    </td>
                    <td>
                      <LoadoutLink member={m} />
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className={styles.details}>
                      <td colSpan={11}>
                        <div className={styles.detailsBody}>
                          <GearLoadout
                            character={{
                              region: m.character.region.slug,
                              realm: m.character.realm.slug,
                              name: m.character.name,
                            }}
                            items={m.items?.items ?? {}}
                            list={gear(m)}
                            worn={worn}
                            itemLevel={m.items?.item_level_equipped}
                            view={gearView}
                            onViewChange={setGearView}
                          />
                          <TalentLoadout
                            trees={trees}
                            specId={m.character.talentLoadout?.specId ?? m.character.spec?.id}
                            loadout={m.character.talentLoadout?.loadout}
                            heroSubTreeId={m.character.talentLoadout?.heroSubTreeId}
                            code={
                              m.character.talentLoadout?.exportLoadoutText ||
                              m.character.talentLoadout?.loadoutText
                            }
                            view={talentView}
                            onViewChange={setTalentView}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </WidgetFrame>
  );
}

/**
 * The player's talents on Wowhead's calculator, in a new tab (the PvP boards' button, the
 * user, 2026-11-30); dashed and inert when the run has no loadout code
 */
function LoadoutLink({ member: m }: { member: MplusRunMember }) {
  const { t, locale } = useI18n();
  const code =
    m.character.talentLoadout?.exportLoadoutText || m.character.talentLoadout?.loadoutText;
  const label = t('widget.loadoutLink', { name: m.character.name });
  return code ? (
    <a
      className={styles.loadout}
      href={wowheadTalentUrl(code, locale.slug)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
    >
      <NavGlyph icon="nav/external" />
    </a>
  ) : (
    <span
      className={styles.loadout}
      role="img"
      aria-disabled
      aria-label={t('widget.noLoadout')}
      title={t('widget.noLoadout')}
    >
      <NavGlyph icon="nav/external" />
    </span>
  );
}

/** "3 weeks ago", in the page's language */
function relative(iso: string, lang: string): string {
  const seconds = (Date.parse(iso) - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  const fmt = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  for (const [unit, size] of steps)
    if (Math.abs(seconds) >= size) return fmt.format(Math.round(seconds / size), unit);
  return fmt.format(Math.round(seconds), 'second');
}

/** The player: spec icon, the name in the class colour linking to their Mythic+ page */
function Player({ member: m }: { member: MplusRunMember }) {
  const site = useSite();
  const c = m.character;
  return (
    <span className={styles.player}>
      {c.spec && <SpecIcon spec={c.spec.id} cls={c.class.id} size="sm" />}
      <Link
        className={styles.name}
        data-class-color={classColorKey(c.class.id)}
        to="/$game/$locale/pve/character/$region/$realm/$name"
        params={{ ...site, region: c.region.slug, realm: c.realm.slug, name: c.name }}
      >
        {c.name}
      </Link>
    </span>
  );
}

function Talents({ list }: { list: readonly Talent[] }) {
  return (
    <span className={styles.icons}>
      {list.map((talent, i) => (
        <TalentIcon key={i} talent={talent} />
      ))}
    </span>
  );
}
