/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's anatomical horse (render/gfx/anatomy-binding
 * mountHorseAnatomy: lofted body+neck, head, four legs with fetlock and hoof, mane) replaces the sphere-and-capsule
 * primitives of the procedural horse (fauna.ts createHorseMesh) in the horse's own coat colours. The old primitives stay
 * attached but hidden (paintHorse and the tack art look them up by position); eyes, ears, nose, blaze, tail and tack are
 * kept. Rebuilt only when the coat changes. White socks are painted on the sculpt legs (paintSocks).
 * Off with ?horseart=0.
 */
import type * as THREE from 'three';
import type { HorseState } from '@shared/types.ts';
import { mountHorseAnatomy, type HorseAnatomyAnchors } from '../render/gfx/anatomy-binding.ts';
import type { HorseAnatomyPalette } from '../render/gfx/horse-anatomy-model.ts';
import { artLite } from './art-lite.ts';
import { horseDetail, type HorseDetail } from './horse-gait.ts';
import { horseIdentityFor, horseWeatherNow } from '../render/world2/horse-coat.ts';
import { batchRig } from '../render/world2/rig-batch.ts';
import { rigHorseHair, unrigHorseHair } from './horse-mane-live.ts'; // ==== LEAD ==== L5c mane + tail
import { clearHorseFace, paintHorseFx, sheenHorse } from './horse-fx-live.ts';
import { horseCoatOn } from './horse-fx.ts';
import * as THREE_ from 'three';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** body, deep, mane per coat (same table as world2/horse-coat.ts COAT_RGB). */
const COAT: Record<string, [number, number, number]> = {
  bay: [0x8a5533, 0x6a3e24, 0x1a120c], chestnut: [0x9a5a2e, 0x7d4522, 0x7a3f1e], black: [0x231d19, 0x1a1512, 0x0e0b09],
  grey: [0xaaa79f, 0x8f8b84, 0xdcd8cf], dun: [0xb8996a, 0x9c7f55, 0x2a2016], palomino: [0xd2a75c, 0xbb8f4a, 0xefe3c2],
  roan: [0x8f7a72, 0x76625b, 0x2a1e18], piebald: [0xefeae0, 0x6a3e24, 0x1a120c],
};
const on = () => typeof location === 'undefined' || !/[?&]horseart=0/.test(location.search);
export const horseAnatomyStats = {
  mounted: 0, rebuilt: 0, maxFlex: 0, wet: 0, detail: 'near' as HorseDetail,
  tris: 0, trisBefore: 0, loinExtra: 0, batches: 0,
};
if (typeof window !== 'undefined') (window as unknown as { __tfHorseAnatomy?: unknown }).__tfHorseAnatomy = horseAnatomyStats;

function palette(coat: string, marking: 'blaze' | 'star' | 'none' = 'none'): HorseAnatomyPalette {
  const [c, d, m] = COAT[coat] ?? COAT.bay!;
  return { coat: hex(c), deep: hex(d), mane: hex(m), marking };
}

/** Mount (or re-mount after a coat change) on one horse mesh; `coat` null = identity unknown (bay).
 *  `distance` picks the phone LOD (mid past ~16 m). The horse you are riding stays on the near sculpt. */
export function mountOn(m: THREE.Group, coat: string | null = null, marking: 'blaze' | 'star' | 'socks' | 'none' = 'none', distance = 0, mounted = false, focus = true): void {
  if (!on()) return;
  const a = m.userData.anatomyAnchors as HorseAnatomyAnchors | undefined;
  if (!a) return;
  const detail = horseDetail(distance, mounted, m.userData.horseDetail as HorseDetail | undefined, artLite(), undefined, focus);
  m.userData.horseDetail = detail;
  const mark = marking === 'star' ? 'star' : marking === 'blaze' ? 'blaze' : 'none';
  const key = `${coat ?? 'bay'}|${marking}|${detail}`;
  if (m.userData.anatomyKey === key) return;
  removeKnees(m);
  clearHorseFace(m);
  unrigHorseHair(m); // ==== LEAD ==== L5c: unwrap the mane before the anatomy cleanup disposes it
  (m.userData.anatomyCleanup as (() => void) | undefined)?.();
  m.userData.anatomyCleanup = undefined;
  m.userData.anatomyKey = key;
  m.userData.anatomyCleanup = mountHorseAnatomy(a, palette(coat ?? 'bay', mark), detail);
  m.userData.coatWetQ = undefined; // fresh materials: re-apply the wet level
  // The sculpt's surface-map material cannot join the rig batch (2 draws per part with the shadow pass, ~16 per horse
  // on the phone bench): plain vertex-coloured material instead, then the horse is batched again (W10).
  const parents: THREE.Object3D[] = [a.body, a.head, ...a.legs.map((l) => l.pivot)];
  for (const par of parents) {
    for (const o of par.children) {
      const me = o as THREE.Mesh;
      if (!me.isMesh || me.name !== 'anatomy-art' || me.userData.plainMat) continue;
      const old = me.material as THREE.Material;
      me.material = new THREE_.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
      old.dispose();
      me.userData.plainMat = true;
      delete me.userData.noRigBatch;
    }
  }
  if (marking === 'socks') paintSocks(a);
  articulateLegs(m, a);
  if (detail !== 'far') splitLoin(m);
  rigHorseHair(m, a, palette(coat ?? 'bay', mark)); // ==== LEAD ==== L5c mane sway + sculpted tail
  if (detail !== 'far') paintHorseFx(m, a);
  else clearHorseFace(m);
  if (detail === 'far') {
    const shared = new THREE_.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    const prev = m.userData.farMat as THREE_.Material | undefined;
    prev?.dispose();
    m.userData.farMat = shared;
    m.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      if (me.name !== 'anatomy-art' && me.name !== 'anatomy-tail') return;
      me.material = shared;
      me.castShadow = false;
    });
  }
  batchRig(m);
  if (detail === 'far') {
    const batch = m.userData.rigBatch as { meshes?: { castShadow: boolean }[] } | undefined;
    for (const sk of batch?.meshes ?? []) sk.castShadow = false;
  } else sheenHorse(m);
  horseAnatomyStats.mounted++;
  horseAnatomyStats.detail = detail;
  let tris = 0;
  m.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || !me.visible) return;
    if (me.name !== 'anatomy-art' && me.name !== 'anatomy-tail') return;
    const idx = me.geometry?.index;
    if (idx) tris += idx.count / 3;
  });
  horseAnatomyStats.tris = tris;
  m.userData.horseTris = tris;
  const batch = m.userData.rigBatch as { meshes?: unknown[] } | undefined;
  horseAnatomyStats.batches = batch?.meshes?.length ?? 0;
  if (typeof window !== 'undefined') {
    const bag = ((window as unknown as { __tfHorseLods?: Record<string, { tris: number; batches: number }> }).__tfHorseLods ??= {});
    bag[detail] = { tris, batches: horseAnatomyStats.batches };
  }
  if (m.userData.rigBatch) horseAnatomyStats.rebuilt++;
}

/** White socks: the sculpt has no marking, so the lower leg vertices below the fetlock fade to white (before the knee split). */
function paintSocks(a: HorseAnatomyAnchors): void {
  const white = new THREE_.Color(0xf3eee4), c = new THREE_.Color();
  for (const l of a.legs) {
    for (const o of l.pivot.children) {
      const me = o as THREE.Mesh;
      if (!me.isMesh || me.name !== 'anatomy-art') continue;
      const pos = me.geometry.attributes.position!, col = me.geometry.attributes.color!;
      for (let i = 0; i < pos.count; i++) {
        const k = Math.max(0, Math.min(1, (-0.78 - pos.getY(i)) / 0.1)); // fully white below y = -0.88 (hoof stays dark)
        if (k <= 0 || pos.getY(i) < -1.03) continue;
        c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(white, k * 0.92);
        col.setXYZ(i, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
    }
  }
}

const LOIN_X = -0.22; // lumbar cut on the body sculpt (+X is the nose). Hind of this is the croup.
/** Splits the barrel at the loin. The croup hangs on a pivot so the back can round (tuck) and hollow (lift).
 *  Triangles that straddle the cut are kept on both sides, the same trick as the knee, so the bend has no crack.
 *  Both halves share the rig-batch material, so the extra part is a bone, not a new draw. */
function loinSplitOn(): boolean {
  return typeof location === 'undefined' || !/(?:^|[?&])horseloin=0(?:&|$)/.test(location.search);
}

function splitLoin(m: THREE.Group): void {
  if (!loinSplitOn()) {
    horseAnatomyStats.loinExtra = 0;
    return;
  }
  let body: THREE.Mesh | undefined;
  let span = 0;
  for (const o of m.children) {
    const me = o as THREE.Mesh;
    if (!me.isMesh || me.name !== 'anatomy-art' || me.userData.kneeSplit || me.userData.loinSplit) continue;
    const geo = me.geometry;
    if (!geo?.attributes.position) continue;
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const sx = box.max.x - box.min.x;
    if (sx > span) { span = sx; body = me; }
  }
  const g = body?.geometry;
  if (!body || !g?.index || span < 1.2) return;
  const pos = g.attributes.position!;
  const idx = g.index.array;
  const before = g.index.count / 3;
  const fore: number[] = [];
  const hind: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const x0 = pos.getX(idx[t]!), x1 = pos.getX(idx[t + 1]!), x2 = pos.getX(idx[t + 2]!);
    // A wide overlap so a bend does not open a wedge at the cut.
    if (Math.max(x0, x1, x2) >= LOIN_X - 0.18) fore.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
    if (Math.min(x0, x1, x2) <= LOIN_X + 0.18) hind.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
  }
  const mk = (indices: number[], dx: number) => {
    const ge = g.clone();
    ge.setIndex(indices);
    if (dx) ge.translate(dx, 0, 0);
    ge.computeBoundingSphere();
    const me = new THREE_.Mesh(ge, new THREE_.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }));
    me.name = 'anatomy-art';
    me.userData.loinSplit = true;
    me.castShadow = me.receiveShadow = true;
    return me;
  };
  const pivot = new THREE_.Group();
  pivot.name = 'anatomy-loin';
  pivot.position.x = LOIN_X;
  pivot.add(mk(hind, -LOIN_X));
  m.add(mk(fore, 0), pivot);
  body.visible = false;
  m.userData.horseLoin = pivot;
  const after = fore.length / 3 + hind.length / 3;
  horseAnatomyStats.trisBefore = before;
  horseAnatomyStats.loinExtra = Math.max(0, after - before);
  m.userData.loinExtra = horseAnatomyStats.loinExtra;
}

function removeLoin(m: THREE.Group): void {
  const pivot = m.userData.horseLoin as THREE.Object3D | undefined;
  const drop: THREE.Object3D[] = [];
  if (pivot) drop.push(pivot);
  for (const c of m.children) if (c.userData.loinSplit) drop.push(c);
  for (const c of drop) {
    c.removeFromParent();
    c.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); (me.material as THREE.Material).dispose(); } });
  }
  m.userData.horseLoin = undefined;
}

const KNEE_Y = -0.55; // knee / hock height on the sculpt leg (pivot space)
/** Splits each sculpted leg at the knee into an upper and a lower part (the triangles that straddle the cut go to both,
 *  so a bent knee shows no crack); the lower part hangs from a knee group that syncHorseAnatomy folds backwards while
 *  the leg swings forward. Not skinning: two rigid parts, enough for a visible bend at walk, trot and gallop. */
function articulateLegs(m: THREE.Group, a: HorseAnatomyAnchors): void {
  const out: { pivot: THREE.Object3D; knee: THREE.Group; prev: number; flex: number }[] = [];
  for (const l of a.legs) {
    const whole = l.pivot.children.find((o) => (o as THREE.Mesh).isMesh && o.name === 'anatomy-art' && !o.userData.kneeSplit) as THREE.Mesh | undefined;
    const g = whole?.geometry;
    if (!whole || !g?.index) continue;
    const pos = g.attributes.position!, idx = g.index.array;
    const up: number[] = [], lo: number[] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const y0 = pos.getY(idx[t]!), y1 = pos.getY(idx[t + 1]!), y2 = pos.getY(idx[t + 2]!);
      if (Math.max(y0, y1, y2) >= KNEE_Y) up.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
      if (Math.min(y0, y1, y2) <= KNEE_Y) lo.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
    }
    const mk = (indices: number[], dy: number) => {
      const ge = g.clone();
      ge.setIndex(indices);
      if (dy) ge.translate(0, dy, 0);
      ge.computeBoundingSphere();
      const me = new THREE_.Mesh(ge, new THREE_.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }));
      me.name = 'anatomy-art';
      me.userData.kneeSplit = true;
      me.castShadow = me.receiveShadow = true;
      return me;
    };
    const knee = new THREE_.Group();
    knee.position.y = KNEE_Y;
    knee.name = 'anatomy-knee';
    knee.add(mk(lo, -KNEE_Y));
    l.pivot.add(mk(up, 0), knee);
    whole.visible = false;
    out.push({ pivot: l.pivot, knee, prev: l.pivot.rotation.z, flex: 0 });
  }
  m.userData.kneeLegs = out;
}

/** Remove the split leg parts (they are not part of what mountHorseAnatomy's cleanup disposes). */
function removeKnees(m: THREE.Group): void {
  removeLoin(m);
  const legs = m.userData.kneeLegs as { pivot: THREE.Object3D }[] | undefined;
  if (!legs) return;
  for (const k of legs) {
    for (const c of k.pivot.children.slice()) {
      if (c.name !== 'anatomy-knee' && !c.userData.kneeSplit) continue;
      c.removeFromParent();
      c.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.geometry.dispose(); (me.material as THREE.Material).dispose(); } });
    }
  }
  m.userData.kneeLegs = undefined;
}

/** Wet coat: in rain / storm the horse darkens and shines a little, and dries again in a minute or so (steps of 0.1, so
 *  the rig batch recolours only a few times). Presentation only. */
function wetCoat(m: THREE.Group, a: HorseAnatomyAnchors, dt: number): void {
  const raining = (() => { const w = horseWeatherNow(); return w === 'rain' || w === 'storm'; })();
  let wet = (m.userData.coatWet as number | undefined) ?? 0;
  wet = Math.max(0, Math.min(1, wet + (raining ? dt / 25 : -dt / 60)));
  m.userData.coatWet = wet;
  const q = Math.round(wet * 10) / 10;
  if (m.userData.coatWetQ === q) return;
  m.userData.coatWetQ = q;
  horseAnatomyStats.wet = q;
  const k = 1 - 0.22 * q;
  for (const par of [a.body, a.head, ...a.legs.map((l) => l.pivot)]) {
    par.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh || me.name !== 'anatomy-art') return;
      const mat = me.material as THREE.MeshStandardMaterial;
      mat.color.setScalar(k);
      mat.roughness = 0.8 - 0.3 * q;
    });
  }
}

/** Fold the knees: a leg that swings forward lifts its lower part backwards (call once per horse per frame). */
function flexKnees(m: THREE.Group): void {
  const legs = m.userData.kneeLegs as { pivot: THREE.Object3D; knee: THREE.Group; prev: number; flex: number }[] | undefined;
  if (!legs) return;
  const planted = m.userData.horseKnees as ArrayLike<number> | undefined;
  if (planted && planted.length >= legs.length) {
    for (let i = 0; i < legs.length; i++) {
      const ang = planted[i] ?? 0;
      const k = legs[i]!;
      k.knee.rotation.z = ang;
      k.prev = k.pivot.rotation.z;
      k.flex = Math.abs(ang);
      if (k.flex > horseAnatomyStats.maxFlex) horseAnatomyStats.maxFlex = k.flex;
    }
    const loin = m.userData.horseLoin as THREE.Object3D | undefined;
    if (loin) loin.rotation.z = (m.userData.horseLoinAngle as number | undefined) ?? 0;
    return;
  }
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - ((m.userData.kneeAt as number | undefined) ?? now - 16)) / 1000));
  m.userData.kneeAt = now;
  for (const k of legs) {
    const ang = k.pivot.rotation.z;
    const vel = (ang - k.prev) / dt;
    k.prev = ang;
    const target = Math.max(0, Math.min(0.85, vel * 0.16));
    k.flex += (target - k.flex) * Math.min(1, dt * 14);
    k.knee.rotation.z = -k.flex;
    if (k.flex > horseAnatomyStats.maxFlex) horseAnatomyStats.maxFlex = k.flex;
  }
}

/** After paintHorse, once per horse per frame (cheap: a key compare). `distance` is metres to the camera. */
export function syncHorseAnatomy(m: THREE.Group, h: HorseState, distance = 0, focus = true): void {
  if (!on()) return;
  const id = horseIdentityFor(h);
  const mark = !horseCoatOn() ? 'none' : id?.marking === 'socks' ? 'socks' : id?.marking === 'blaze' ? 'blaze' : id?.marking === 'star' ? 'star' : 'none';
  const coat = !horseCoatOn() ? 'bay' : id?.coat ?? null;
  mountOn(m, coat, mark, distance, !!h.mounted, focus);
  const a = m.userData.anatomyAnchors as HorseAnatomyAnchors | undefined;
  if (a && m.userData.anatomyKey) wetCoat(m, a, Math.min(0.1, Math.max(0.001, (performance.now() - ((m.userData.wetAt as number | undefined) ?? performance.now() - 16)) / 1000)));
  m.userData.wetAt = performance.now();
  flexKnees(m);
}
export { swayHorseHair } from './horse-mane-live.ts'; // ==== LEAD ==== L5c

export function disposeHorseAnatomy(m: THREE.Group): void {
  clearHorseFace(m);
  removeKnees(m);
  unrigHorseHair(m); // ==== LEAD ==== L5c
  (m.userData.anatomyCleanup as (() => void) | undefined)?.();
  m.userData.anatomyCleanup = undefined;
}
