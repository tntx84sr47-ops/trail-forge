import type * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import type { Poser } from './pose';

/**
 * WORLD N1 — a thin "alive" layer on top of the shared Poser for villagers (the hero's poses are untouched).
 * Runs after poser.update() and writes joint rotations as  poser value + offset , so it never accumulates:
 *  - looks at the player: the head (and a little of the torso) turns toward a player within 7 m while idle, talking or walking;
 *  - idle fidgets per villager, chosen from its seed and time: hands behind the back, look around, scratch head, stretch, arms crossed;
 *  - elders stoop and walk a bit slower in the shoulders; children bounce;
 *  - work: weight shifts between strokes (hips roll, head follows the tool).
 * Pure math on the joints; no allocation per frame except the cached temp vector.
 */

type ArmJ = { shoulder: THREE.Object3D; elbow: THREE.Object3D };
interface Joints {
  body: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armL: ArmJ;
  armR: ArmJ;
}
interface Look {
  child: boolean;
  elder: boolean;
  female: boolean;
  seed: number;
}
interface LifeState {
  t: number;
  look: number; // eased head yaw toward the viewer
  lookP: number; // eased pitch
  fid: number; // eased fidget weight 0..1
  bounce: number;
  lastY?: number;
}

export const FIDGETS = ['behind', 'around', 'scratch', 'stretch', 'crossed'] as const;
export type Fidget = (typeof FIDGETS)[number];

/** Which idle fidget a villager plays at time t (changes every 7–11 s; the gaps between are plain idle). */
export function fidgetAt(seed: number, t: number): { kind: Fidget | null; w: number } {
  const period = 7 + (seed % 4);
  const k = Math.floor((t + seed) / period);
  const u = (t + seed) / period - k; // 0..1 within this slot
  // play during the middle 55% of the slot, smooth in/out
  const w = u < 0.25 || u > 0.8 ? 0 : Math.sin(((u - 0.25) / 0.55) * Math.PI);
  const pick = Math.abs(Math.sin(k * 12.9898 + seed * 78.233)) * 43758.5453;
  const i = Math.floor((pick - Math.floor(pick)) * (FIDGETS.length + 1));
  return { kind: i < FIDGETS.length ? FIDGETS[i]! : null, w };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
function wrap(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Apply the alive layer to one villager group built by createVillager. `viewer` is the player (or camera) position.
 * Returns the yaw the head turned (radians) for tests.
 */
export function npcLife(
  m: THREE.Object3D,
  n: Pick<NpcState, 'x' | 'z' | 'yaw' | 'role' | 'profession'>,
  anim: string,
  dt: number,
  viewer?: { x: number; y?: number; z: number } | null,
): number {
  const j = m.userData.joints as Joints | undefined;
  const look = m.userData.look as Look | undefined;
  const poser = m.userData.poser as Poser | undefined;
  if (!j || !look || !poser) return 0;
  const s: LifeState = (m.userData.life ??= { t: look.seed, look: 0, lookP: 0, fid: 0, bounce: 0 });
  dt = Math.min(dt, 0.1);
  s.t += dt;
  const P = poser.snapshot();
  const k = 1 - Math.exp(-dt / 0.25);

  // ---- look at the viewer
  let wantYaw = 0;
  let wantPitch = 0;
  const calm = anim === 'idle' || anim === 'talk' || anim === 'walk' || anim === 'carry';
  if (viewer && calm) {
    const dx = viewer.x - n.x;
    const dz = viewer.z - n.z;
    const d = Math.hypot(dx, dz);
    if (d < 7 && d > 0.3) {
      const rel = wrap(Math.atan2(dx, dz) - n.yaw);
      if (Math.abs(rel) < 2.0) {
        wantYaw = clamp(rel, -1.1, 1.1) * (anim === 'walk' || anim === 'carry' ? 0.6 : 1);
        wantPitch = look.child ? -0.18 : 0.04;
      }
    }
  }
  s.look += (wantYaw - s.look) * k;
  s.lookP += (wantPitch - s.lookP) * k;

  // ---- idle fidgets (only while really idle and not looking at someone)
  const forced = m.userData.forceFidget as Fidget | undefined; // lab / tests
  const f = anim !== 'idle' ? { kind: null, w: 0 } : forced ? { kind: forced, w: 1 } : fidgetAt(look.seed, s.t);
  const fw = f.kind && Math.abs(s.look) < 0.25 ? f.w : 0;
  s.fid += (fw - s.fid) * k;
  const w = s.fid;

  let headY = P.headRY + s.look * 0.75;
  let headX = P.headRX + s.lookP;
  let torsoY = P.torsoRY + s.look * 0.25;
  let torsoX = P.torsoRX;
  let torsoZ = P.torsoRZ;
  let sLx = P.sLx, sLz = P.sLz, sRx = P.sRx, sRz = P.sRz, sRy = P.sRy, sLy = P.sLy;
  let eLx = P.eLx, eRx = P.eRx;

  if (w > 0.001 && f.kind) {
    // shoulder twist (y) steers the elbow's x-bend: right arm negative = forearm inward, left arm mirrored (probed in the lab)
    const to = (cur: number, v: number) => cur + (v - cur) * w;
    if (f.kind === 'behind') {
      // hands clasped behind the back: twist ~180° so the elbow bends backward
      sLx = to(sLx, 0.22); sLy = to(sLy, 3.0); sLz = to(sLz, -0.12); eLx = to(eLx, -1.15);
      sRx = to(sRx, 0.22); sRy = to(sRy, -3.0); sRz = to(sRz, 0.12); eRx = to(eRx, -1.15);
      torsoX -= 0.05 * w; headX -= 0.05 * w;
    } else if (f.kind === 'around') {
      headY += Math.sin(s.t * 1.1) * 0.9 * w;
      torsoY += Math.sin(s.t * 1.1) * 0.2 * w;
    } else if (f.kind === 'scratch') {
      sRx = to(sRx, -2.6); sRy = to(sRy, 0.9); sRz = to(sRz, -0.2); eRx = to(eRx, -2.3 + Math.sin(s.t * 14) * 0.12);
      headX += 0.1 * w; headY -= 0.15 * w;
    } else if (f.kind === 'stretch') {
      sLx = to(sLx, -2.9); sRx = to(sRx, -2.9); sLz = to(sLz, 0.25); sRz = to(sRz, -0.25);
      eLx = to(eLx, -0.15); eRx = to(eRx, -0.15); torsoX -= 0.12 * w; headX -= 0.25 * w;
    } else if (f.kind === 'crossed') {
      sLx = to(sLx, -0.45); sLy = to(sLy, 1.4); sLz = to(sLz, -0.1); eLx = to(eLx, -1.9);
      sRx = to(sRx, -0.5); sRy = to(sRy, -1.4); sRz = to(sRz, 0.1); eRx = to(eRx, -1.8);
    }
  }

  // ---- age
  if (look.elder) {
    torsoX += 0.16;
    headX -= 0.12;
  }
  const bounce = look.child && (anim === 'idle' || anim === 'talk') ? Math.max(0, Math.sin(s.t * 5 + look.seed)) * 0.025 : 0;
  // the Poser / grounding own body.y; add the bounce on top without stacking on frames the Poser skipped (LOD gate)
  const by = j.body.position.y;
  const baseY = s.lastY !== undefined && Math.abs(by - s.lastY) < 1e-9 ? by - s.bounce : by;
  s.bounce = bounce;
  j.body.position.y = baseY + bounce;
  s.lastY = j.body.position.y;

  // ---- work: weight shift and eyes on the tool
  if (anim === 'chop' || anim === 'mine' || anim === 'hammer' || anim === 'harvest') {
    const ph = poser.phase;
    torsoZ += Math.sin(ph * 0.5) * 0.05;
    headX += 0.1 + Math.max(0, -Math.sin(ph)) * 0.12;
  }

  j.head.rotation.set(headX, headY, 0);
  j.torso.rotation.set(torsoX, torsoY, torsoZ);
  j.armL.shoulder.rotation.set(sLx, sLy, sLz);
  j.armR.shoulder.rotation.set(sRx, sRy, sRz);
  j.armL.elbow.rotation.x = eLx;
  j.armR.elbow.rotation.x = eRx;
  return s.look;
}
