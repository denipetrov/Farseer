import { useNumber } from '@/lib/ui/useNumber';
import type { CSSProperties, ReactNode } from 'react';
import { useQuery } from '@/api/useQuery';
import { raidIconUrl, raidName, raidsQuery } from '@/api/pve';
import { useLfgActions, type CharacterCard, type ListingView } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import { modeOfType } from '@/lib/lfg/lfg';
import { lfgErrorKey } from '@/lib/lfg/lfgText';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { relativeTime } from '@/lib/ui/relativeTime';
import { CharacterLine } from '@/components/character/CharacterLine/CharacterLine';
import { LfgButton } from '@/components/lfg/LfgButton/LfgButton';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import styles from './GroupTable.module.css';

/** A row: a player in the group (the leader first) or asking to join */
interface Member {
  /** The request's id; null for the leader */
  id: string | null;
  character: CharacterCard;
  battletag: string | null;
  note: string | null;
  /** When they asked (the leader: when the listing was posted) */
  at: string;
}

/**
 * A listing's players as a table (the user, 2026-12-17): the character (its name opens the
 * overlay on the listing's side), item level, what the listing is about in its own column (the
 * bracket's rating in its rank's colour; the Mythic+ score in Raider.io's colour; raid
 * progress), the BattleTag where Soulseeker gives it, the note, when they asked, and the
 * poster's buttons. `group`: the leader and the approved players; `requests`: those waiting.
 */
export function GroupTable({
  listing: l,
  kind,
}: {
  listing: ListingView;
  kind: 'group' | 'requests';
}) {
  const { t, locale } = useI18n();
  const { decide } = useLfgActions();
  const mode = modeOfType(l.type);
  const owner = l.viewer.isOwner;
  const num = useNumber();

  const members: Member[] =
    kind === 'group'
      ? [
          {
            id: null,
            character: l.owner.character,
            battletag: l.owner.battletag,
            note: null,
            at: l.createdAt,
          },
          ...l.approved.map((r) => ({ ...r, at: r.requestedAt })),
        ]
      : (l.pending ?? []).map((r) => ({ ...r, at: r.requestedAt }));

  /** The listing's own columns: what matters for it */
  const stats: { key: string; label: ReactNode; cell: (c: CharacterCard) => ReactNode }[] = [];
  if (l.type === 'pvp') {
    const bracket = l.details.bracket;
    stats.push({
      key: 'rating',
      label: t(`bracket.${bracket}`),
      cell: (c) =>
        c.pvpRating == null ? null : (
          <span
            className={styles.rating}
            data-rank={rankForRating({ rating: c.pvpRating, bracket }).id}
          >
            {num(c.pvpRating)}
          </span>
        ),
    });
  }
  if (l.type === 'mplus' || l.type === 'guild')
    stats.push({
      key: 'score',
      label: t('lfg.score'),
      cell: (c) =>
        c.mplusScore == null ? null : (
          <span
            className={styles.score}
            // Raider.io's colour for the score: data, through a custom property
            style={
              c.mplusScoreColor
                ? ({ '--score-color': c.mplusScoreColor } as CSSProperties)
                : undefined
            }
          >
            {c.mplusScore.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 })}
          </span>
        ),
    });
  if (l.type === 'raid' || l.type === 'guild')
    stats.push({
      key: 'progress',
      // Which raid: the listing's, or (a guild's) the one Soulseeker read (the user, 2026-12-17)
      label: (
        <ProgressHead
          raid={
            l.type === 'raid'
              ? l.details.raid.slug
              : (members.find((m) => m.character.raidProgress)?.character.raidProgress?.raid ??
                null)
          }
        />
      ),
      cell: (c) => c.raidProgress?.summary ?? null,
    });

  const showTags = members.some((m) => m.battletag);
  const showNotes = members.some((m) => m.note);
  const actions = owner;
  const failed =
    decide.isError && members.some((m) => m.id && m.id === decide.variables?.requestId);

  return (
    <>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr className={styles.headRow}>
              <th className={styles.left}>{t('lfg.form.character')}</th>
              <th>{t('lfg.itemLevel')}</th>
              {stats.map((s) => (
                <th key={s.key}>{s.label}</th>
              ))}
              {showTags && <th className={styles.left}>{t('lfg.col.battletag')}</th>}
              {showNotes && <th className={styles.left}>{t('lfg.note')}</th>}
              <th>{t(kind === 'group' ? 'lfg.col.joined' : 'lfg.col.asked')}</th>
              {actions && <th aria-label={t('lfg.col.actions')} />}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const c = m.character;
              const busy = decide.isPending && decide.variables?.requestId === m.id;
              const act = (verdict: 'approve' | 'reject') =>
                m.id && decide.mutate({ id: l.id, requestId: m.id, verdict });
              return (
                <tr key={m.id ?? 'leader'} className={styles.row}>
                  <td className={styles.left}>
                    <CharacterLine
                      name={c.characterName}
                      realm={c.realmName}
                      region={c.region}
                      race={c.race}
                      cls={c.class}
                      spec={c.spec}
                      gender={c.gender}
                      showHeroTalent={false}
                      showFaction={false}
                      link={{ mode, realm: c.realmSlug }}
                      afterName={
                        m.id == null ? (
                          <span className={styles.leader}>{t('lfg.leader')}</span>
                        ) : undefined
                      }
                    />
                  </td>
                  <td className={styles.number}>{c.itemLevel ?? '–'}</td>
                  {stats.map((s) => (
                    <td key={s.key} className={styles.number}>
                      {s.cell(c) ?? '–'}
                    </td>
                  ))}
                  {showTags && <td className={styles.left}>{m.battletag}</td>}
                  {showNotes && (
                    // The player's own words: text only, line breaks kept
                    <td className={`${styles.left} ${styles.note}`}>{m.note}</td>
                  )}
                  <td className={styles.when}>{relativeTime(m.at, locale.htmlLang)}</td>
                  {actions && (
                    <td className={styles.actions}>
                      {m.id != null && (
                        <span className={styles.buttons}>
                          {/* Icons only (the user, 2026-12-17): a check to approve, an X to
                              reject or remove; their names on hover and for screen readers */}
                          {kind === 'requests' && (
                            <LfgButton
                              tone="success"
                              icon
                              aria-label={t('lfg.approve')}
                              title={t('lfg.approve')}
                              disabled={busy || l.full}
                              onClick={() => act('approve')}
                            >
                              <NavGlyph icon="nav/check" />
                            </LfgButton>
                          )}
                          <LfgButton
                            tone="danger"
                            icon
                            aria-label={t(kind === 'requests' ? 'lfg.reject' : 'lfg.removePlayer')}
                            title={t(kind === 'requests' ? 'lfg.reject' : 'lfg.removePlayer')}
                            disabled={busy}
                            onClick={() => act('reject')}
                          >
                            <NavGlyph icon="nav/close" />
                          </LfgButton>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {failed && (
        <p className={styles.error} role="alert">
          {t(lfgErrorKey(decide.error))}
        </p>
      )}
    </>
  );
}

/** "Progress" over the raid it is in: its icon and name */
function ProgressHead({ raid }: { raid: string | null }) {
  const { t, names } = useI18n();
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const known = raid ? catalogue?.find((r) => r.slug === raid) : undefined;
  const icon = raid ? raidIconUrl(known ?? { slug: raid, icon: null }) : null;
  return (
    <span className={styles.progressHead}>
      {t('lfg.progress')}
      {raid && (
        <span className={styles.progressRaid}>
          {icon && <img loading="lazy" src={icon} alt="" />}
          {known ? raidName(names, known) : raid}
        </span>
      )}
    </span>
  );
}
