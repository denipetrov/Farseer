import { Fragment, useState } from 'react';
import type { MplusRunMember } from '@/api/pve';
import { GearLoadout, type GearView } from '@/components/character/gear/GearLoadout/GearLoadout';
import { ItemIcon } from '@/components/character/gear/ItemIcon/ItemIcon';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { TalentIcon } from '@/components/character/talents/TalentIcon/TalentIcon';
import {
  TalentLoadout,
  type TalentView,
} from '@/components/character/talents/TalentLoadout/TalentLoadout';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { useI18n } from '@/i18n/useI18n';
import {
  gear,
  partyOrder,
  talentSummary,
  talentTrees,
  tierSet,
  trinkets,
  type Talent,
} from '@/lib/pve/mplusRun';
import { classColorKey } from '@/lib/wow/classes';
import { renamedCharacter } from '@/lib/character/characterNames';
import { wowheadTalentUrl } from '@/lib/character/talents';
import styles from './RunRoster.module.css';

/** A player of a run or a raid kill; a kill's carry their notable auras too */
export type RosterMember = MplusRunMember & {
  auras?: readonly { id: number; name: string; icon: string | null }[];
};

/**
 * A group's players, a row each (a Mythic+ run's party, MplusRunWidget; a guild's raid kill,
 * GuildBossKill): role, the player (spec, name in the class colour, a link to their PvE page),
 * item level, trinkets, tier pieces, a summary of the class, spec and hero talents (the
 * important and choice nodes), their season score (runs only: `score`), and their loadout on
 * Wowhead's talent calculator. A row opens to the player's gear and every talent of the three
 * trees (GearLoadout, TalentLoadout; each switch one choice for the whole group), and a kill's
 * notable auras. Every icon tells what it is on hover.
 */
export function RunRoster({
  roster,
  score = true,
  legacy = false,
  linked = true,
}: {
  roster: readonly RosterMember[];
  /** The season score column (a run's players have one) */
  score?: boolean;
  /**
   * The talents are an earlier expansion's (a guild's old kill; the user, 2026-12-04): no
   * full tree and no Wowhead link, neither reads them any more. Compact still works.
   */
  legacy?: boolean;
  /** Off on a finished season's board (the archives open no character; the user, 2026-12-15) */
  linked?: boolean;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [talentView, setTalentView] = useState<TalentView>('compact');
  const [gearView, setGearView] = useState<GearView>('compact');
  const num = (n: number, digits = 0) =>
    n.toLocaleString(locale.htmlLang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const toggle = (i: number) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  return (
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
            {score && <th scope="col">{t('mplus.score')}</th>}
            <th scope="col">{t('widget.talents')}</th>
          </tr>
        </thead>
        <tbody>
          {partyOrder(roster).map((m, i) => {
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
                    <Player member={m} linked={linked} />
                  </td>
                  <td>
                    {/* A raid kill's are averages ("334.312"): one decimal at most */}
                    {m.items?.item_level_equipped != null
                      ? m.items.item_level_equipped.toLocaleString(locale.htmlLang, {
                          maximumFractionDigits: 1,
                        })
                      : '–'}
                  </td>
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
                  {score && (
                    <td className={styles.score}>
                      {m.ranks?.score != null ? num(m.ranks.score, 1) : '–'}
                    </td>
                  )}
                  <td>
                    <LoadoutLink member={m} legacy={legacy} />
                  </td>
                </tr>
                {isOpen && (
                  <tr className={styles.details}>
                    <td colSpan={score ? 11 : 10}>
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
                          legacy={legacy}
                        />
                        {m.auras && m.auras.length > 0 && <Auras auras={m.auras} />}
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
  );
}

/** A kill's notable auras (Raider.io's pick), each named on hover */
function Auras({ auras }: { auras: NonNullable<RosterMember['auras']> }) {
  const { t } = useI18n();
  // Raider.io lists an aura once per source: each shown once
  const seen = new Set<number>();
  const list = auras.filter((a) => !seen.has(a.id) && seen.add(a.id));
  return (
    <section className={styles.auras} aria-label={t('guild.auras')}>
      <h4 className={styles.aurasTitle}>{t('guild.auras')}</h4>
      {/* As the talents: Wowhead's tooltip of the aura's spell on hover or focus */}
      <span className={styles.auraIcons}>
        {list.map((a) => (
          <TalentIcon
            key={a.id}
            talent={{
              spellId: a.id,
              name: a.name,
              icon: a.icon,
              rank: 1,
              maxRanks: 1,
              notable: false,
            }}
          />
        ))}
      </span>
    </section>
  );
}

/**
 * The player's talents on Wowhead's calculator, in a new tab (the PvP boards' button, the
 * user, 2026-11-30); dashed and inert when the run has no loadout code
 */
function LoadoutLink({ member: m, legacy }: { member: MplusRunMember; legacy: boolean }) {
  const { t, locale } = useI18n();
  const code =
    m.character.talentLoadout?.exportLoadoutText || m.character.talentLoadout?.loadoutText;
  const label = t('widget.loadoutLink', { name: m.character.name });
  const why = legacy ? t('talents.legacy') : t('widget.noLoadout');
  return code && !legacy ? (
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
    <span className={styles.loadout} role="img" aria-disabled aria-label={why} title={why}>
      <NavGlyph icon="nav/external" />
    </span>
  );
}

/**
 * The player: spec icon, the favorite star (the user, 2026-12-15; none where the name opens
 * nothing: the archives, a renamed character), the name in the class colour linking to
 * their Mythic+ page
 */
function Player({ member: m, linked }: { member: MplusRunMember; linked: boolean }) {
  const { t } = useI18n();
  const c = m.character;
  const renamed = renamedCharacter(c.name);
  return (
    <span className={styles.player}>
      {c.spec && <SpecIcon spec={c.spec.id} cls={c.class.id} size="sm" />}
      {!renamed && linked && (
        <FavoriteButton
          className={styles.star}
          target={{
            kind: 'pve',
            character: { region: c.region.slug, realm: c.realm.slug, name: c.name },
          }}
          name={c.name}
        />
      )}
      {renamed || !linked ? (
        // Renamed or moved since (the user, 2026-12-04): its old name, no page to open
        <span
          className={styles.name}
          data-class-color={classColorKey(c.class.id)}
          title={renamed ? t('run.renamed') : undefined}
        >
          {renamed ?? c.name}
        </span>
      ) : (
        <PveCharacterLink
          className={styles.name}
          data-class-color={classColorKey(c.class.id)}
          region={c.region.slug}
          realm={c.realm.slug}
          name={c.name}
        >
          {c.name}
        </PveCharacterLink>
      )}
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
