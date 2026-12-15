/**
 * GFX-WINDTHROW — pure placement (no three.js) for fallen giants in the v2 Moontrail woods. An old wood is never all
 * standing trees: storms throw some over by the roots (the root plate torn up on end over the pit it left, the trunk
 * lying downwind), snap others (a tall jagged snag with its top beside it), and old logs rot into the moss. W1: the
 * wind-thrown trees. Placed on a cell grid where the wood is dense (region-trees densityAt, the field the groves follow),
 * only where the whole trunk lies on ground a tree may stand on (okGround: off roads, rivers, the lake, villages), not
 * too steep, clear of the camp and every other lane's keep circles. Deterministic per world and cell. Decorative only.
 */
import { hash01, type FloorEnv } from './woodfloor-model.ts';

export type FallKind = 'thrown' | 'snag' | 'log';

export const WINDTHROW = {
  /** Cell size (m) and candidates per cell. */
  cell: 32,
  tries: 4,
  /** Only where the wood is at least this dense; the chance rises to `chance` in the densest wood. */
  minDensity: 0.38,
  chance: 0.55,
  /** Trunk length (m) and base radius (m). */
  lenMin: 7,
  lenMax: 13,
  rMin: 0.24,
  rMax: 0.42,
  /** The storms come from the west: trees fall toward +x (yaw π/2), within ± spread (rad). */
  fallYaw: Math.PI / 2,
  spread: 0.75,
  /** Along the trunk the ground may not rise or fall more than this per metre. */
  maxGrade: 0.32,
  /** Sample step along the trunk for the ground checks (m). */
  step: 2,
  /** Two fallen trees at least this far apart (base to base, m). */
  gap: 9,
  campClear: 50,
  /** W2: of the fallen, this share is snapped (a snag and its top) and this share old rotting logs; the rest thrown. */
  snagShare: 0.25,
  logShare: 0.22,
  /** A snag stands this tall (m). */
  snagMin: 2.2,
  snagMax: 5,
  /** Drawn within this many metres of the camera, per graphics quality. */
  reach: { low: 0, medium: 75, high: 115, ultra: 150 } as Readonly<Record<string, number>>,
} as const;

export const windthrowOn = (search: string): boolean => new URLSearchParams(search).get('windthrow') !== '0';

export interface Fallen {
  kind: FallKind;
  /** the base (root end) */
  x: number;
  z: number;
  /** direction from the base to the tip (atan2(dx, dz)) */
  yaw: number;
  len: number;
  /** base radius of the trunk */
  r: number;
  /** root plate radius (thrown) */
  plate: number;
  /** 0 fresh (bark, no moss) .. 1 old (mossy, grey) */
  age: number;
  tint: number;
  /** W2: a snapped tree: the snag's height (m) standing at the base end, set back SNAG_BACK m behind the lying top; 0 otherwise */
  snagH: number;
}

/** A snag stands this far behind the base of its broken top (m). */
export const SNAG_BACK = 0.9;

export interface WindEnv extends FloorEnv {
  height(x: number, z: number): number;
}

/** The fallen trees of cell (cx, cz). */
export function cellFallen(env: WindEnv, seed: number, cx: number, cz: number): Fallen[] {
  const out: Fallen[] = [];
  const C = WINDTHROW.cell;
  for (let k = 0; k < WINDTHROW.tries; k++) {
    const h = (i: number) => hash01(seed ^ 0x51a7, cx, cz, k * 13 + i);
    const x = (cx + h(1)) * C, z = (cz + h(2)) * C;
    const d = env.density(x, z);
    if (d < WINDTHROW.minDensity) continue;
    if (h(3) > WINDTHROW.chance * ((d - WINDTHROW.minDensity) / (1 - WINDTHROW.minDensity)) ** 0.7) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < WINDTHROW.campClear) continue;
    const u = h(10);
    const kind: FallKind = u < WINDTHROW.snagShare ? 'snag' : u < WINDTHROW.snagShare + WINDTHROW.logShare ? 'log' : 'thrown';
    // old logs lie any way (the storm that threw them is long forgotten); the rest fell downwind
    const yaw = kind === 'log' ? h(4) * Math.PI * 2 : WINDTHROW.fallYaw + (h(4) * 2 - 1) * WINDTHROW.spread;
    let len = WINDTHROW.lenMin + (WINDTHROW.lenMax - WINDTHROW.lenMin) * h(5);
    const r = WINDTHROW.rMin + (WINDTHROW.rMax - WINDTHROW.rMin) * (0.4 * h(6) + 0.6 * (len - WINDTHROW.lenMin) / (WINDTHROW.lenMax - WINDTHROW.lenMin));
    const snagH = kind === 'snag' ? WINDTHROW.snagMin + (WINDTHROW.snagMax - WINDTHROW.snagMin) * h(11) : 0;
    // the snapped top is the tree less its snag; a rotten log is what is left of one
    if (kind === 'snag') len = Math.max(4, len - snagH * 0.6);
    if (kind === 'log') len = Math.max(3.5, len * 0.55);
    const plate = kind === 'thrown' ? 0.9 + r * 3.2 + 0.3 * h(7) : 0;
    if (!lies(env, x, z, yaw, len, kind === 'thrown' ? plate : kind === 'snag' ? SNAG_BACK + r + 0.5 : 0.5)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < WINDTHROW.gap)) continue;
    out.push({ kind, x, z, yaw, len, r, plate, age: kind === 'log' ? 0.75 + 0.25 * h(8) : h(8) * 0.8, tint: h(9), snagH });
  }
  return out;
}

/** Does a trunk from (x, z) along yaw lie on good ground all the way, not too steep, clear of keep circles? */
export function lies(env: WindEnv, x: number, z: number, yaw: number, len: number, clearR: number): boolean {
  const tx = Math.sin(yaw), tz = Math.cos(yaw);
  let prev = env.height(x, z);
  // from just behind the root plate (the pit) to the tip
  const at: number[] = [];
  for (let s = -clearR; s < len; s += WINDTHROW.step) at.push(s);
  at.push(len); // the tip itself, always
  for (const s of at) {
    const px = x + tx * s, pz = z + tz * s;
    if (!env.ok(px, pz)) return false;
    if ((env.keep ?? []).some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + 1)) return false;
    const y = env.height(px, pz);
    if (s > -clearR && Math.abs(y - prev) / WINDTHROW.step > WINDTHROW.maxGrade) return false; // (the last step may be shorter: stricter)
    prev = y;
  }
  return true;
}

/** Cells whose square touches the disc of radius `r` round (x, z). */
export function fallCellsAround(x: number, z: number, r: number): [number, number][] {
  const c = WINDTHROW.cell;
  const out: [number, number][] = [];
  for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
    for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
      const nx = Math.max(cx * c, Math.min(x, (cx + 1) * c)), nz = Math.max(cz * c, Math.min(z, (cz + 1) * c));
      if (Math.hypot(nx - x, nz - z) <= r) out.push([cx, cz]);
    }
  }
  return out;
}

/** Trunk end points: the base raised on the root plate, the tip resting on the ground (world y of the axis). */
export function trunkEnds(f: Fallen, height: (x: number, z: number) => number): { bx: number; by: number; bz: number; tx: number; ty: number; tz: number } {
  const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
  const tx = f.x + dx * f.len, tz = f.z + dz * f.len;
  // the base hangs off the plate a little above the ground; the crown end lies on it
  // a thrown trunk's base rides on its plate; a snapped top rests on its splintered end; an old log has sunk into the moss
  const sink = f.kind === 'log' ? 0.45 : 1;
  const by = height(f.x, f.z) + (f.kind === 'thrown' ? f.r + 0.35 + f.plate * 0.12 : f.kind === 'snag' ? f.r * 0.85 : f.r * sink);
  // the trunk must clear the ground along its length: lift the tip where a hump rises in between
  let ty = height(tx, tz) + f.r * 0.55 * sink;
  for (let s = 0.25; s < 1; s += 0.25) {
    const g = height(f.x + dx * f.len * s, f.z + dz * f.len * s) + f.r * (1 - 0.45 * s) * 0.9 * sink;
    const onLine = by + (ty - by) * s;
    if (g > onLine) ty += (g - onLine) / s;
  }
  return { bx: f.x, by, bz: f.z, tx, ty, tz };
}

// ---- among the real trees ----

export const AMONG = {
  /** At least this many standing trees within `radius` m of the trunk's middle: a fallen giant lies in a wood. */
  minTrees: 3,
  radius: 15,
  /** No standing trunk closer than this to the fallen one's axis (m, plus its radius). */
  clear: 0.7,
} as const;

/** A point grid over the standing trees (positions of the forest's tree colliders). */
export class TreeIndex {
  private readonly grid = new Map<string, { x: number; z: number }[]>();
  readonly size: number;
  private readonly cell: number;
  constructor(pts: readonly { x: number; z: number }[], cell = 16) {
    this.cell = cell;
    for (const p of pts) {
      const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
      let a = this.grid.get(k);
      if (!a) this.grid.set(k, (a = []));
      a.push(p);
    }
    this.size = pts.length;
  }
  near(x: number, z: number, r: number): { x: number; z: number }[] {
    const c = this.cell, out: { x: number; z: number }[] = [];
    for (let cx = Math.floor((x - r) / c); cx <= Math.floor((x + r) / c); cx++) {
      for (let cz = Math.floor((z - r) / c); cz <= Math.floor((z + r) / c); cz++) {
        for (const p of this.grid.get(`${cx},${cz}`) ?? []) if (Math.hypot(p.x - x, p.z - z) <= r) out.push(p);
      }
    }
    return out;
  }
}

/** Is this fallen tree in a real wood (enough standing trees round it) and not lying through a standing trunk? */
export function amongTrees(f: Fallen, trees: TreeIndex): boolean {
  const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw);
  const mx = f.x + dx * f.len * 0.5, mz = f.z + dz * f.len * 0.5;
  if (trees.near(mx, mz, AMONG.radius).length < AMONG.minTrees) return false;
  const back = f.kind === 'thrown' ? f.plate : f.kind === 'snag' ? SNAG_BACK + f.r : 0;
  for (const p of trees.near(mx, mz, f.len / 2 + back + 2)) {
    // distance from the tree to the segment base − back·dir .. tip
    const s = Math.max(-back, Math.min(f.len, (p.x - f.x) * dx + (p.z - f.z) * dz));
    const d = Math.hypot(p.x - (f.x + dx * s), p.z - (f.z + dz * s));
    if (d < AMONG.clear + f.r + (s <= 0 ? f.plate * 0.6 : 0)) return false;
  }
  return true;
}
