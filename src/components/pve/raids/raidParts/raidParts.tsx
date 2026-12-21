import { GuildLink } from '@/components/character/characterLinks';
import { Link, type LinkOptions } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { PveGuildRef } from '@/api/pve';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { GuildLine } from '@/components/pve/guild/GuildLine/GuildLine';
import { CompareToggle } from '@/components/widgets/CompareToggle/CompareToggle';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import {
  PODIUM,
  RAID_DIFFICULTIES,
  RAID_REGIONS,
  type RaidDifficulty,
  type RaidRegion,
  type RaidSearch,
} from '@/lib/pve/raids/raids';
import styles from './raidParts.module.css';

/**
 * The raid pages' shared parts (Hall of Fame, a boss's rankings): the region and
 * difficulty bar, the place badges, a guild, and the three-place podium.
 */

/** A link's options for the page with some of the view changed */
type LinkFor = (next: RaidSearch) => LinkOptions;

/**
 * The region tabs (no China: the raid boards have none) and the difficulty tabs, each with
 * its art. `linkFor` builds the page's own link with the region or difficulty changed.
 */
export function RaidTabs({
  region,
  difficulty,
  linkFor,
}: {
  region: RaidRegion;
  /** The difficulty shown (the URL's, else the one Soulseeker answered at) */
  difficulty: RaidDifficulty | undefined;
  linkFor: LinkFor;
}) {
  const { t } = useI18n();
  return (
    <div className={tabBar.bar} data-dense>
      <nav className={tabBar.group} aria-label={t('widget.region')}>
        {RAID_REGIONS.map((r) => (
          <Link
            key={r}
            className={tabBar.tab}
            {...linkFor({ region: r === 'world' ? undefined : r })}
            aria-current={r === region ? 'page' : undefined}
          >
            {regionLabel(t, r)}
          </Link>
        ))}
      </nav>
      <nav className={tabBar.group} aria-label={t('difficulty.label')}>
        {RAID_DIFFICULTIES.map((d) => (
          <Link
            key={d}
            className={tabBar.tab}
            {...linkFor({ difficulty: d })}
            aria-current={d === difficulty ? 'page' : undefined}
          >
            {/* The difficulty's art (icons/difficulty), beside its name */}
            <DifficultyIcon difficulty={d} />
            <span>{t(`difficulty.${d}`)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** A difficulty's art (`icons/difficulty/<d>.webp`), as given */
export function DifficultyIcon({ difficulty }: { difficulty: RaidDifficulty }) {
  const src = iconUrl(`difficulty/${difficulty}`);
  return src ? (
    <img loading="lazy" className={styles.difficulty} src={src} alt="" draggable={false} />
  ) : null;
}

/** A place's badge (`places/place-1…3`, its number drawn in), as given */
export function Place({ place, size = 'md' }: { place: number; size?: 'sm' | 'md' | 'lg' }) {
  const { t } = useI18n();
  const src = iconUrl(`places/place-${place}`);
  const label = t('hof.place', { place });
  return src ? (
    <img
      loading="lazy"
      className={styles.place}
      data-size={size}
      src={src}
      alt={label}
      draggable={false}
    />
  ) : (
    <span className={styles.place} data-size={size}>
      {place}
    </span>
  );
}

/**
 * A guild as everywhere (logo, name, realm, faction), linking to its page when known, with
 * its favorite star before it (the user, 2026-12-15). `colored`: the name in its faction's
 * colour.
 */
export function RaidGuild({
  guild,
  size,
  colored,
}: {
  guild: PveGuildRef;
  size?: 'sm' | 'md';
  colored?: boolean;
}) {
  const { t } = useI18n();
  const line = (
    <GuildLine
      name={guild.name ?? t('hof.unknownGuild')}
      realm={guild.realm ?? guild.realmSlug ?? ''}
      region={guild.region ?? ''}
      logo={guild.logo}
      faction={guild.faction}
      size={size}
      factionColored={colored}
    />
  );
  if (!guild.name || !guild.realmSlug || !guild.region) return line;
  return (
    <span className={styles.guildRow}>
      <FavoriteButton
        target={{
          kind: 'guild',
          guild: { id: guild.id, region: guild.region, realm: guild.realmSlug, name: guild.name },
        }}
        name={guild.name}
      />
      <GuildLink
        className={styles.guildLink}
        region={guild.region}
        realm={guild.realmSlug}
        name={guild.name}
      >
        {line}
      </GuildLink>
    </span>
  );
}

/**
 * Three cards side by side, a place's badge over each (TBA where `entries[i]` is null):
 * the Hall of Fame's leaders, a boss's first kills
 */
export function Podium({ entries, stale }: { entries: (ReactNode | null)[]; stale?: boolean }) {
  const { t } = useI18n();
  return (
    <ol className={styles.podium} data-stale={stale || undefined}>
      {PODIUM.map((place) => (
        <li key={place} className={styles.leader}>
          <Place place={place} size="lg" />
          {entries[place - 1] ?? <span className={styles.tba}>{t('hof.tba')}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * A guild's mark for the guild comparison (the user, 2026-12-04: the raid and boss rankings'
 * Compare column, as the Mythic+ board's for characters); nothing for a guild without an address
 */
export function GuildCompareToggle({ guild }: { guild: PveGuildRef }) {
  if (!guild.name || !guild.realmSlug || !guild.region) return null;
  return <CompareToggle who={{ region: guild.region, realm: guild.realmSlug, name: guild.name }} />;
}

/** A raid board row's opener (its first column): a triangle, down when open */
export function RowToggle({
  open,
  label,
  onToggle,
}: {
  open: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-expanded={open}
      aria-label={label}
      onClick={onToggle}
    />
  );
}

/** The openers' column title: for screen readers only, the same width on every board */
export function RowToggleHead({ label }: { label: string }) {
  return (
    <th scope="col" className={styles.colToggle}>
      <span className="sr-only">{label}</span>
    </th>
  );
}

/** A row's opener cell (empty for a row that does not open) */
export function RowToggleCell({ children }: { children?: ReactNode }) {
  return <td className={styles.colToggle}>{children}</td>;
}
