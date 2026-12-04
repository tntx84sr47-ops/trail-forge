/** World v2 geometry helpers: pure, deterministic, no three.js. */

export interface P2 {
  x: number;
  z: number;
}

/** Even-odd point-in-polygon test (polygon as [x, z] pairs). */
export function insidePolygon(x: number, z: number, poly: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]!;
    const [xj, zj] = poly[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance from (px, pz) to segment a-b, plus the clamped parameter t in [0, 1]. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; t: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const l2 = abx * abx + abz * abz;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / l2)) : 0;
  return { d: Math.hypot(px - ax - abx * t, pz - az - abz * t), t };
}

export function polygonEdgeDist(x: number, z: number, poly: readonly (readonly [number, number])[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    best = Math.min(best, segDist(x, z, poly[j]![0], poly[j]![1], poly[i]![0], poly[i]![1]).d);
  }
  return best;
}

/** Do segments a-b and c-d properly intersect? Returns the parameter on a-b, or -1. */
export function segIntersect(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): number {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const den = rX * sZ - rZ * sX;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((cx - ax) * sZ - (cz - az) * sX) / den;
  const u = ((cx - ax) * rZ - (cz - az) * rX) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}

/** Centripetal-free uniform Catmull-Rom resample of a polyline at roughly `step` metres; endpoints kept exactly. */
export function smoothPolyline(pts: readonly P2[], step: number): P2[] {
  if (pts.length < 2) return pts.map((p) => ({ ...p }));
  const out: P2[] = [{ ...pts[0]! }];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const n = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  return out;
}

export function polylineLength(pts: readonly P2[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  return l;
}

/** Uniform grid of segment references for fast "what is near (x, z)" queries. */
export class SegGrid {
  private readonly cells = new Map<number, number[]>();
  readonly cell: number;
  constructor(cell: number) {
    this.cell = cell;
  }
  private key(i: number, j: number): number {
    return (i + 4096) * 8192 + (j + 4096);
  }
  /** Register segment `id` covering the bbox of a-b grown by `pad`. */
  add(id: number, ax: number, az: number, bx: number, bz: number, pad: number): void {
    const i0 = Math.floor((Math.min(ax, bx) - pad) / this.cell);
    const i1 = Math.floor((Math.max(ax, bx) + pad) / this.cell);
    const j0 = Math.floor((Math.min(az, bz) - pad) / this.cell);
    const j1 = Math.floor((Math.max(az, bz) + pad) / this.cell);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = this.key(i, j);
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push(id);
      }
    }
  }
  near(x: number, z: number): readonly number[] {
    return this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? EMPTY;
  }
}
const EMPTY: readonly number[] = [];

export const smoothstep = (e0: number, e1: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Small deterministic hash in [0, 1) from integers. */
export function hash01(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
