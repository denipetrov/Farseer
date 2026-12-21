import { useQuery } from '@/api/useQuery';
import { createContext, useContext, useId, type CSSProperties, type ReactNode } from 'react';
import { gameIconUrl, type MplusTalentPick } from '@/api/pve';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { GamePicture } from '@/components/icons/GamePicture/GamePicture';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { useCompareMarks } from '@/components/compare/compareContext';
import { nodeKey, talentKey, talentsFor } from '@/lib/compare/compare';
import { useI18n } from '@/i18n/useI18n';
import {
  playerTrees,
  talentTreesQuery,
  type LaidNode,
  type LaidTree,
  type TreeEntry,
} from '@/lib/character/talentTree';
import { talentBackgroundUrl } from '@/lib/character/talentBackgrounds';
import { SpellCard } from '@/components/character/talents/TalentIcon/TalentIcon';
import styles from './TalentTreesFull.module.css';

/** How far a link stops short of a node's centre, in grid steps (the node's half width) */
const NODE_RADIUS = 0.34;

/**
 * A player's full talent trees (the user, 2026-11-30): the class tree, the hero tree they
 * chose and the spec tree side by side, as in game. Every node in its place: picked ones
 * framed in gold ("1/1"; green while ranks are left), the rest framed in grey, their art
 * greyed and darkened (the user's filter); links between picked nodes in gold. Square nodes are
 * abilities, round ones passives, octagons choices (an unpicked choice shows both halves).
 * Each node's card is Wowhead's tooltip (both talents of an unpicked choice).
 *
 * The trees are Raidbots' copy of the game's (talentTree.ts); the picks Raider.io's.
 * Behind them, the spec's art (the user's, as Wowhead's calculator: talentBackgrounds.ts).
 * Scales with its width: three trees in a row, stacked when narrow.
 */
export function TalentTreesFull({
  specId,
  loadout,
  heroSubTreeId,
}: {
  specId: number | null | undefined;
  loadout: readonly MplusTalentPick[] | undefined;
  heroSubTreeId: number | null | undefined;
}) {
  const { t, name } = useI18n();
  const trees = useQuery(talentTreesQuery(specId));
  // In a comparison: the other character's picks for this spec (compare.ts)
  const other = useCompareMarks();
  const compareWith = other && specId ? talentsFor(other, specId) : null;
  if (specId != null && trees.isPending) return <div className={styles.skeleton} aria-busy />;
  const laid = playerTrees(trees.data, loadout, heroSubTreeId);
  if (!laid) return <p className={styles.message}>{t('talents.unavailable')}</p>;
  const hero = laid.heroTree;
  const art = talentBackgroundUrl(specId);
  // The spec's art: a data value, so a custom property (read by the CSS)
  const backdrop = art ? ({ '--art': `url("${art}")` } as CSSProperties) : undefined;
  return (
    <ComparedTalents.Provider value={compareWith}>
      <div className={styles.wrap} data-art={art ? '' : undefined} style={backdrop}>
        <div className={styles.trees}>
          <Tree tree={laid.classTree} title={t('run.classTalents')} />
          {hero && (
            <Tree
              tree={hero}
              hero
              title={
                <>
                  <HeroTalentIcon tree={{ id: hero.id, name: hero.name }} size="lg" />
                  {name('heroTalents', hero.id, hero.name)}
                </>
              }
            />
          )}
          <Tree tree={laid.specTree} title={t('run.specTalents')} />
        </div>
      </div>
    </ComparedTalents.Provider>
  );
}

function Tree({ tree, title, hero = false }: { tree: LaidTree; title: ReactNode; hero?: boolean }) {
  const id = useId();
  if (!tree.nodes.length) return null;
  // Its grid's size: the only styles from data (custom properties, read by the CSS)
  const size = { '--cols': tree.cols, '--rows': tree.rows } as CSSProperties;
  return (
    <section className={styles.tree} data-hero={hero || undefined} style={size}>
      <h3 className={styles.title}>{title}</h3>
      <div className={styles.canvas}>
        <svg
          className={styles.lines}
          viewBox={`0 0 ${tree.cols} ${tree.rows}`}
          preserveAspectRatio="none"
          aria-hidden
        >
          <defs>
            {(['on', 'off'] as const).map((k) => (
              <marker
                key={k}
                id={`${id}-${k}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="0.16"
                markerHeight="0.16"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M0 0L10 5L0 10z" className={styles[k]} />
              </marker>
            ))}
          </defs>
          {tree.edges.map((e, i) => {
            const [x1, y1, x2, y2] = shorten(e.from, e.to);
            const k = e.active ? 'on' : 'off';
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                className={styles[k]}
                markerEnd={`url(#${id}-${k})`}
              />
            );
          })}
        </svg>
        {tree.nodes.map((n) => (
          <Node key={n.id} node={n} />
        ))}
      </div>
    </section>
  );
}

/** A link from one node's edge to the other's, between their centres */
function shorten(
  a: { col: number; row: number },
  b: { col: number; row: number },
): [number, number, number, number] {
  const [ax, ay, bx, by] = [a.col + 0.5, a.row + 0.5, b.col + 0.5, b.row + 0.5];
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const [dx, dy] = [((bx - ax) / len) * NODE_RADIUS, ((by - ay) / len) * NODE_RADIUS];
  return [ax + dx, ay + dy, bx - dx, by - dy];
}

/** The other character's picks in a comparison (null outside one): each picked node is marked */
const ComparedTalents = createContext<ReadonlySet<string> | null>(null);

function Node({ node }: { node: LaidNode }) {
  const compareWith = useContext(ComparedTalents);
  // Same (green) when the other picked this node and the same talent on it; an apex talent,
  // or a pick whose talent Blizzard did not name (`node:`), counts by its node
  const compared =
    // A talent every character of the spec is given is the same on both: not marked
    compareWith && node.state !== 'open' && !node.given
      ? (
          node.apex
            ? compareWith.has(nodeKey(node.id))
            : compareWith.has(talentKey(node.id, node.picked?.spellId)) ||
              compareWith.has(talentKey(node.id, null))
        )
        ? 'same'
        : 'diff'
      : undefined;
  const { t } = useI18n();
  const names = node.shown.map((e) => e.name ?? '').join(' / ');
  const ranks = node.state !== 'open' ? `${node.rank}/${node.maxRanks}` : null;
  const place = { '--col': node.col, '--row': node.row } as CSSProperties;
  return (
    <span className={styles.place} data-apex={node.apex || undefined} style={place}>
      <HoverIcon
        label={ranks ? `${names} ${ranks}` : t('talents.notPicked', { name: names })}
        className={styles.node}
        data={{ 'data-shape': node.shape, 'data-state': node.state, 'data-compare': compared }}
        card={() => <NodeCard entries={node.shown} />}
      >
        <span className={styles.frame} />
        <span className={styles.art}>
          {node.shown.map((e) => {
            const src = gameIconUrl(e.icon);
            return src ? <GamePicture key={e.id} src={src} /> : null;
          })}
        </span>
        {ranks && <span className={styles.ranks}>{ranks}</span>}
      </HoverIcon>
    </span>
  );
}

/** The talent's card; an unpicked choice: both talents' */
function NodeCard({ entries }: { entries: readonly TreeEntry[] }) {
  return (
    <span className={styles.card}>
      {entries.map((e) => (
        <SpellCard key={e.id} spellId={e.spellId ?? null} name={e.name ?? ''} />
      ))}
    </span>
  );
}
