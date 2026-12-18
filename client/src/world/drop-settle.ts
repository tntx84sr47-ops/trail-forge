/**
 * GFX-20 (ITEMS/GFX): the three-side of drop-settle-model.ts. A soft contact shadow under a pile (one shared radial
 * texture, one material), the plain ring's per-pile fade by distance to the player, and the tip-over of an item lying
 * still (GFX-19 art) after it lands. Off with ?settle=0 (piles look as in GFX-19).
 */
import * as THREE from 'three';
import { plainRingFade, shadowRadius, tipTilt } from './drop-settle-model.ts';

export function settleOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('settle') !== '0';
}
export const SETTLE_ON = settleOn();

let shadowMat: THREE.MeshBasicMaterial | null = null;
const SHADOW_GEO = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

function shadowMaterial(): THREE.MeshBasicMaterial {
  if (shadowMat) return shadowMat;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / ((n - 1) / 2);
      const a = Math.max(0, 1 - r);
      data.set([0, 0, 0, Math.round(255 * Math.pow(a, 1.4))], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  shadowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return shadowMat;
}

/** Adds the contact shadow under a pile, sized to the footprint of what lies there. */
export function addContactShadow(pile: THREE.Group, look: THREE.Object3D | null): void {
  if (!SETTLE_ON) return;
  let foot = 0.45;
  if (look) {
    const yaw = look.rotation.y;
    look.rotation.y = 0; // measure in the item's own frame: depth across the tip axis
    pile.updateMatrixWorld(true);
    const s = new THREE.Box3().setFromObject(look).getSize(new THREE.Vector3());
    look.rotation.y = yaw;
    pile.updateMatrixWorld(true);
    foot = Math.max(s.x, s.z);
    pile.userData.tipHalf = s.z / 2; // lifted by this × sin(tilt) so the low edge stays on the ground
    pile.userData.tipBaseY = look.position.y;
  }
  const m = new THREE.Mesh(SHADOW_GEO, shadowMaterial());
  const r = shadowRadius(foot);
  m.scale.set(r, 1, r);
  m.position.y = 0.012;
  m.name = 'drop-shadow';
  m.raycast = () => {};
  m.renderOrder = 1;
  pile.add(m);
  pile.userData.shadow = m;
}

/** Per frame: the plain ring of a common pile fades with the player's distance (unique rings stay). */
export function fadePlainRing(pile: THREE.Group, grade: number, dist: number): void {
  if (!SETTLE_ON || grade >= 0) return;
  const ring = pile.getObjectByName('loot-ring') as THREE.Mesh | undefined;
  if (!ring) return;
  let mat = pile.userData.ringMat as THREE.MeshBasicMaterial | undefined;
  if (!mat) {
    mat = (ring.material as THREE.MeshBasicMaterial).clone(); // own copy: each pile fades on its own
    pile.userData.ringBase = mat.opacity;
    pile.userData.ringMat = mat;
    ring.material = mat;
  }
  const f = plainRingFade(dist);
  ring.visible = f > 0.01;
  mat.opacity = (pile.userData.ringBase as number) * f;
}

/** Per frame for an item lying still: tilt by the time since it landed (null = still in the air). */
export function tipOver(pile: THREE.Group, sinceLand: number | null): void {
  if (!SETTLE_ON) return;
  const look = pile.userData.look as THREE.Object3D | undefined;
  if (!look) return;
  look.rotation.order = 'YXZ';
  const tilt = sinceLand === null ? tipTilt(-1) : tipTilt(sinceLand);
  look.rotation.x = tilt;
  look.position.y = ((pile.userData.tipBaseY as number | undefined) ?? 0) + Math.sin(Math.abs(tilt)) * ((pile.userData.tipHalf as number | undefined) ?? 0);
}

/** Frees a pile's own ring material copy. */
export function releasePile(pile: THREE.Group): void {
  (pile.userData.ringMat as THREE.Material | undefined)?.dispose();
}

/**
 * GFX-57: an item floating on a lake or river (shared drop-physics `float`) rides the ripples: it bobs a few centimetres
 * and rocks gently, each pile on its own phase; a floating or sunk item casts no contact shadow on the ground. Per frame,
 * after tipOver (which resets the look's height).
 */
export function floatLook(pile: THREE.Group, d: { x: number; z: number; float?: boolean; sunk?: boolean }, time: number): void {
  const shadow = pile.userData.shadow as THREE.Object3D | undefined;
  if (shadow) shadow.visible = !d.float && !d.sunk;
  if (!d.float) {
    if (pile.userData.floated) {
      pile.rotation.x = 0;
      pile.rotation.z = 0;
      pile.userData.floated = false;
    }
    return;
  }
  pile.userData.floated = true;
  const ph = d.x * 1.7 + d.z * 2.3;
  pile.rotation.x = Math.sin(time * 1.3 + ph) * 0.07;
  pile.rotation.z = Math.sin(time * 1.1 + ph * 0.7) * 0.06;
  const look = pile.userData.look as THREE.Object3D | undefined;
  if (look) look.position.y += Math.sin(time * 1.6 + ph) * 0.03;
}

