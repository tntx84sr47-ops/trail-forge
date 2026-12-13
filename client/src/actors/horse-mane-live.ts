/**
 * LEAD L5c (owner 2026-12-10: "mane and tail movement, horse textures: where is it in the game?"): the live anatomical horse
 * (horse-anatomy-live.ts) had a sculpted mane that never moved and the old capsule as a tail. Here:
 *  - the sculpted tail of ChatGPT's horse model (sculptedHorseTail, written "local to the original rotating tail mesh") rides on the
 *    old tail mesh, whose swing animal-rig already drives (the capsule itself is hidden);
 *  - the sculpted mane sits on a pivot at the base of the crest and sways: it streams back with speed, lags a turn and follows the
 *    tail's swing, a few degrees only. Presentation only: no position, speed or AI is read for anything but the picture.
 * Off with ?manemotion=0 (the previous static mane and capsule tail come back on the next rebuild).
 */
import * as THREE from 'three';
import type { HorseAnatomyAnchors } from '../render/gfx/anatomy-binding.ts';
import { hairFlutter, horseFxOn } from './horse-fx.ts';
import type { HorseAnatomyPalette } from '../render/gfx/horse-anatomy-model.ts';
import { sculptedHorseTail } from '../render/gfx/anatomy-mesh.ts';

const on = (): boolean => typeof location === 'undefined' || !/[?&]manemotion=0/.test(location.search);
/** Base of the crest in the horse's body space (ring 0 of horseMane). */
export const MANE_ROOT = new THREE.Vector3(0.18, 1.71, 0);
export const MANE_MAX_PITCH = 0.09;
export const MANE_MAX_ROLL = 0.06;
export const horseHairStats = { rigged: 0, swaying: 0, maxPitch: 0, maxRoll: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfHorseHair?: unknown }).__tfHorseHair = horseHairStats;

interface HairRig {
  pivot: THREE.Group;
  mane: THREE.Mesh;
  tail: THREE.Object3D | null;
  tailRest: number;
  pitch: number;
  roll: number;
  turnPrev: number | null;
}

/** The sculpted crest is the second 'anatomy-art' mesh on the body (after the body itself): thin, high, near the withers. */
export function findMane(body: THREE.Object3D): THREE.Mesh | null {
  for (const o of body.children) {
    const me = o as THREE.Mesh;
    if (!me.isMesh || me.name !== 'anatomy-art' || !me.geometry) continue;
    me.geometry.computeBoundingBox();
    const b = me.geometry.boundingBox!;
    if (b.max.y > 2.0 && b.max.z - b.min.z < 0.3) return me;
  }
  return null;
}

/** Call after mountHorseAnatomy and the plain-material swap, before batchRig. No-op when off or when the pieces are missing. */
export function rigHorseHair(m: THREE.Group, a: HorseAnatomyAnchors, p: HorseAnatomyPalette): void {
  unrigHorseHair(m);
  if (!on()) return;
  const mane = findMane(a.body);
  if (!mane) return;
  const pivot = new THREE.Group();
  pivot.name = 'mane-pivot';
  pivot.position.copy(MANE_ROOT);
  a.body.add(pivot);
  mane.position.sub(MANE_ROOT);
  pivot.add(mane); // the pivot carries the mane; its world matrix moves with the body, the rig batch follows it like a leg
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  let tail: THREE.Object3D | null = (m.userData.motionTail as THREE.Object3D | undefined) ?? null;
  let tailArt: THREE.Mesh | null = null;
  let oldTailVisible = true;
  let tailAdded = false;
  if (tail && (tail as THREE.Mesh).isMesh) {
    // fauna.ts builds the horse's tail capsule but never adds it to the rig, so the horse had no tail at all: it joins the body here
    if (!tail.parent) {
      a.body.add(tail);
      tailAdded = true;
    }
    tailArt = sculptedHorseTail(p, 'near') as THREE.Mesh;
    tailArt.name = 'anatomy-tail';
    tailArt.material = mat;
    tailArt.rotation.z = -0.85; // net lean -0.3 rad: root at the croup, the strand hangs behind the hocks, not inside the rump
    tail.add(tailArt);
    const tm = tail as THREE.Mesh;
    oldTailVisible = (tm.material as THREE.Material).visible;
    (tm.material as THREE.Material).visible = false; // the capsule stays (animal-rig drives it) but is not drawn
  } else tail = null;
  const rig: HairRig = { pivot, mane, tail, tailRest: tail ? tail.rotation.y : 0, pitch: 0, roll: 0, turnPrev: null };
  m.userData.hairRig = rig;
  m.userData.hairCleanup = () => {
    mane.position.add(MANE_ROOT);
    a.body.add(mane); // back to the body: the anatomy cleanup disposes it there
    pivot.removeFromParent();
    if (tailArt) {
      tailArt.removeFromParent();
      tailArt.geometry.dispose();
    }
    if (tail) ((tail as THREE.Mesh).material as THREE.Material).visible = oldTailVisible;
    if (tail && tailAdded) tail.removeFromParent();
    mat.dispose();
    m.userData.hairRig = undefined;
  };
  horseHairStats.rigged++;
}

export function unrigHorseHair(m: THREE.Group): void {
  (m.userData.hairCleanup as (() => void) | undefined)?.();
  m.userData.hairCleanup = undefined;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, Number.isFinite(v) ? v : 0));

/** Pure: the target sway of the mane for a speed (m/s), a signed turn rate (rad/s) and the tail swing (rad). */
export function maneTarget(speed: number, turn: number, tailSwing: number): { pitch: number; roll: number } {
  const run = clamp(speed / 7, 0, 1);
  return {
    pitch: clamp(-MANE_MAX_PITCH * run, -MANE_MAX_PITCH, 0), // streams back
    roll: clamp(-turn * 0.04 + tailSwing * 0.25, -MANE_MAX_ROLL, MANE_MAX_ROLL), // lags a turn, follows the tail
  };
}

/** Per frame, after the animal rig moved the tail. `speed` is the gait speed already used for the legs. */
export function swayHorseHair(m: THREE.Group, speed: number, dt: number): void {
  const r = m.userData.hairRig as HairRig | undefined;
  if (!r) return;
  const yaw = m.rotation.y;
  const turn = r.turnPrev === null || dt <= 0 ? 0 : clamp(Math.atan2(Math.sin(yaw - r.turnPrev), Math.cos(yaw - r.turnPrev)) / dt, -4, 4);
  r.turnPrev = yaw;
  const swing = r.tail ? r.tail.rotation.y - r.tailRest : 0;
  const t = maneTarget(speed, turn, swing);
  const k = 1 - Math.exp(-Math.max(0, dt) * 5);
  r.pitch += (t.pitch - r.pitch) * k;
  r.roll += (t.roll - r.roll) * k;
  const gait = (m.userData.horseGait as { gait?: string } | undefined)?.gait ?? '';
  const flutter = horseFxOn() ? hairFlutter(speed, performance.now() / 1000, gait) : 0;
  r.pivot.rotation.z = r.pitch + flutter;
  r.pivot.rotation.x = r.roll + flutter * 0.35;
  horseHairStats.swaying++;
  horseHairStats.maxPitch = Math.max(horseHairStats.maxPitch, Math.abs(r.pitch));
  horseHairStats.maxRoll = Math.max(horseHairStats.maxRoll, Math.abs(r.roll));
}
