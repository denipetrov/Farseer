import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { pveGuildRosterQuery, type GuildRef } from '@/api/pveGuild';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { useI18n } from '@/i18n/useI18n';
import { relativeTime } from '@/lib/ui/relativeTime';
import { classColorKey, resolveClass } from '@/lib/wow/classes';
import {
  memberRealmSlug,
  memberRole,
  membersByRank,
  rosterRepresentation,
} from '@/lib/pve/guild/guild';
import { resolveSpec } from '@/lib/wow/specs';
import { GuildSpecChart } from '@/components/pve/guild/GuildSpecChart/GuildSpecChart';
import styles from './GuildRoster.module.css';

const PAGE_SIZE = 50;

/**
 * The guild's members (the user, 2026-12-04): every one, asked for when the tab opens (a large
 * guild's is ~350 KB, never cached upstream). By rank, the guild master first: rank, the
 * character (race, class, spec, the name in the class colour, a link to their PvE page), role,
 * achievement points, when Raider.io last read them. A rank can be picked; 50 a page. Above
 * the table, the spec representation chart (SpecBarChart) over the members shown (the user,
 * 2026-12-04, as Raider.io's class bars), each bar opening the spec's Mythic+ board.
 */
export function GuildRoster({ guild }: { guild: GuildRef }) {
  const { t, locale } = useI18n();
  const roster = useQuery(pveGuildRosterQuery(guild));
  const [rank, setRank] = useState('all');
  const [page, setPage] = useState(1);
  const members = useMemo(() => membersByRank(roster.data?.members ?? []), [roster.data]);
  const ranks = useMemo(() => [...new Set(members.map((m) => m.rank))], [members]);

  if (roster.isError)
    return (
      <p className={styles.message} role="alert">
        {t('widget.unavailable')}
      </p>
    );
  if (!roster.data) return <LoadingDots />;

  const shown = rank === 'all' ? members : members.filter((m) => String(m.rank) === rank);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const rankName = (r: number) =>
    r === 0 ? t('guild.master') : t('guild.rankN', { rank: String(r) });

  return (
    <section className={styles.roster}>
      <header className={styles.head}>
        <SectionTitle icon="nav/character">{t('guild.tab.roster')}</SectionTitle>
        <SeasonSelect
          label={t('guild.rankFilter')}
          options={[
            { value: 'all', label: t('guild.allRanks') },
            ...ranks.map((r) => ({ value: String(r), label: rankName(r) })),
          ]}
          value={rank}
          onChange={(v) => {
            setRank(v);
            setPage(1);
          }}
        />
      </header>

      <GuildSpecChart specs={rosterRepresentation(shown)} count={shown.length} />

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('guild.rank')}</th>
              <th scope="col" className={styles.left}>
                {t('guild.character')}
              </th>
              <th scope="col">{t('run.role')}</th>
              <th scope="col">{t('guild.achievements')}</th>
              <th scope="col">{t('guild.lastSeen')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const c = m.character;
              const cls = resolveClass(c.class ?? null);
              const spec = c.active_spec_name ? resolveSpec(c.active_spec_name, cls?.id) : null;
              const role = memberRole(m);
              return (
                <tr key={`${c.region}/${c.realm}/${c.name}`}>
                  <td className={styles.rank} data-master={m.rank === 0 || undefined}>
                    {rankName(m.rank)}
                  </td>
                  <td className={styles.left}>
                    <span className={styles.character}>
                      <RaceIcon race={c.race} gender={c.gender} faction={c.faction} size="sm" />
                      <ClassIcon cls={cls?.id ?? c.class} size="sm" />
                      {spec && <SpecIcon spec={spec.id} cls={cls?.id} size="sm" />}
                      <PveCharacterLink
                        className={styles.name}
                        data-class-color={classColorKey(cls?.id ?? c.class)}
                        region={c.region}
                        realm={memberRealmSlug(m)}
                        name={c.name}
                      >
                        {c.name}
                      </PveCharacterLink>
                      <span className={styles.realm}>{c.realm}</span>
                    </span>
                  </td>
                  <td>{role ? <RoleIcon role={role} size="sm" /> : '–'}</td>
                  <td>{c.achievement_points?.toLocaleString(locale.htmlLang) ?? '–'}</td>
                  <td
                    className={styles.muted}
                    title={
                      c.last_crawled_at
                        ? new Date(c.last_crawled_at).toLocaleString(locale.htmlLang)
                        : undefined
                    }
                  >
                    {c.last_crawled_at ? relativeTime(c.last_crawled_at, locale.htmlLang) : '–'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <Pagination page={current} totalPages={pages} total={shown.length} onChange={setPage} />
      )}
    </section>
  );
}
