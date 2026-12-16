/**
 * GFX-RUINS — pure placement (no three.js) for the deserted places of the v2 Moontrail worlds: where people once
 * lived and left. R1 deserted steadings: a roofless cottage (broken gables, tumbled wall-heads, a door and a window
 * gap toward the slope's fall, a rotten roof-beam fallen inside, nettles and an elder grown up in the room) with its
 * kale-yard wall beside, on gentle open ground on the hills, well away from today's villages. R2 ruined towers: the
 * stump of a round keep (its top broken jagged, a doorway, ivy up one side, rubble round its foot) on a brow or the
 * high ground, seen from far. Sites from a cell scan (one hashed candidate per cell); steadings on the middle
 * heights, towers highest first. Deterministic per world (seed); decorative only: no collision, nothing saved.
 *
 * Frame of a ruin (partAt from woodcraft-model): the origin is the building's middle, +z points down the slope (the
 * door's side); a steading's x runs along the cottage's length, its kale-yard on +x.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';

export type RuinKind = 'steading' | 'tower';

export const RUIN = {
  /** World scan: one candidate per cell (m) over ±extent (m). */
  cell: 120,
  extent: 1100,
  salt: 8117,
  villageClear: 170,
  campClear: 150,
  keepClear: 20,
  /** Two ruins at least this far apart (m). */
  gap: 150,
  /** Steadings: height band (m), slope (deg), relief (m) over the footprint, wood potential at most. */
  steading: { minY: 14, maxY: 110, maxSlope: 10, relief: 1.6, maxDensity: 0.7, cap: 5 },
  /** Towers: on the high ground (highest first), at most this relief (m) under the stump and its rubble. */
  tower: { minY: 30, maxY: 128, relief: 3, maxDensity: 0.85, cap: 2 },
  /** No standing tree within the footprint + this (m). */
  treeClear: 2.5,
  /** The cottage (m): length along x, depth along z, wall thickness, gable height; the kale-yard (beside, +x). */
  cottage: { w: 7.2, d: 4.6, wall: 0.6, eaves: 2.3, gable: 4.1 },
  yard: { x: 8.6, z: 0.4, w: 8.4, d: 7.2 },
  /** The tower (m): outer radius, wall thickness, the highest piece of wall left. */
  keep: { r: 3.6, wall: 1.1, top: 8.5, rubble: 6.2 },
  reach: { low: 0, medium: 260, high: 380, ultra: 520 } as Readonly<Record<string, number>>,
} as const;

export const ruinsOn = (search: string): boolean => new URLSearchParams(search).get('ruins') !== '0';

export interface Ruin { kind: RuinKind; x: number; z: number; y: number; yaw: number; variant: number; tint: number }

/** The ground points a ruin must hold, in its frame. */
export function footprint(kind: RuinKind): [number, number][] {
  if (kind === 'tower') {
    const R = RUIN.keep.rubble, out: [number, number][] = [[0, 0]];
    for (let i = 0; i < 10; i++) out.push([Math.sin((i / 10) * Math.PI * 2) * R, Math.cos((i / 10) * Math.PI * 2) * R]);
    return out;
  }
  const { w, d } = RUIN.cottage, Y = RUIN.yard;
  return [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2],
    [Y.x - Y.w / 2, Y.z - Y.d / 2], [Y.x + Y.w / 2, Y.z - Y.d / 2], [Y.x + Y.w / 2, Y.z + Y.d / 2], [Y.x - Y.w / 2, Y.z + Y.d / 2], [Y.x, Y.z]];
}

/** The footprint's radius (m) from the frame's origin: for spacing, trees and the avoid lists. */
export const ruinR = (kind: RuinKind): number => (kind === 'tower' ? RUIN.keep.rubble : RUIN.yard.x + RUIN.yard.w / 2);

/** The slope's fall at (x, z): the yaw whose +z points downhill. */
function fallYaw(env: WoodEnv, x: number, z: number): number {
  const s = 4, gx = env.height(x + s, z) - env.height(x - s, z), gz = env.height(x, z + s) - env.height(x, z - s);
  return Math.atan2(-gx, -gz);
}

/**
 * R1–R2: the ruins of a world. Towers first (from the highest candidates), then steadings (from the rest, in hash
 * order); each clear of the villages, the camp, the keep circles, `avoid` and each other, on open, even, good ground.
 */
export function ruins(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Ruin[] {
  const C = RUIN.cell, E = RUIN.extent;
  const cand: { x: number; z: number; y: number; h: number }[] = [];
  for (let i = Math.floor(-E / C); i <= Math.ceil(E / C); i++) for (let j = Math.floor(-E / C); j <= Math.ceil(E / C); j++) {
    const x = (i + 0.15 + 0.7 * hash01(seed, RUIN.salt, i, j)) * C, z = (j + 0.15 + 0.7 * hash01(seed, RUIN.salt + 1, i, j)) * C;
    const y = env.height(x, z);
    if (!Number.isFinite(y)) continue;
    cand.push({ x, z, y, h: hash01(seed, RUIN.salt + 2, i, j) });
  }
  const out: Ruin[] = [];
  const fits = (kind: RuinKind, x: number, z: number, y: number): number | null => {
    const T = kind === 'tower' ? RUIN.tower : RUIN.steading, R = ruinR(kind);
    if (y < T.minY || y > T.maxY) return null;
    if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + RUIN.villageClear)) return null;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < RUIN.campClear) return null;
    if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + RUIN.keepClear + R)) return null;
    if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + R)) return null;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < RUIN.gap)) return null;
    if (env.density(x, z) > T.maxDensity) return null;
    if (kind === 'steading') {
      const s = 5, gx = env.height(x + s, z) - env.height(x - s, z), gz = env.height(x, z + s) - env.height(x, z - s);
      if (Math.hypot(gx, gz) / (2 * s) > Math.tan((RUIN.steading.maxSlope * Math.PI) / 180)) return null;
    }
    const yaw = fallYaw(env, x, z);
    let lo = Infinity, hi = -Infinity;
    for (const [lx, lz] of footprint(kind)) {
      const p = partAt({ x, z, yaw }, lx, lz);
      if (!env.ok(p.x, p.z)) return null;
      const yy = env.height(p.x, p.z);
      lo = Math.min(lo, yy);
      hi = Math.max(hi, yy);
    }
    if (hi - lo > T.relief) return null;
    if (trees && trees.near(x, z, R + RUIN.treeClear).length) return null;
    return yaw;
  };
  let towers = 0, steadings = 0;
  for (const c of [...cand].sort((a, b) => b.y - a.y)) {
    if (towers >= RUIN.tower.cap) break;
    const yaw = fits('tower', c.x, c.z, c.y);
    if (yaw === null) continue;
    out.push({ kind: 'tower', x: c.x, z: c.z, y: c.y, yaw, variant: c.h < 0.5 ? 0 : 1, tint: c.h });
    towers++;
  }
  for (const c of [...cand].sort((a, b) => a.h - b.h)) {
    if (steadings >= RUIN.steading.cap) break;
    const yaw = fits('steading', c.x, c.z, c.y);
    if (yaw === null) continue;
    out.push({ kind: 'steading', x: c.x, z: c.z, y: c.y, yaw, variant: Math.floor(c.h * 997) % 2, tint: c.h });
    steadings++;
  }
  return out;
}
