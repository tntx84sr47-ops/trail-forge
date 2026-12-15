/**
 * GFX-FALLS — pure placement (no three.js) for mountain water on v2 worlds. The Ridge stream falls ~170 m in 1 km,
 * but the river ribbon (render/world2/rivers-mesh.ts, WORLD) is one smooth tilted surface. Real steep water is white
 * and steps: F1 lays a white-water ribbon over every reach steeper than FALLS.wwStart (whiter the steeper, in bands
 * like the steps of a step-pool stream) and picks the steepest drops as falls (a churning foam pool at the foot, a
 * rock lip at the top). Deterministic per world. Decorative only: off bridges, road crossings and keep circles.
 */
import { hash01, type BankEnv, type BankRiver } from './riverbanks-model.ts';

export const FALLS = {
  /** A reach is white water from this gradient (m of fall per m) … */
  wwStart: 0.05,
  /** … and fully white from this one. */
  wwFull: 0.3,
  /** Smoothing window for the gradient (m either side). */
  gradeSpan: 6,
  /** A fall: at least this drop (m) within FALLS.fallRun metres of river. */
  fallDrop: 2.2,
  fallRun: 8,
  /** Falls at least this far apart along a river (m), at most this many per river. */
  fallGap: 45,
  fallMax: 12,
  /** Clear of a bridge by this much plus the river half width (m). */
  bridgeClear: 8,
  /** Pools and lips drawn within this many metres of the camera, per graphics quality (the ribbon is one draw, all of it). */
  reach: { low: 0, medium: 160, high: 240, ultra: 320 } as Readonly<Record<string, number>>,
} as const;

export const fallsOn = (search: string): boolean => new URLSearchParams(search).get('falls') !== '0';

export interface WhitePoint {
  x: number;
  z: number;
  /** water surface there */
  surface: number;
  /** metres along the river (the foam scrolls along it) */
  s: number;
  /** smoothed gradient there */
  g: number;
  /** unit normal across the river (to the left of the flow) */
  nx: number;
  nz: number;
}

/** One continuous steep reach of a river: the white-water ribbon runs along its points. */
export interface WhiteReach {
  river: string;
  width: number;
  pts: WhitePoint[];
}

export interface Fall {
  river: string;
  /** the lip (top of the drop) */
  x: number;
  z: number;
  top: number;
  /** the foot (bottom of the drop), where the plunge pool churns */
  fx: number;
  fz: number;
  foot: number;
  drop: number;
  /** downstream yaw (atan2(tx, tz)) */
  flow: number;
  width: number;
}

/** Smoothed gradient at each point of a river (fall per metre over ±gradeSpan). */
export function pointGrades(r: BankRiver): number[] {
  const p = r.pts;
  return p.map((q, i) => {
    let a = i, b = i;
    while (a > 0 && q.s - p[a]!.s < FALLS.gradeSpan) a--;
    while (b < p.length - 1 && p[b]!.s - q.s < FALLS.gradeSpan) b++;
    const ds = p[b]!.s - p[a]!.s;
    return ds > 0 ? Math.max(0, (p[a]!.surface - p[b]!.surface) / ds) : 0;
  });
}

function clear(env: BankEnv, r: BankRiver, x: number, z: number, rad: number): boolean {
  for (const b of env.bridges) if (Math.hypot(b.x - x, b.z - z) < FALLS.bridgeClear + r.width / 2 + rad) return false;
  for (const k of env.keep) if (Math.hypot(k.x - x, k.z - z) < k.r + rad) return false;
  return !env.road(x, z);
}

/** The steep reaches of every river, split where it calms down or passes a bridge, a road or a keep circle. */
export function whiteReaches(env: BankEnv): WhiteReach[] {
  const out: WhiteReach[] = [];
  for (const r of env.rivers) {
    const p = r.pts;
    const g = pointGrades(r);
    let cur: WhitePoint[] = [];
    const flush = () => {
      if (cur.length >= 2) out.push({ river: r.id, width: r.width, pts: cur });
      cur = [];
    };
    for (let i = 0; i < p.length; i++) {
      const q = p[i]!;
      // a point belongs to a reach if it or a neighbour is steep (the ribbon fades in over one sample)
      const steep = Math.max(g[i]!, g[i - 1] ?? 0, g[i + 1] ?? 0) >= FALLS.wwStart;
      if (!steep || !clear(env, r, q.x, q.z, 1) || (env.inLake?.(q.x, q.z) ?? false)) { flush(); continue; }
      const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      cur.push({ x: q.x, z: q.z, surface: q.surface, s: q.s, g: g[i]! >= FALLS.wwStart ? g[i]! : 0, nx: -dz / l, nz: dx / l });
    }
    flush();
  }
  return out;
}

/** The steepest drops of each river, FALLS.fallGap apart: falls with a lip and a plunge pool. */
export function falls(env: BankEnv): Fall[] {
  const out: Fall[] = [];
  for (const r of env.rivers) {
    const p = r.pts;
    const cand: { i: number; j: number; drop: number }[] = [];
    for (let i = 0; i < p.length - 1; i++) {
      let j = i + 1;
      while (j < p.length - 1 && p[j + 1]!.s - p[i]!.s <= FALLS.fallRun) j++;
      const drop = p[i]!.surface - p[j]!.surface;
      if (drop >= FALLS.fallDrop) cand.push({ i, j, drop: drop + hash01(r.id, i) * 0.01 });
    }
    cand.sort((a, b) => b.drop - a.drop);
    const mine: Fall[] = [];
    for (const c of cand) {
      if (mine.length >= FALLS.fallMax) break;
      const a = p[c.i]!, b = p[c.j]!;
      if (mine.some((f) => Math.hypot(f.x - a.x, f.z - a.z) < FALLS.fallGap)) continue;
      if (!clear(env, r, a.x, a.z, 3) || !clear(env, r, b.x, b.z, 3)) continue;
      if (env.inLake?.(b.x, b.z)) continue;
      mine.push({ river: r.id, x: a.x, z: a.z, top: a.surface, fx: b.x, fz: b.z, foot: b.surface, drop: a.surface - b.surface, flow: Math.atan2(b.x - a.x, b.z - a.z), width: r.width });
    }
    out.push(...mine);
  }
  return out;
}

/** White-water strength 0..1 for a gradient (the ribbon's alpha scale). */
export const whiteness = (g: number): number => Math.max(0, Math.min(1, (g - FALLS.wwStart) / (FALLS.wwFull - FALLS.wwStart)));
