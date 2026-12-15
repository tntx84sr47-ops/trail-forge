/**
 * GFX-18 (ITEMS/GFX): damaged and weathered buildings show it. Every placed piece already has durability (`hp`, Q2): it
 * decays outside a paid territory (down to a quarter in Family / Classic, see world/collapse-rules.ts decayFloor) and
 * takes blows; `buildRepair` restores it. Until now only a HUD bar showed it. Pure model, without three: which faces of
 * which pieces carry a damage overlay, and how bad it is. Drawn by build-damage.ts as instanced quads over the faces;
 * world/builds.ts (another lane) is not touched.
 */
import type { GameState, PlacedBuild } from '@shared/types.ts';
import { BUILDABLES } from '@shared/data.ts';
import { hpOf, maxHp } from '@shared/building.ts';
import { LANDMARK_HP_MUL } from '@shared/rights.ts';

/** 0 = sound, 1 = weathered (streaks, grime), 2 = cracked, 3 = broken (holes, splinters / chipped stone). */
export type DamageStage = 0 | 1 | 2 | 3;

export const STAGE_AT = { weathered: 0.7, cracked: 0.4, broken: 0.15 } as const;

/** Pieces whose faces are plain boxes in world/builds.ts makeBoxes (a window is a frame with a hole: skipped). */
export const DAMAGE_PIECES: ReadonlySet<string> = new Set(['wall', 'door', 'gate', 'crate']);

/** Share of full durability left, 0..1 (a landmark's full is ×LANDMARK_HP_MUL, as buildRepair counts it). */
export function hpShare(b: PlacedBuild): number {
  const full = maxHp(b.mat) * (b.landmark ? LANDMARK_HP_MUL : 1);
  return full > 0 ? Math.max(0, Math.min(1, hpOf(b) / full)) : 1;
}

export function damageStage(share: number): DamageStage {
  if (share < STAGE_AT.broken) return 3;
  if (share < STAGE_AT.cracked) return 2;
  if (share < STAGE_AT.weathered) return 1;
  return 0;
}

/** One overlay quad: centre, facing yaw (the quad's normal points along (sin yaw, cos yaw)), size, stage, material, mirror. */
export type DamageQuad = { uid: string; x: number; y: number; z: number; yaw: number; w: number; h: number; stage: DamageStage; mat: PlacedBuild['mat']; flip: boolean };

const LIFT = 0.006; // off the face, against z-fighting (plus polygonOffset in the material)

/** Small stable hash of a uid (per-piece variety: which side is mirrored). */
export function seedOf(uid: string): number {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) h = Math.imul(h ^ uid.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Damage quads for one piece: both big faces of a wall / door / gate, the four sides of a crate. A piece must be finished
 * (no construction stage in progress) and not a village building model (those are not makeBoxes boxes).
 */
export function damageQuads(b: PlacedBuild): DamageQuad[] {
  if (!DAMAGE_PIECES.has(b.id) || b.villageBuildingType || (b.stage && b.stage !== 'done')) return [];
  const stage = damageStage(hpShare(b));
  if (!stage) return [];
  const def = BUILDABLES.find((d) => d.id === b.id);
  if (!def) return [];
  const [w, h, d] = def.size as [number, number, number];
  const yaw = b.rot + (b.id === 'door' && b.open ? Math.PI / 2 : 0);
  const cy = b.y + h / 2;
  const seed = seedOf(b.uid);
  const out: DamageQuad[] = [];
  const face = (ang: number, half: number, fw: number, fh: number, k: number) => {
    const a = yaw + ang;
    out.push({ uid: b.uid, x: b.x + Math.sin(a) * (half + LIFT), y: cy, z: b.z + Math.cos(a) * (half + LIFT), yaw: a, w: fw, h: fh, stage, mat: b.mat, flip: ((seed >> k) & 1) === 1 });
  };
  if (b.id === 'crate') {
    // makeBoxes crate: body 0.91 of the size between two full-size bands; the quad covers the body's face.
    for (let k = 0; k < 4; k++) face((k * Math.PI) / 2, (k % 2 ? w : d) * 0.455, (k % 2 ? d : w) * 0.9, h * 0.9, k);
  } else {
    face(0, d / 2, w * 0.98, h * 0.98, 0);
    face(Math.PI, d / 2, w * 0.98, h * 0.98, 1);
  }
  return out;
}

export const DAMAGE_NEAR = 45; // m: overlays only near the camera focus
export const DAMAGE_MAX = 96; // quads per stage (one instanced draw per stage)

/** All quads near `focus`, nearest first, at most DAMAGE_MAX per stage. */
export function damageLayout(builds: ReadonlyArray<PlacedBuild>, focus: { x: number; z: number }, near = DAMAGE_NEAR): DamageQuad[] {
  const cand = builds
    .map((b) => ({ b, d: Math.hypot(b.x - focus.x, b.z - focus.z) }))
    .filter((c) => c.d <= near)
    .sort((a, b) => a.d - b.d);
  const per = [0, 0, 0, 0];
  const out: DamageQuad[] = [];
  for (const { b } of cand) {
    for (const q of damageQuads(b)) {
      if (per[q.stage]! >= DAMAGE_MAX) continue;
      per[q.stage]!++;
      out.push(q);
    }
  }
  return out;
}

/** Re-layout key: pieces near the focus with their stage, place and door state (hp moves within a stage change nothing). */
export function damageKey(builds: ReadonlyArray<PlacedBuild>, focus: { x: number; z: number }, near = DAMAGE_NEAR): string {
  let k = '';
  for (const b of builds) {
    if (!DAMAGE_PIECES.has(b.id) || Math.hypot(b.x - focus.x, b.z - focus.z) > near) continue;
    const s = damageStage(hpShare(b));
    if (s) k += `${b.uid}:${s}:${b.x.toFixed(1)}:${b.z.toFixed(1)}:${b.y.toFixed(1)}:${b.rot.toFixed(2)}:${b.open ? 1 : 0}:${b.stage ?? ''}|`;
  }
  return k;
}

/** The game state fields this layer reads. */
export type DamageState = Pick<GameState, 'builds'>;
