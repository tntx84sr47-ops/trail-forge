/**
 * GFX-12 (ITEMS/GFX): the horse carries its load (horse-load-model.ts). ONE merged vertex-colour mesh per loaded horse,
 * a child of the horse body group (so it rides, turns and scales with the horse), rebuilt only when the stash changes,
 * hidden beyond 40 m, no shadow casting. Off with ?load=0 (same switch as the hero's back load).
 */
import * as THREE from 'three';
import type { HorseState } from '@shared/types.ts';
import { wornOf } from '@shared/horse-gear-play.ts';
import { loadOn, mergePieces } from './carry-load.ts';
import { horseLoadKey, horseLoadLayout, STRAP } from './horse-load-model.ts';

const ON = loadOn();
const FAR = 40;
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
const MESH = new WeakMap<THREE.Group, THREE.Mesh>();
const BY_ID = new Map<string, THREE.Mesh>();
const V = new THREE.Vector3();

/** Test / QA readout (`window.__tfHorseLoad`): pieces per horse id as last drawn; `forced` false hides all (A/B shots). */
export const horseLoadStats = {
  pieces: {} as Record<string, number>,
  forced: null as false | null,
  /** World centre of a horse's bundle, whether it hangs on a horse rig, vertex count and visibility (e2e), or null. */
  where(id: string) {
    const mesh = BY_ID.get(id);
    if (!mesh?.parent) return null;
    const g = mesh.geometry;
    if (!g.getAttribute('position')) return { x: 0, y: 0, z: 0, onHorse: !!mesh.parent.userData.motionHead, verts: 0, visible: mesh.visible };
    g.computeBoundingBox();
    g.boundingBox!.getCenter(V);
    mesh.updateWorldMatrix(true, false);
    V.applyMatrix4(mesh.matrixWorld);
    return { x: V.x, y: V.y, z: V.z, onHorse: !!mesh.parent.userData.motionHead, verts: g.getAttribute('position').count, visible: mesh.visible };
  },
};
if (ON && typeof window !== 'undefined') (window as unknown as { __tfHorseLoad?: typeof horseLoadStats }).__tfHorseLoad = horseLoadStats;

/** Call once per drawn horse per frame. `distance` = metres from the camera focus. */
export function syncHorseLoad(m: THREE.Group, h: HorseState, distance: number): void {
  if (!ON) return;
  let mesh = MESH.get(m);
  const bag = (h as { bag?: { id: string; qty: number }[] }).bag;
  if (!mesh && !bag?.length) return;
  if (!mesh) {
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), MAT);
    mesh.name = 'horse-load';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    mesh.userData.key = '';
    m.add(mesh);
    MESH.set(m, mesh);
  }
  BY_ID.set(h.id, mesh);
  const saddlebags = !!wornOf(h).saddlebags;
  const key = horseLoadKey(bag, saddlebags);
  if (key !== mesh.userData.key) {
    mesh.userData.key = key;
    const pieces = horseLoadLayout(bag, saddlebags);
    mesh.geometry.dispose();
    mesh.geometry = mergePieces(pieces);
    horseLoadStats.pieces[h.id] = pieces.filter((p) => p.color !== STRAP).length; // goods only, not the straps
  }
  mesh.visible = (horseLoadStats.forced ?? true) && distance < FAR && (horseLoadStats.pieces[h.id] ?? 0) > 0;
}
