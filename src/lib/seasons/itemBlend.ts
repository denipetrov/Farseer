/**
 * How an exported character's item pieces are drawn (the user's druid shoulders,
 * 2026-12-09: solid rectangles where an effect or a cut-out should be). wow.export's
 * character OBJ writes each item piece as a group, "Shoulder (L)_Item28129_3", but not how
 * it blends: that is in the item model's own meta JSON (an M2 exported with "Export M2
 * meta"). The upload (wow-export-gear's upload-r2.mjs) matches them here and stores the result
 * beside each model as <model>.blend.json, which the 3D viewer reads.
 *
 * A group's number counts the item model's visible submeshes in order (hidden ones
 * skipped), so the groups are matched to the submeshes by triangle count, in order. A
 * submesh is drawn as its first texture unit's material blends, as wow.export does.
 */

/** The parts of an item model's meta JSON (wow.export 0.2.21) read here */
export interface ItemMeta {
  fileName: string;
  materials: { blendingMode: number }[];
  /** Each texture's type: 0 named in the model, 1 the body, 2 the item's skin, 3+ its layers */
  textureTypes?: number[];
  /** Texture units' textures, from their `textureComboIndex` on */
  textureCombos?: number[];
  /** Colour animations; their alpha fades the texture units that name them (`colorIndex`) */
  colors?: { alpha: AlphaTrack }[];
  /** Transparency animations, through `transparencyLookup` (`textureWeightComboIndex`) */
  textureWeights?: AlphaTrack[];
  transparencyLookup?: number[];
  skin: {
    subMeshes: { triangleCount: number }[];
    textureUnits: {
      skinSectionIndex: number;
      materialIndex: number;
      textureComboIndex?: number;
      colorIndex?: number;
      textureWeightComboIndex?: number;
    }[];
  };
}

/**
 * An M2 animation track of an alpha (0–32767): keyframes per animation (the stand first),
 * or a single loop of its own (`globalSeq`). Interpolation 0 holds each value, 1 is linear.
 */
export interface AlphaTrack {
  interpolation: number;
  timestamps: number[][];
  values: number[][];
}

/**
 * The blending mode a piece faded out while the figure stands is given here: hidden. Its
 * alpha, averaged over the stand animation (or its own loop), is under half: the warlock
 * S3/S21 helms' wings (0 the whole stand; they open in other animations), the monk
 * S14/S15 shoulders' dragons (shown 5 s in 50). wow.export's preview, the stand's first
 * frame, leaves them out; its OBJ has them whole. A piece shown most of the loop (the mage
 * S17 crest, from 2 s to 13 s of 17) is drawn.
 */
export const FADED_OUT = 98;

/** How visible a track keeps its piece over the stand (or its own loop): 0–1 */
export function standAlpha(track: AlphaTrack | undefined): number {
  const times = track?.timestamps[0] ?? [];
  const values = track?.values[0] ?? [];
  if (!values.length) return 1;
  const at = (i: number) => Math.min(Math.max(values[i]! / 32767, 0), 1);
  const span = times.length > 1 ? times.at(-1)! - times[0]! : 0;
  if (span <= 0) return at(0);
  let sum = 0;
  for (let i = 0; i + 1 < times.length; i++) {
    const dt = times[i + 1]! - times[i]!;
    sum += track!.interpolation === 0 ? at(i) * dt : ((at(i) + at(i + 1)) / 2) * dt;
  }
  return sum / span;
}

/**
 * The blending mode an effect layer is given here: hidden. A see-through piece (alpha, 2)
 * drawn with one of the item's extra layers (texture type 3 and up, from its display:
 * flames, smoke, swirls) is an effect the game scrolls and pulses; frozen in an OBJ it is a
 * sheet over the armor (the user, 2026-12-09: the S38 hunter's green swirls, the S42 death
 * knight's red flames). The armor itself draws with its skin (2) or a texture it names (0).
 */
export const EFFECT_LAYER = 99;

/** How a piece is drawn: as it is, cut out by its texture's alpha, see-through, or not */
export type PieceDraw = 'opaque' | 'cutout' | 'blend' | 'hide';

/**
 * An M2 blending mode → how it is drawn here. 0 opaque; 1 alpha key; 2 alpha; 3 and up are
 * additive and modulate effects (glows, sheens) whose textures the character OBJ doesn't
 * carry (the piece borrows the item's own), so they are left out.
 */
export function pieceDraw(blendingMode: number): PieceDraw {
  if (blendingMode === 0) return 'opaque';
  if (blendingMode === 1) return 'cutout';
  if (blendingMode === 2) return 'blend';
  return 'hide';
}

/** wow.export's alpha key threshold (its own preview's) */
export const CUTOUT_ALPHA = 0.502;

/** An item model's submeshes: triangles, and the blending mode each is drawn with */
export function submeshBlends(meta: ItemMeta): { triangles: number; blendingMode: number }[] {
  return meta.skin.subMeshes.map((s, i) => {
    const unit = meta.skin.textureUnits.find((u) => u.skinSectionIndex === i);
    const blendingMode = (unit && meta.materials[unit.materialIndex]?.blendingMode) ?? 0;
    const texture =
      unit?.textureComboIndex !== undefined
        ? meta.textureCombos?.[unit.textureComboIndex]
        : undefined;
    const type = texture !== undefined ? meta.textureTypes?.[texture] : undefined;
    const weight = unit?.textureWeightComboIndex;
    const alpha =
      standAlpha(
        unit?.colorIndex !== undefined ? meta.colors?.[unit.colorIndex]?.alpha : undefined,
      ) *
      standAlpha(
        weight !== undefined
          ? meta.textureWeights?.[meta.transparencyLookup?.[weight] ?? -1]
          : undefined,
      );
    return {
      triangles: s.triangleCount / 3,
      blendingMode:
        alpha < 0.5
          ? FADED_OUT
          : blendingMode === 2 && type !== undefined && type >= 3
            ? EFFECT_LAYER
            : blendingMode,
    };
  });
}

/**
 * The model an item's pieces (their triangle counts, in order) come from, and the submesh
 * each piece is: the first model they match, every piece one of its submeshes, in order. A
 * model with exactly as many submeshes is tried first; then one with as many submeshes
 * nearly all alike, by position. Null when none matches.
 */
export function pieceMatch<M extends ItemMeta>(
  pieces: readonly number[],
  metas: readonly M[],
): { meta: M; submeshes: number[] } | null {
  const models = metas.map((meta) => ({ meta, subs: submeshBlends(meta) }));
  const ordered = [
    ...models.filter((m) => m.subs.length === pieces.length),
    ...models.filter((m) => m.subs.length !== pieces.length),
  ];
  for (const { meta, subs } of ordered) {
    const submeshes: number[] = [];
    let at = 0;
    for (const triangles of pieces) {
      while (at < subs.length && subs[at]!.triangles !== triangles) at++;
      if (at === subs.length) break;
      submeshes.push(at++);
    }
    if (submeshes.length === pieces.length) return { meta, submeshes };
  }
  // The same pieces with one or two drawn in another variant (the season 41 shaman helm:
  // its first piece 320 triangles in the character, 56 in the model): by position, when
  // at most a quarter differ (at least 4 pieces, so a short model can't match by chance)
  for (const { meta, subs } of models) {
    if (subs.length !== pieces.length || subs.length < 4) continue;
    const differ = subs.filter((s, i) => s.triangles !== pieces[i]).length;
    if (differ <= subs.length / 4) return { meta, submeshes: subs.map((_, i) => i) };
  }
  return null;
}

/** The blending mode of each of an item's pieces (see `pieceMatch`); null when none matches */
export function pieceBlends(pieces: readonly number[], metas: readonly ItemMeta[]) {
  const match = pieceMatch(pieces, metas);
  if (!match) return null;
  const subs = submeshBlends(match.meta);
  return match.submeshes.map((i) => subs[i]!.blendingMode);
}

/** An item piece's group name → its item ("Shoulder (L)_Item28129") and number */
export function itemPiece(name: string): { item: string; index: number } | null {
  const m = /^(.+_Item\d+)_(\d+)$/.exec(name);
  return m ? { item: m[1]!, index: Number(m[2]) } : null;
}

/**
 * The item pieces among an OBJ's groups, in file order. An item worn as two models (a
 * helm and its "collections" part: the DH S36 and S40 helms, the rogue S39 one) has both
 * numbered from 0 under the same names; each restart of the numbering is the next model,
 * keyed `<item>#1`, `#2`… (the first keeps the item's name).
 */
export function itemPieces(names: readonly string[]): ({ item: string; index: number } | null)[] {
  const last = new Map<string, { index: number; part: number }>();
  return names.map((name) => {
    const piece = itemPiece(name);
    if (!piece) return null;
    const seen = last.get(piece.item);
    const part = seen && piece.index <= seen.index ? seen.part + 1 : (seen?.part ?? 0);
    last.set(piece.item, { index: piece.index, part });
    return { item: part ? `${piece.item}#${part}` : piece.item, index: piece.index };
  });
}
