/**
 * W147 V1-TRAMPLE, pure part (no three): where the hero, Adam or Jacqueline walk through tall plants, those plants
 * bend flat away from the walker and slowly stand back up. A trample memory keeps recent footfalls (a point every
 * `stepM` a walker moves, with its heading); `bendAt` says how far a plant at (x, z) is bent now and which way.
 * Plants right on the track lean along the walk, plants beside it lean out of it, as grass does behind a person.
 */

export const V1_TRAMPLE = {
  /** a footfall every this many metres a walker moves */
  stepM: 0.35,
  /** a walker that jumps farther than this in one sample (teleport, respawn) starts a new track */
  jumpM: 6,
  /** plants within this of a footfall are bent; full bend inside `core` of it */
  radius: 0.75,
  core: 0.4,
  /** at full bend: height multiplier and lean (radians) */
  flatY: 0.3,
  lean: 1.25,
  /** a footfall holds the plants flat this long, then they stand back up over `riseS` */
  holdS: 6,
  riseS: 55,
  /** the most footfalls kept (oldest dropped first) */
  maxPts: 900,
  /** spatial grid cell (m) of the plant index */
  cellM: 2,
  /** bends are re-written at most this often (s) */
  tickS: 0.1,
  /** W148: the meadow-grass trample texture round the hero: n x n cells of cellM, re-centred when the hero is recentreM off */
  field: { n: 96, cellM: 0.25, recentreM: 4 },
  /** W148: how far a flattened meadow blade leans (its tip moves this × its height along the lean) */
  meadowLean: 0.9,
} as const;

/** W148: footprint width of the walkers that trample (× radius); kinds not listed (rabbits, foxes, birds …) do not. */
export const TRAMPLE_WALKERS: Readonly<Record<string, number>> = {
  hero: 1, adam: 0.8, jacqueline: 0.9, horse: 1.5, elk: 1.4, moose: 1.4, bison: 1.5, cow: 1.4, bear: 1.3, deer: 1.1, boar: 1.1, wolf: 1,
};
/** The widest footprint (for grid searches). */
export const TRAMPLE_MAX_W = Math.max(...Object.values(TRAMPLE_WALKERS));

export interface Footfall { x: number; z: number; t: number; hx: number; hz: number; /** W148: footprint width (× radius), 1 if absent */ w?: number }
export interface Bend { k: number; dx: number; dz: number }

/** Smooth 0..1 between a and b. */
function smooth(a: number, b: number, v: number): number {
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

/** How bent a footfall of this age still holds its plants: 1 for `holdS`, then easing back to 0 over `riseS`. */
export function trampleAgeK(ageS: number): number {
  if (ageS < 0) return 0;
  return 1 - smooth(V1_TRAMPLE.holdS, V1_TRAMPLE.holdS + V1_TRAMPLE.riseS, ageS);
}

/** How much a footfall at distance d bends a plant: 1 inside `core`, 0 past `radius`. */
export function trampleDistK(d: number): number {
  return 1 - smooth(V1_TRAMPLE.core, V1_TRAMPLE.radius, d);
}

/** Recent footfalls of every walker. */
export class TrampleMemory {
  readonly pts: Footfall[] = [];
  private last = new Map<string, { x: number; z: number }>();

  /** Feed a walker's position at time t (s); records a footfall each `stepM` moved. Returns true if one was added. */
  walk(id: string, x: number, z: number, t: number, w = 1): boolean {
    const l = this.last.get(id);
    if (!l) { this.last.set(id, { x, z }); return false; }
    const d = Math.hypot(x - l.x, z - l.z);
    if (d > V1_TRAMPLE.jumpM) { this.last.set(id, { x, z }); return false; }
    if (d < V1_TRAMPLE.stepM) return false;
    this.add({ x, z, t, hx: (x - l.x) / d, hz: (z - l.z) / d, ...(w !== 1 ? { w } : {}) });
    this.last.set(id, { x, z });
    return true;
  }

  add(f: Footfall): void {
    this.pts.push(f);
    if (this.pts.length > V1_TRAMPLE.maxPts) this.pts.splice(0, this.pts.length - V1_TRAMPLE.maxPts);
  }

  /** Drop footfalls that no longer bend anything. */
  prune(now: number): void {
    const keep = V1_TRAMPLE.holdS + V1_TRAMPLE.riseS;
    let i = 0;
    while (i < this.pts.length && now - this.pts[i].t > keep) i++;
    if (i) this.pts.splice(0, i);
  }

  clear(): void { this.pts.length = 0; this.last.clear(); }
}

/** The lean of a plant at offset (ox, oz) from footfall p: along the walk on the track, out of it beside it (unit vector). */
function leanDir(p: Footfall, ox: number, oz: number, r: number): [number, number] {
  const side = ox * -p.hz + oz * p.hx; // signed distance left of the walk line
  const f = Math.min(1, Math.abs(side) / r), sg = Math.sign(side);
  const lx = p.hx * (1 - f) - p.hz * sg * f;
  const lz = p.hz * (1 - f) + p.hx * sg * f;
  const n = Math.hypot(lx, lz) || 1;
  return [lx / n, lz / n];
}

/** The bend of a plant at (x, z) from these footfalls at time now: the strongest one wins; direction out of the track. */
export function bendAt(pts: readonly Footfall[], x: number, z: number, now: number): Bend {
  let best = 0, bx = 0, bz = 0;
  for (const p of pts) {
    const w = p.w ?? 1, r = V1_TRAMPLE.radius * w;
    const ox = x - p.x, oz = z - p.z;
    const d = Math.hypot(ox, oz);
    if (d >= r) continue;
    const k = trampleDistK(d / w) * trampleAgeK(now - p.t);
    if (k <= best) continue;
    best = k;
    [bx, bz] = leanDir(p, ox, oz, r);
  }
  return { k: best, dx: bx, dz: bz };
}

/**
 * W148: paint the footfalls into an n x n RGBA texture whose cell (i, j) centre is (x0 + (i + .5) cellM, z0 + (j + .5) cellM):
 * R = bend 0..255, G/B = lean direction x/z mapped from -1..1 to 0..255. The strongest bend wins per cell. Returns cells set.
 */
export function splatTrample(pts: readonly Footfall[], now: number, x0: number, z0: number, n: number, cellM: number, out: Uint8Array): number {
  out.fill(0);
  for (let o = 0; o < n * n * 4; o += 4) { out[o + 1] = 128; out[o + 2] = 128; } // no lean where nothing is bent
  let set = 0;
  for (const p of pts) {
    const age = trampleAgeK(now - p.t);
    if (age <= 0) continue;
    const w = p.w ?? 1, r = V1_TRAMPLE.radius * w;
    const i0 = Math.max(0, Math.floor((p.x - r - x0) / cellM)), i1 = Math.min(n - 1, Math.floor((p.x + r - x0) / cellM));
    const j0 = Math.max(0, Math.floor((p.z - r - z0) / cellM)), j1 = Math.min(n - 1, Math.floor((p.z + r - z0) / cellM));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const ox = x0 + (i + 0.5) * cellM - p.x, oz = z0 + (j + 0.5) * cellM - p.z;
        const d = Math.hypot(ox, oz);
        if (d >= r) continue;
        const k = Math.round(255 * trampleDistK(d / w) * age);
        const o = (j * n + i) * 4;
        if (k <= out[o]) continue;
        if (!out[o]) set++;
        const [lx, lz] = leanDir(p, ox, oz, r);
        out[o] = k;
        out[o + 1] = Math.round((lx * 0.5 + 0.5) * 255);
        out[o + 2] = Math.round((lz * 0.5 + 0.5) * 255);
        out[o + 3] = 255;
      }
    }
  }
  return set;
}

/** A grid of instance indices by position, for finding the plants near a footfall. */
export class PlantGrid {
  private cells = new Map<number, number[]>();
  readonly xs: ArrayLike<number>;
  readonly zs: ArrayLike<number>;
  constructor(xs: ArrayLike<number>, zs: ArrayLike<number>, n: number) {
    this.xs = xs;
    this.zs = zs;
    for (let i = 0; i < n; i++) {
      const key = PlantGrid.key(Math.floor(xs[i] / V1_TRAMPLE.cellM), Math.floor(zs[i] / V1_TRAMPLE.cellM));
      const c = this.cells.get(key);
      if (c) c.push(i); else this.cells.set(key, [i]);
    }
  }
  static key(cx: number, cz: number): number { return (cx + 32768) * 65536 + (cz + 32768); }
  /** Add to `out` every instance within `radius` of any of these footfalls. */
  near(pts: readonly Footfall[], out: Set<number>): void {
    const r = V1_TRAMPLE.radius * TRAMPLE_MAX_W, cm = V1_TRAMPLE.cellM;
    for (const p of pts) {
      for (let cx = Math.floor((p.x - r) / cm); cx <= Math.floor((p.x + r) / cm); cx++) {
        for (let cz = Math.floor((p.z - r) / cm); cz <= Math.floor((p.z + r) / cm); cz++) {
          const c = this.cells.get(PlantGrid.key(cx, cz));
          if (!c) continue;
          for (const i of c) if (Math.hypot(this.xs[i] - p.x, this.zs[i] - p.z) < V1_TRAMPLE.radius * (p.w ?? 1)) out.add(i);
        }
      }
    }
  }
}
