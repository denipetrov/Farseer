/**
 * A gear render's 3D model, loaded and set up as Farseer draws it: in the 3D viewer
 * (GearModelViewer) and for the preview pictures rendered from it (the wow-export-gear
 * skill's render-previews.mjs, the user 2026-12-09: wow.export's own previews keep its
 * texture and effect mistakes). The OBJ with its materials, its attached items turned to
 * face as the body does, its item pieces blended as their models say; or a glTF, its items
 * put on their bones. Lit evenly from above and the front.
 */
import {
  Box3,
  DirectionalLight,
  HemisphereLight,
  LoadingManager,
  Mesh,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { gearAssetUrl, gearModelUrl } from '@/lib/seasons/gearRenders';
import { CUTOUT_ALPHA, itemPieces, pieceDraw } from '@/lib/seasons/itemBlend';

/** Frees a model's meshes, materials and textures */
export function dispose(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as Material[]) {
      for (const v of Object.values(m))
        if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
      m.dispose();
    }
  });
}

/**
 * An item piece's slot, as wow.export names it ("Shoulder (L)_Item24546_0"; three.js loads it
 * as "Shoulder_(L)_Item…"), → its bone
 */
const ATTACH: [RegExp, string][] = [
  [/^Head_Item/, 'bone_Head'],
  [/^Shoulder[ _]\(L\)_Item/, 'bone_ShoulderL'],
  [/^Shoulder[ _]\(R\)_Item/, 'bone_ShoulderR'],
  [/^Main-hand_Item/, 'bone_HandR'],
  [/^Off-hand_Item/, 'bone_HandL'],
];

/**
 * Puts a glTF's item pieces where they are worn. wow.export (0.2.21) writes a helm,
 * shoulders or a weapon at the model's origin, unattached (its own preview places them):
 * each is moved onto its slot's bone, as it is. Right for a helm and a hand weapon, not for
 * shoulders (their attachment sits away from the bone): an OBJ export has them in place.
 */
function attachItems(root: Object3D) {
  root.updateMatrixWorld(true);
  const moves: [Object3D, Object3D][] = [];
  root.traverse((o) => {
    const bone = ATTACH.find(([slot]) => slot.test(o.name))?.[1];
    const target = bone && root.getObjectByName(bone);
    if (target) moves.push([o, target]);
  });
  for (const [piece, bone] of moves) bone.add(piece);
}

/**
 * Turns an OBJ's item pieces to face as the body does. wow.export's OBJ export places them
 * (the pose applied) but a quarter turn off around the upright axis: the shoulders left and
 * right of the body's front instead of its sides, the helm facing its side. Each piece
 * ("Head_Item28127_0", "Shoulder (L)_Item…") is turned back about the model's origin.
 * Only those hung on an attachment point (helm, shoulders, even a "collections" model's):
 * the pieces skinned to the body (chest, legs, hands, waist, feet; newer sets) are placed right.
 */
const TURNED_ITEM = /^(Head|Shoulder[ _]\([LR]\))_Item\d/;

function turnItems(root: Object3D) {
  root.traverse((o) => {
    if (o instanceof Mesh && TURNED_ITEM.test(o.name)) o.geometry.rotateY(Math.PI / 2);
  });
}

/** Each item's pieces' blending modes, by item ("Shoulder (L)_Item28129") */
type ItemBlends = Record<string, number[]>;

/**
 * An OBJ's `<model>.blend.json`: matched against the item models' metas when uploaded
 * (upload-r2.mjs, with itemBlend's pieceBlends), so the viewer reads a few hundred bytes,
 * not every meta. None (a failed read): the pieces are drawn as they are.
 */
async function loadBlends(url: string): Promise<ItemBlends> {
  try {
    const res = await fetch(gearAssetUrl(url.replace(/\.obj$/, '.blend.json')));
    return res.ok ? ((await res.json()) as ItemBlends) : {};
  } catch {
    return {};
  }
}

/**
 * Draws an OBJ's item pieces as their models blend (see itemBlend): an alpha-keyed piece cut
 * out by its texture's alpha, an alpha one see-through, an effect left out. An item with no
 * blends is drawn as it is.
 */
function blendItems(root: Object3D, all: ItemBlends) {
  // The meshes in the file's order (an item worn as two models repeats its pieces' names)
  const meshes: Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh) meshes.push(o);
  });
  const items = new Map<string, { mesh: Mesh; index: number }[]>();
  itemPieces(meshes.map((m) => m.name)).forEach((piece, i) => {
    if (piece)
      items.set(piece.item, [
        ...(items.get(piece.item) ?? []),
        { mesh: meshes[i]!, index: piece.index },
      ]);
  });
  for (const [item, pieces] of items) {
    const sorted = pieces.sort((a, b) => a.index - b.index).map((p) => p.mesh);
    // three.js may write "Shoulder (L)" as "Shoulder_(L)"
    const blends = all[item] ?? all[item.replace('_(', ' (')];
    sorted.forEach((mesh, i) => {
      const draw = pieceDraw(blends?.[i] ?? 0);
      if (draw === 'hide') mesh.visible = false;
      if (draw !== 'cutout' && draw !== 'blend') return;
      // Its own copy: the item's other pieces share the material
      const restyle = (m: Material) => {
        const c = m.clone();
        if (draw === 'cutout') c.alphaTest = CUTOUT_ALPHA;
        else {
          c.transparent = true;
          c.depthWrite = false;
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(restyle)
        : restyle(mesh.material);
    });
  }
}

/** The lights a gear model is shown in: even from above, a key from the front */
export function lightGearScene(scene: Scene) {
  scene.add(new HemisphereLight(0xffffff, 0x3a3a3a, 2.4));
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(1, 2, 3);
  scene.add(key);
}

/**
 * Puts the camera in front of a model (a WoW model faces +x), framing it whole with
 * `room` around it; returns where it looks and from how far
 */
export function frameGear(camera: PerspectiveCamera, root: Object3D, room = 1.15) {
  // What is drawn: a hidden piece (the warlock S3 helm's folded wings) would size it
  const box = new Box3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible((o) => {
    if ((o as Mesh).isMesh) box.expandByObject(o, true);
  });
  return frameBox(camera, box, room);
}

/** Puts the camera in front of a box (a WoW model faces +x), framing it with `room` around it */
export function frameBox(camera: PerspectiveCamera, box: Box3, room = 1.15) {
  const { centre, distance, reach } = boxFrame(camera, box, room);
  camera.position.set(centre.x + reach, centre.y, centre.z);
  camera.near = distance / 100;
  camera.far = distance * 10;
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
  return { centre, distance };
}

/**
 * A weapon framed from its broad side (the user, 2026-12-10): the models lie along a
 * horizontal axis, so the camera looks along the thinner horizontal one, the whole length
 * and height in view at the canvas's aspect
 */
export function frameWeapon(camera: PerspectiveCamera, box: Box3, room = 1.1) {
  const centre = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  const alongX = size.x <= size.z;
  const width = alongX ? size.z : size.x;
  const depth = alongX ? size.x : size.z;
  const distance =
    (Math.max(size.y, width / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360)) * room;
  const reach = distance + depth / 2;
  camera.position.set(centre.x + (alongX ? reach : 0), centre.y, centre.z + (alongX ? 0 : reach));
  camera.near = distance / 100;
  camera.far = distance * 10;
  camera.lookAt(centre);
  camera.updateProjectionMatrix();
  return { centre, distance };
}

/**
 * Where a camera looks to frame a box from the front, and from how far: `distance` from the
 * box's front face (what the zoom limits go by), `reach` from its centre
 */
export function boxFrame(camera: PerspectiveCamera, box: Box3, room = 1.15) {
  const centre = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3());
  const distance =
    (Math.max(size.y, size.z / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360)) * room;
  return { centre, distance, reach: distance + size.x / 2 };
}

/**
 * A model under the bucket (`sets/<class>/<season>/<model>.obj` or `.gltf`), loaded and set
 * up; its files through `gearAssetUrl`
 */
export function loadGearModel(model: string, manager = new LoadingManager()): Promise<Object3D> {
  manager.setURLModifier(gearAssetUrl);
  const url = gearModelUrl(model);
  return new Promise((resolve, reject) => {
    if (model.endsWith('.obj')) {
      // Its materials first (the .mtl beside it), then the geometry, items already in place;
      // the item pieces' blends alongside
      const blends = loadBlends(url);
      new MTLLoader(manager).load(
        url.replace(/\.obj$/, '.mtl'),
        (materials) => {
          materials.preload();
          new OBJLoader(manager).setMaterials(materials).load(
            url,
            (obj) => {
              turnItems(obj);
              void blends.then((b) => {
                blendItems(obj, b);
                resolve(obj);
              });
            },
            undefined,
            reject,
          );
        },
        undefined,
        reject,
      );
    } else {
      new GLTFLoader(manager).load(
        url,
        (gltf) => {
          attachItems(gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        reject,
      );
    }
  });
}
