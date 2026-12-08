/**
 * W17 (owner: "the hero / horses / NPCs sink into the hills"): the v1 ground is one coarse grid (20 / 13 / 9 / 7 m cells),
 * so between its posts the drawn triangles miss the exact ground by up to 1.4 m. A finer grid over all 1600 m costs
 * 100–200k triangles and breaks the 200k phone budget, so instead a ~320 m NEAR PATCH with ~5 m cells follows the
 * camera (about 8k triangles) and the coarse grid is not drawn under it.
 *
 * Pure layout and heights (no three.js), so root tests can pin it:
 *  - the patch edge lies on coarse grid lines and its edge posts take the COARSE drawn height, so patch and coarse
 *    meet without cracks (along a grid line the coarse surface is a straight line between its posts);
 *  - inner posts take the exact height; each coarse cell is split into `sub` patch cells of about 5 m;
 *  - `drawnAt` gives the height the player sees on the patch (same triangle split as three's PlaneGeometry).
 */
export interface CoarseGrid {
  /** Width of the square plane (m), centred on the origin. */
  size: number;
  /** Cells per side. */
  seg: number;
}
export interface PatchLayout {
  /** First coarse cell (column, row) of the patch. */
  i0: number;
  j0: number;
  /** Coarse cells per side. */
  k: number;
  /** Patch cells per coarse cell. */
  sub: number;
  /** Patch cells per side (k * sub) and cell size (m). */
  n: number;
  cell: number;
  /** World corner (min x, min z) and side length. */
  x0: number;
  z0: number;
  side: number;
}

/** Target patch side (m) and target cell (m). */
export const PATCH = { side: 320, cell: 5, recentre: 0.25 } as const;

const coarseCell = (g: CoarseGrid) => g.size / g.seg;

/** Patch around (x, z), snapped to coarse cells and kept inside the plane. */
export function patchLayout(g: CoarseGrid, x: number, z: number): PatchLayout {
  const c = coarseCell(g);
  const k = Math.min(g.seg, Math.max(2, Math.round(PATCH.side / c)));
  const sub = Math.max(1, Math.ceil(c / PATCH.cell - 1e-9));
  const clampI = (v: number) => Math.max(0, Math.min(g.seg - k, v));
  const i0 = clampI(Math.round((x + g.size / 2) / c - k / 2));
  const j0 = clampI(Math.round((z + g.size / 2) / c - k / 2));
  return { i0, j0, k, sub, n: k * sub, cell: c / sub, x0: i0 * c - g.size / 2, z0: j0 * c - g.size / 2, side: k * c };
}

/** True when the camera at (x, z) has moved far enough from the patch centre to re-centre it. */
export function patchStale(g: CoarseGrid, p: PatchLayout | null, x: number, z: number): boolean {
  if (!p) return true;
  const q = patchLayout(g, x, z);
  const lim = Math.max(1, Math.round(p.k * PATCH.recentre));
  return Math.abs(q.i0 - p.i0) >= lim || Math.abs(q.j0 - p.j0) >= lim;
}

/** Height on a regular grid triangle-interpolated like three's PlaneGeometry (diagonal (i+1, j) – (i, j+1)). */
export function gridDrawn(post: (i: number, j: number) => number, gx: number, gz: number, n: number): number {
  const i = Math.max(0, Math.min(n - 1, Math.floor(gx)));
  const j = Math.max(0, Math.min(n - 1, Math.floor(gz)));
  const fx = gx - i;
  const fz = gz - j;
  const a = post(i, j);
  const b = post(i + 1, j);
  const c = post(i, j + 1);
  if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
  const d = post(i + 1, j + 1);
  return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

/** The coarse grid's drawn height at (x, z). */
export function coarseDrawn(g: CoarseGrid, heightAt: (x: number, z: number) => number, x: number, z: number): number {
  const c = coarseCell(g);
  const P = (i: number, j: number) => heightAt(i * c - g.size / 2, j * c - g.size / 2);
  return gridDrawn(P, (x + g.size / 2) / c, (z + g.size / 2) / c, g.seg);
}

/**
 * Post heights of the patch, row-major ((n + 1)^2, row = z): exact inside, the coarse drawn height on the edge.
 */
export function patchHeights(g: CoarseGrid, p: PatchLayout, heightAt: (x: number, z: number) => number, out?: Float32Array): Float32Array {
  const r = p.n + 1;
  const h = out && out.length === r * r ? out : new Float32Array(r * r);
  for (let j = 0; j <= p.n; j++)
    for (let i = 0; i <= p.n; i++) {
      const x = p.x0 + i * p.cell;
      const z = p.z0 + j * p.cell;
      const edge = i === 0 || j === 0 || i === p.n || j === p.n;
      h[j * r + i] = edge ? coarseDrawn(g, heightAt, x, z) : heightAt(x, z);
    }
  return h;
}

/** Height the player sees at (x, z) on the patch, or null outside it. */
export function patchDrawn(p: PatchLayout, h: Float32Array, x: number, z: number): number | null {
  const gx = (x - p.x0) / p.cell;
  const gz = (z - p.z0) / p.cell;
  if (gx < 0 || gz < 0 || gx > p.n || gz > p.n) return null;
  const r = p.n + 1;
  return gridDrawn((i, j) => h[j * r + i]!, gx, gz, p.n);
}
