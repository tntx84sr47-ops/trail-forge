/**
 * GFX-DEWGRASS (LIVEOPS) — «dew on the meadow at dawn, and the dew trail»: the rules, pure (no three.js; dewgrass.ts and
 * the tests use them). Countless dew drops on the grass tops round the camera give the meadow a silver sheen toward a low
 * sun, and a few of them flash the sun at you as you move. Where the hero and the family walked, the dew is knocked off
 * the blades: a dark trail stays in the sheen behind them until the dew dries. The dew clock is GFX-DEWWEBS's dewK.
 */
import type { WebGround } from './dewwebs-model.ts';

export const DG = {
  /** the dew layer: a square patch round the camera (m), its grid step (m), and how high it floats (the grass tops) */
  half: 20,
  grid: 2,
  /** the patch moves in whole steps of this (m): refilled every `snap` metres of walking, never swimming */
  snap: 4,
  lift: 0.22,
  /** it fades out between fadeLo and fadeHi metres from the camera */
  fadeLo: 13,
  fadeHi: 19,
  /** no dew sheen in the woods' shade (wood density above this) */
  woodMax: 0.6,
  /** the finest glint cell (m) near the camera; coarser by powers of two as a pixel covers more ground */
  glintCell: 0.025,
  /** share of glint cells that hold a drop catching the sun */
  glintShare: 0.4,
  /** the trail: a point every `step` m of walking, `len` points kept (shared by every walker), knocked off within `r` m */
  step: 0.55,
  len: 96,
  r: 0.5,
  /** the trail texture: res × res texels over the patch */
  res: 128,
} as const;

export function dewgrassOff(search: string): boolean {
  return /[?&]dewgrass=0\b/.test(search);
}

/** 0..1 how much dew the meadow at (x, z) can carry: 0 off the meadow (roads, water, villages) and in the woods. */
export function meadowK(g: WebGround, x: number, z: number): number {
  if (!g.ok(x, z)) return 0;
  const w = g.density(x, z);
  return w >= DG.woodMax ? 0 : 1 - (w / DG.woodMax) ** 2;
}

/** The patch's corner snapped to the grid round (cx, cz): the dew layer moves in whole steps, so it never swims. */
export function patchOrigin(cx: number, cz: number): [number, number] {
  return [Math.round(cx / DG.snap) * DG.snap - DG.half, Math.round(cz / DG.snap) * DG.snap - DG.half];
}

/** The walkers' trail: its points (oldest first) and each walker's last point. */
export type Trail = { pts: [number, number][]; last: Map<string, [number, number]> };

export function newTrail(): Trail {
  return { pts: [], last: new Map() };
}

/**
 * Add a trail point for each walker that has gone DG.step metres since its last one (the oldest points drop off after
 * DG.len). A walker that jumps far (a teleport, a new world) starts a fresh line. Returns whether the trail changed.
 */
export function stepTrail(t: Trail, walkers: readonly { id: string; x: number; z: number }[]): boolean {
  let changed = false;
  for (const w of walkers) {
    const l = t.last.get(w.id);
    const d = l ? Math.hypot(w.x - l[0], w.z - l[1]) : Infinity;
    if (d < DG.step) continue;
    if (l && d < DG.step * 6) {
      // fill the gap so a fast walker leaves an unbroken line
      const n = Math.floor(d / DG.step);
      for (let k = 1; k <= n; k++) t.pts.push([l[0] + ((w.x - l[0]) * k) / n, l[1] + ((w.z - l[1]) * k) / n]);
    } else t.pts.push([w.x, w.z]);
    t.last.set(w.id, [w.x, w.z]);
    changed = true;
  }
  if (t.pts.length > DG.len) t.pts.splice(0, t.pts.length - DG.len);
  return changed;
}

/** 0..1: how much of the dew at (x, z) the walkers knocked off (1 on the trail, 0 away from it). Mirrors the GLSL. */
export function knocked(x: number, z: number, pts: readonly (readonly [number, number])[]): number {
  let k = 0;
  for (const p of pts) {
    const d = Math.hypot(x - p[0], z - p[1]);
    k = Math.max(k, 1 - Math.min(1, Math.max(0, (d - DG.r * 0.6) / (DG.r * 0.4))));
  }
  return k;
}

/** The trail as a res × res byte texture over the square (x0, z0, size): 255 = all the dew knocked off. */
export function trailRaster(pts: readonly (readonly [number, number])[], x0: number, z0: number, size: number, res: number = DG.res): Uint8Array {
  const out = new Uint8Array(res * res);
  if (!pts.length) return out;
  const t = size / res;
  for (const p of pts) {
    const i0 = Math.max(0, Math.floor((p[0] - DG.r - x0) / t)), i1 = Math.min(res - 1, Math.floor((p[0] + DG.r - x0) / t));
    const j0 = Math.max(0, Math.floor((p[1] - DG.r - z0) / t)), j1 = Math.min(res - 1, Math.floor((p[1] + DG.r - z0) / t));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * t, z = z0 + (j + 0.5) * t;
        const d = Math.hypot(x - p[0], z - p[1]);
        const k = 1 - Math.min(1, Math.max(0, (d - DG.r * 0.6) / (DG.r * 0.4)));
        const v = Math.round(k * 255);
        if (v > out[j * res + i]!) out[j * res + i] = v;
      }
    }
  }
  return out;
}
