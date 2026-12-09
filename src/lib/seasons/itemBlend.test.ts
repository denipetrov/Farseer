import { describe, expect, it } from 'vitest';
import {
  EFFECT_LAYER,
  FADED_OUT,
  standAlpha,
  itemPiece,
  itemPieces,
  pieceBlends,
  pieceDraw,
  submeshBlends,
  type ItemMeta,
} from './itemBlend';

const meta = (subs: [number, number][]): ItemMeta => ({
  fileName: 'x.m2',
  materials: subs.map(([, blendingMode]) => ({ blendingMode })),
  skin: {
    subMeshes: subs.map(([triangles]) => ({ triangleCount: triangles * 3 })),
    textureUnits: subs.map((_, i) => ({ skinSectionIndex: i, materialIndex: i })),
  },
});

// The season 1 druid shoulder's meta (rshoulder_leather_raiddruid_d_01.m2, wow.export 0.2.21),
// the parts read: its materials' blending modes, submeshes and texture units
const shoulder: ItemMeta = {
  fileName: 'item/objectcomponents/shoulder/rshoulder_leather_raiddruid_d_01.m2',
  materials: [0, 6, 2, 0, 4, 0, 4, 2, 1, 4].map((blendingMode) => ({ blendingMode })),
  skin: {
    subMeshes: [837, 180, 36, 6, 72].map((triangleCount) => ({ triangleCount })),
    textureUnits: (
      [
        [3, 9],
        [0, 0],
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 5],
        [4, 8],
      ] as [number, number][]
    ).map(([skinSectionIndex, materialIndex]) => ({ skinSectionIndex, materialIndex })),
  },
};

describe('item piece blending', () => {
  it('reads a group name', () => {
    expect(itemPiece('Shoulder (L)_Item28129_3')).toEqual({
      item: 'Shoulder (L)_Item28129',
      index: 3,
    });
    expect(itemPiece('Shoulder_(L)_Item28129_0')?.index).toBe(0);
    expect(itemPiece('humanmale_hd_geoset0')).toBeNull();
  });

  it('numbers an item worn as two models, its pieces named alike', () => {
    // The DH season 36 helm: the helm's five pieces, then its "collections" part's four
    const names = [
      'Geoset0',
      ...[0, 1, 2, 3, 4, 0, 1, 2, 3].map((i) => `Head_Item207263_${i}`),
      'Chest_Item1_0',
    ];
    expect(itemPieces(names).map((p) => p && `${p.item}:${p.index}`)).toEqual([
      null,
      'Head_Item207263:0',
      'Head_Item207263:1',
      'Head_Item207263:2',
      'Head_Item207263:3',
      'Head_Item207263:4',
      'Head_Item207263#1:0',
      'Head_Item207263#1:1',
      'Head_Item207263#1:2',
      'Head_Item207263#1:3',
      'Chest_Item1:0',
    ]);
  });

  it('draws a submesh as its first texture unit blends', () => {
    // The druid's season 1 shoulders: the glow quad additive, the trim alpha-keyed
    expect(submeshBlends(shoulder)).toEqual([
      { triangles: 279, blendingMode: 0 },
      { triangles: 60, blendingMode: 0 },
      { triangles: 12, blendingMode: 0 },
      { triangles: 2, blendingMode: 4 },
      { triangles: 24, blendingMode: 1 },
    ]);
  });

  it('hides a see-through piece drawn with one of the item’s effect layers', () => {
    // The S42 death knight's shoulder: its skin (type 2) opaque, the flames an alpha-blended
    // extra layer (type 3), a see-through piece of its skin kept
    const flames: ItemMeta = {
      fileName: 'item/objectcomponents/collections/plate_raiddeathknightulatek_d_01_l.m2',
      materials: [{ blendingMode: 0 }, { blendingMode: 2 }],
      textureTypes: [2, 3],
      textureCombos: [0, 1],
      skin: {
        subMeshes: [{ triangleCount: 1668 }, { triangleCount: 696 }, { triangleCount: 30 }],
        textureUnits: [
          { skinSectionIndex: 0, materialIndex: 0, textureComboIndex: 0 },
          { skinSectionIndex: 1, materialIndex: 1, textureComboIndex: 1 },
          { skinSectionIndex: 2, materialIndex: 1, textureComboIndex: 0 },
        ],
      },
    };
    expect(submeshBlends(flames).map((s) => s.blendingMode)).toEqual([0, EFFECT_LAYER, 2]);
    expect(pieceDraw(EFFECT_LAYER)).toBe('hide');
  });

  it('hides a piece faded out over most of the stand', () => {
    // The monk S14 shoulder's dragons: two pieces fading in for ~5 s of a 50 s loop; the
    // warlock S3 helm's wings: alpha 0 in the stand (they open in other animations); the
    // mage S17 crest: shown from 2 s to 13 s of the stand's 17
    const track = (times: number[], values: number[]) => ({
      alpha: { interpolation: 1, timestamps: [times], values: [values] },
    });
    const faded: ItemMeta = {
      fileName: 'item/objectcomponents/shoulder/lshoulder_leather_pvpmonk_g_01.m2',
      materials: [{ blendingMode: 0 }, { blendingMode: 2 }],
      colors: [
        track([0, 1667, 2167, 6867, 50000], [0, 32767, 32767, 0, 0]),
        {
          alpha: {
            interpolation: 1,
            timestamps: [[0], [0, 34, 167]],
            values: [[0], [0, 6553, 32767]],
          },
        },
        track([0, 1900, 3267, 13233, 14200, 16667], [0, 0, 32767, 32767, 0, 0]),
      ],
      textureWeights: [{ interpolation: 0, timestamps: [[0]], values: [[32767]] }],
      transparencyLookup: [0],
      skin: {
        subMeshes: [10, 20, 30, 40].map((t) => ({ triangleCount: t * 3 })),
        textureUnits: [
          { skinSectionIndex: 0, materialIndex: 0, colorIndex: 65535, textureWeightComboIndex: 0 },
          { skinSectionIndex: 1, materialIndex: 1, colorIndex: 0, textureWeightComboIndex: 0 },
          { skinSectionIndex: 2, materialIndex: 0, colorIndex: 1, textureWeightComboIndex: 0 },
          { skinSectionIndex: 3, materialIndex: 0, colorIndex: 2, textureWeightComboIndex: 0 },
        ],
      },
    };
    expect(submeshBlends(faded).map((s) => s.blendingMode)).toEqual([0, FADED_OUT, FADED_OUT, 0]);
    expect(pieceDraw(FADED_OUT)).toBe('hide');
    expect(standAlpha(undefined)).toBe(1);
    expect(
      standAlpha({ interpolation: 0, timestamps: [[0, 10, 30]], values: [[32767, 0, 0]] }),
    ).toBeCloseTo(1 / 3);
  });

  it('matches the pieces to a model by triangles', () => {
    const other = meta([
      [10, 0],
      [20, 2],
    ]);
    expect(pieceBlends([279, 60, 12, 2, 24], [other, shoulder])).toEqual([0, 0, 0, 4, 1]);
    // A hidden submesh skipped
    expect(
      pieceBlends(
        [10, 30],
        [
          meta([
            [10, 0],
            [20, 2],
            [30, 1],
          ]),
        ],
      ),
    ).toEqual([0, 1]);
    expect(pieceBlends([7], [other])).toBeNull();
    // One piece drawn in another variant: by position
    const helm = meta([
      [56, 4],
      [500, 0],
      [32, 4],
      [12, 2],
    ]);
    expect(pieceBlends([320, 500, 32, 12], [helm])).toEqual([4, 0, 4, 2]);
    expect(pieceBlends([320, 7, 32, 12], [helm])).toBeNull();
  });

  it('draws each mode', () => {
    expect([0, 1, 2, 3, 4, 7].map(pieceDraw)).toEqual([
      'opaque',
      'cutout',
      'blend',
      'hide',
      'hide',
      'hide',
    ]);
  });
});
