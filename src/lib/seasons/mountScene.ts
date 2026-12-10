/**
 * A mount's 3D model (the user, 2026-12-10): the wow-export-gear skill's animated GLB
 * (export-mounts.mjs, trim-mount.mjs), with Stand and MountSpecial only, meshopt-compressed.
 * Its glow submeshes are marked `extras.blend = 'add'` (three.js: `userData.blend`), drawn
 * added onto what's behind them, as in the game.
 */
import {
  AdditiveBlending,
  AnimationMixer,
  Box3,
  LoadingManager,
  Mesh,
  SkinnedMesh,
  Vector3,
  type AnimationClip,
  type Material,
  type Object3D,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** The clips a mount GLB holds, by their animation ids in wow.export's clip names */
export const MOUNT_CLIPS = { stand: 0, special: 94 } as const;
export type MountClip = keyof typeof MOUNT_CLIPS;

/** wow.export names a clip "Stand (ID 0 variation 0)" */
export function mountClip(clips: readonly AnimationClip[], which: MountClip) {
  const id = MOUNT_CLIPS[which];
  return clips.find((c) => new RegExp(`\\(ID ${id} variation 0\\)$`).test(c.name)) ?? null;
}

/** A mount's GLB, loaded and set up: its glows additive; with its clips */
export function loadMountModel(
  url: string,
  manager = new LoadingManager(),
): Promise<{ root: Object3D; clips: AnimationClip[] }> {
  return new GLTFLoader(manager)
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(url)
    .then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        for (const m of [o.material].flat() as Material[]) {
          if (m.userData?.blend !== 'add') continue;
          m.blending = AdditiveBlending;
          m.depthWrite = false;
        }
      });
      return { root: gltf.scene, clips: gltf.animations };
    });
}

/**
 * The box a mount fills over its clips, its pose sampled through each: MountSpecial can
 * rise far above the stand pose (the Goredrake rears up), so a frame set on the first pose
 * cuts it off
 */
export function mountBox(root: Object3D, clips: readonly AnimationClip[], samples = 12): Box3 {
  const box = new Box3();
  const mixer = new AnimationMixer(root);
  const skinned: SkinnedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof SkinnedMesh) skinned.push(o);
  });
  const point = new Vector3();
  const measure = () => {
    root.updateMatrixWorld(true);
    for (const mesh of skinned) {
      if (!mesh.visible) continue;
      mesh.skeleton.update();
      const position = mesh.geometry.getAttribute('position');
      // Every fourth vertex is plenty for a frame, and keeps it quick
      for (let i = 0; i < position.count; i += 4) {
        mesh.getVertexPosition(i, point);
        box.expandByPoint(point.applyMatrix4(mesh.matrixWorld));
      }
    }
  };
  for (const clip of clips) {
    const action = mixer.clipAction(clip).play();
    for (let s = 0; s <= samples; s++) {
      mixer.setTime((clip.duration * s) / samples);
      measure();
    }
    action.stop();
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  if (box.isEmpty()) box.setFromObject(root, true);
  return box;
}
