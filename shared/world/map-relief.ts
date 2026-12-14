/**
 * WORLD MAP-REAL, pure: a realistic relief base for the world map, from the real terrain.
 *
 * - `createReliefJob` samples heightAt on an (n+1)² grid in time-boxed slices (a 2 km world at n = 256 costs ~230 ms of
 *   heightAt in Node, so the client never does it in one go).
 * - `shadeRelief` turns the grid into RGBA pixels: elevation tint (lowland meadow → upland tan → rock → snowy tops)
 *   mixed with a per-cell base colour (the region's), a multi-directional hillshade (NW sun dominant, the GDAL /
 *   Mapbox "multidirectional" idea), faint contour lines every `contour` m with a darker index line every 5th, still
 *   water below its level, and a paper grain so it reads as a printed map, not a heightmap.
 *
 * No DOM: the client puts the pixels in a canvas (client/src/ui/panels/map-relief.ts).
 */

export type Rgb = readonly [number, number, number];

export interface ReliefGrid {
  /** Cells per side; heights hold (n+1)² corner samples, row-major from (minX, minZ). */
  readonly n: number;
  readonly minX: number;
  readonly minZ: number;
  /** World metres per cell. */
  readonly cell: number;
  readonly h: Float32Array;
}

export interface ReliefJob {
  /** Samples rows until `budgetMs` has passed; true when the grid is complete. */
  step(budgetMs: number, now?: () => number): boolean;
  readonly done: boolean;
  /** Rows sampled so far (0..n+1). */
  readonly rows: number;
  readonly grid: ReliefGrid;
}

export function createReliefJob(
  heightAt: (x: number, z: number) => number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  n = 256,
): ReliefJob {
  const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const cell = size / n;
  const grid: ReliefGrid = { n, minX: bounds.minX, minZ: bounds.minZ, cell, h: new Float32Array((n + 1) * (n + 1)) };
  let row = 0;
  return {
    get done() {
      return row > n;
    },
    get rows() {
      return row;
    },
    grid,
    step(budgetMs, now = () => performance.now()) {
      const t0 = now();
      while (row <= n) {
        const z = grid.minZ + row * cell;
        const o = row * (n + 1);
        for (let i = 0; i <= n; i++) grid.h[o + i] = heightAt(grid.minX + i * cell, z);
        row++;
        if (now() - t0 >= budgetMs) break;
      }
      return row > n;
    },
  };
}

/** Elevation tint stops (m above the still water level → colour). */
const STOPS: readonly (readonly [number, Rgb])[] = [
  [0, [176, 196, 132]], // wet lowland meadow
  [25, [196, 204, 140]], // dry meadow
  [60, [208, 192, 140]], // upland grass / tan
  [100, [184, 166, 132]], // bare upland
  [145, [160, 152, 140]], // rock
  [185, [236, 234, 228]], // snowy tops
];

export function elevationTint(hAboveWater: number): Rgb {
  if (hAboveWater <= STOPS[0]![0]) return STOPS[0]![1];
  for (let s = 1; s < STOPS.length; s++) {
    const [h1, c1] = STOPS[s]!;
    if (hAboveWater <= h1) {
      const [h0, c0] = STOPS[s - 1]!;
      const t = (hAboveWater - h0) / (h1 - h0);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return STOPS[STOPS.length - 1]![1];
}

/**
 * Multi-directional hillshade of one cell from its slope (dh/dx, dh/dz in m per m): 0 = fully shaded, 1 = lit, 0.5-ish
 * on flat ground facing nowhere. Light comes mostly from the north-west (map up-left, the cartographic convention).
 */
export function hillshade(dx: number, dz: number, zFactor = 1): number {
  const sx = dx * zFactor;
  const sz = dz * zFactor;
  const len = Math.hypot(sx, sz, 1);
  // surface normal (−sx, 1, −sz)/len (y up); map x → right, z → down
  const nx = -sx / len;
  const ny = 1 / len;
  const nz = -sz / len;
  const alt = (45 * Math.PI) / 180;
  const dirs: readonly (readonly [number, number])[] = [
    [315, 0.6], // NW (up-left) dominant
    [270, 0.15], // W
    [360, 0.15], // N
    [225, 0.1], // SW
  ];
  let lit = 0;
  for (const [deg, w] of dirs) {
    const az = (deg * Math.PI) / 180;
    // azimuth clockwise from north (map up = −z)
    const lx = Math.sin(az) * Math.cos(alt);
    const lz = -Math.cos(az) * Math.cos(alt);
    const ly = Math.sin(alt);
    lit += w * Math.max(0, nx * lx + ny * ly + nz * lz);
  }
  return lit;
}

/** hillshade() of flat ground (every light at 45° altitude, weights sum to 1). */
export const FLAT_LIT = Math.sin(Math.PI / 4);

/** Deterministic paper grain in [−1, 1] per pixel. */
function grain(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) & 0xffff) / 32767.5 - 1;
}

export interface ShadeOpts {
  /** Still water level (m); cells below it inside `isWater` are drawn as water. */
  waterLevel: number;
  /** Base colour of a cell (the region's); null = elevation tint only. */
  baseAt?: (x: number, z: number) => Rgb | null;
  /** Share of the base colour vs the elevation tint (0..1). */
  baseMix?: number;
  /** True where open water sits (the lake disc); rivers are drawn as vectors by the map. */
  isWater?: (x: number, z: number) => boolean;
  /** Contour interval in m (0 = none). */
  contour?: number;
  /** Hillshade exaggeration. */
  zFactor?: number;
  /** Paper grain strength (0..1, fraction of brightness). */
  grain?: number;
  /** MAP-REAL-5: how wooded a cell is (0..1): woodland green and canopy dots, like a printed topo map. */
  woodsAt?: (x: number, z: number) => number;
}

/** MAP-REAL-5: the woodland green mixed into wooded ground (at full cover, `WOODS_MIX` of the colour). */
export const WOODS_RGB: Rgb = [78, 112, 62];
export const WOODS_MIX = 0.42;
/** Share of the cells under full cover that get a darker canopy dot (a tree crown). */
export const CANOPY_DOTS = 0.5;

/** Deterministic per-pixel value in [0, 1) for the canopy dots (not correlated with the grain). */
export function canopyHash(i: number, j: number): number {
  let h = (i * 73856093) ^ (j * 19349663) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * RGBA pixels (n × n, row-major from minX/minZ) of the shaded relief. Rows `j0 ≤ j < j1` only (into `out`), so the
 * client can shade in slices too.
 */
export function shadeRelief(g: ReliefGrid, o: ShadeOpts, out = new Uint8ClampedArray(g.n * g.n * 4), j0 = 0, j1 = g.n): Uint8ClampedArray {
  const { n, h, cell } = g;
  const W = n + 1;
  const ci = o.contour ?? 10;
  const mix = o.baseMix ?? 0.45;
  const zf = o.zFactor ?? 2.2;
  const gr = o.grain ?? 0.035;
  for (let j = Math.max(0, j0); j < Math.min(n, j1); j++) {
    for (let i = 0; i < n; i++) {
      const a = h[j * W + i]!;
      const b = h[j * W + i + 1]!;
      const c = h[(j + 1) * W + i]!;
      const d = h[(j + 1) * W + i + 1]!;
      const hc = (a + b + c + d) / 4;
      const x = g.minX + (i + 0.5) * cell;
      const z = g.minZ + (j + 0.5) * cell;
      const p = (j * n + i) * 4;
      if (hc < o.waterLevel && o.isWater?.(x, z)) {
        // deeper = a little darker blue
        const deep = Math.min(1, (o.waterLevel - hc) / 6);
        out[p] = 120 - 30 * deep;
        out[p + 1] = 170 - 25 * deep;
        out[p + 2] = 200 - 10 * deep;
        out[p + 3] = 255;
        continue;
      }
      const dx = (b + d - a - c) / (2 * cell);
      const dz = (c + d - a - b) / (2 * cell);
      const shade = hillshade(dx, dz, zf);
      let [r, gg, bb] = elevationTint(hc - o.waterLevel);
      const base = o.baseAt?.(x, z);
      if (base) {
        r = r * (1 - mix) + base[0] * mix;
        gg = gg * (1 - mix) + base[1] * mix;
        bb = bb * (1 - mix) + base[2] * mix;
      }
      const wd = o.woodsAt ? o.woodsAt(x, z) : 0;
      if (wd > 0) {
        const m = WOODS_MIX * wd;
        r = r * (1 - m) + WOODS_RGB[0] * m;
        gg = gg * (1 - m) + WOODS_RGB[1] * m;
        bb = bb * (1 - m) + WOODS_RGB[2] * m;
      }
      // flat ground keeps its colour (k = 1); slopes facing the light go lighter, the far side darker
      // (clamped: a shaded slope never goes so dark that a name on it gets hard to read)
      let k = Math.max(0.55, Math.min(1.3, 1 + (shade - FLAT_LIT) * 1.1));
      // contours: a cell whose corners straddle a level line gets darker (index lines more)
      if (ci > 0) {
        const lo = Math.min(a, b, c, d);
        const hi = Math.max(a, b, c, d);
        const l0 = Math.ceil(lo / ci);
        if (l0 * ci <= hi && hi - lo < ci * 2.5) k *= l0 % 5 === 0 ? 0.8 : 0.9;
      }
      if (wd > 0 && canopyHash(i, j) < wd * CANOPY_DOTS) k *= 0.8; // a tree crown
      k *= 1 + grain(i, j) * gr;
      out[p] = r * k;
      out[p + 1] = gg * k;
      out[p + 2] = bb * k;
      out[p + 3] = 255;
    }
  }
  return out;
}

/** MAP-REAL-4: what a map pixel of `cell` m shows on top of the relief — 0 ground, 1 trail, 2 river, 3 bridge. */
export const CARTO_NONE = 0;
export const CARTO_ROAD = 1;
export const CARTO_RIVER = 2;
export const CARTO_BRIDGE = 3;

/**
 * Trails and rivers thinner than a pixel still mark every pixel their centre line passes through (≥ 0.55 cell), so a
 * 3 m trail on a 4 m pixel grid stays one continuous line instead of a dashed one. A trail over a river is a bridge.
 */
export function cartoMarkAt(
  roadAt: (x: number, z: number) => { d: number; road: { halfWidth: number; surface: string } } | null,
  riverAt: (x: number, z: number) => { d: number; depth: number; river: { width: number } } | null,
  x: number,
  z: number,
  cell: number,
): 0 | 1 | 2 | 3 {
  const r = roadAt(x, z);
  const onRoad = !!r && r.d < Math.max(r.road.halfWidth, cell * 0.55);
  const v = riverAt(x, z);
  const onRiver = !!v && (v.depth > 0 || v.d < Math.max(v.river.width / 2, cell * 0.55));
  if (onRoad) return onRiver || r!.road.surface === 'bridge_or_ferry' ? CARTO_BRIDGE : CARTO_ROAD;
  return onRiver ? CARTO_RIVER : CARTO_NONE;
}
