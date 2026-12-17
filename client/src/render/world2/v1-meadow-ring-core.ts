/**
 * W149 V1-MEADOW-RING, pure part (no three): a dense ring of grass blades round the hero on the family (v1) world.
 * Blades are placed per 1 m world cell from a hash of the cell and the seed, so a cell always holds the same blades
 * however often the ring is re-laid (nothing pops or reshuffles as the hero walks). A cell's blades are worked out once
 * (with the caller's `keep` test, which may also set the blade's ground height) and cached; the ring is the cached cells within `r` of the hero, smaller toward the edge.
 */

export const V1_MEADOW_RING = {
  /** ring radius (m); blades shrink from `fadeFrom` to nothing at `r` */
  r: 18,
  fadeFrom: 12,
  /** blades per square metre by quality tier */
  perM2: { low: 3, medium: 6, high: 9, ultra: 12 } as Record<string, number>,
  /** the most blades drawn */
  max: 12000,
  /** re-lay when the hero is this far from where it was laid */
  refreshM: 3,
  /** cached cells farther than r + this from the hero are dropped */
  keepM: 10,
  /** blade size: scale range and height-scale range (the unit blade is 0.12 x 0.55 m) */
  s: [0.75, 1.35] as const,
  h: [0.8, 1.45] as const,
} as const;

export interface RingBlade { x: number; z: number; yaw: number; s: number; h: number; /** ground height, set by the keep test */ y?: number; /** W150: colour multiplier, set by the keep test */ c?: [number, number, number] }

/** 32-bit integer hash → 0..1. */
export function hash3(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The blades of world cell (cx, cz) (1 m cells), before the keep test. */
export function cellBlades(cx: number, cz: number, seed: number, perM2: number): RingBlade[] {
  const out: RingBlade[] = [];
  const base = hash3(cx, cz, seed);
  // perM2 may be fractional: the extra blade appears in that share of cells
  const n = Math.floor(perM2) + (base < perM2 - Math.floor(perM2) ? 1 : 0);
  const S = V1_MEADOW_RING.s, H = V1_MEADOW_RING.h;
  for (let i = 0; i < n; i++) {
    const k = seed + 101 * (i + 1);
    out.push({
      x: cx + hash3(cx, cz, k),
      z: cz + hash3(cz, cx, k + 7),
      yaw: hash3(cx, cz, k + 13) * Math.PI,
      s: S[0] + (S[1] - S[0]) * hash3(cx, cz, k + 29),
      h: H[0] + (H[1] - H[0]) * hash3(cz, cx, k + 41),
    });
  }
  return out;
}

/** How big a blade at distance d from the ring centre is drawn (1 inside fadeFrom, 0 at r). */
export function ringFade(d: number): number {
  const R = V1_MEADOW_RING;
  if (d >= R.r) return 0;
  if (d <= R.fadeFrom) return 1;
  const u = (R.r - d) / (R.r - R.fadeFrom);
  return u * u * (3 - 2 * u);
}

/** Cached per-cell blades and the ring round a point. */
export class MeadowCells<T extends RingBlade = RingBlade> {
  private cells = new Map<number, T[]>();
  /** cells worked out so far (QA) */
  built = 0;
  readonly seed: number;
  readonly perM2: number;
  readonly keep: (b: T) => boolean;
  /** W150: what a cell holds (default: the W149 blades) */
  readonly gen: (cx: number, cz: number) => T[];
  constructor(seed: number, perM2: number, keep: (b: T) => boolean, gen?: (cx: number, cz: number) => T[]) {
    this.seed = seed;
    this.perM2 = perM2;
    this.keep = keep;
    this.gen = gen ?? ((cx, cz) => cellBlades(cx, cz, seed, perM2) as T[]);
  }
  /** Forget every cell (W150: the season changed, so blade colours and flowers are worked out again). */
  clear(): void { this.cells.clear(); }
  static key(cx: number, cz: number): number { return (cx + 32768) * 65536 + (cz + 32768); }
  private cell(cx: number, cz: number): T[] {
    const k = MeadowCells.key(cx, cz);
    let c = this.cells.get(k);
    if (!c) {
      c = this.gen(cx, cz).filter((b) => this.keep(b));
      this.cells.set(k, c);
      this.built++;
    }
    return c;
  }
  /** Call `put(blade, fade)` for every kept blade within the ring round (x, z), nearest cells first; at most `max`. */
  ring(x: number, z: number, max: number, put: (b: T, fade: number) => void): number {
    const R = V1_MEADOW_RING.r;
    const x0 = Math.floor(x - R), x1 = Math.floor(x + R), z0 = Math.floor(z - R), z1 = Math.floor(z + R);
    const order: [number, number, number][] = [];
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const d = Math.hypot(cx + 0.5 - x, cz + 0.5 - z);
        if (d < R + 0.75) order.push([d, cx, cz]);
      }
    }
    order.sort((a, b) => a[0] - b[0]);
    let n = 0;
    for (const [, cx, cz] of order) {
      for (const b of this.cell(cx, cz)) {
        const f = ringFade(Math.hypot(b.x - x, b.z - z));
        if (f <= 0.02) continue;
        if (n >= max) return n;
        put(b, f);
        n++;
      }
    }
    // forget cells far behind
    const far = R + V1_MEADOW_RING.keepM;
    for (const k of this.cells.keys()) {
      const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768;
      if (Math.abs(cx + 0.5 - x) > far || Math.abs(cz + 0.5 - z) > far) this.cells.delete(k);
    }
    return n;
  }
  get size(): number { return this.cells.size; }
}
