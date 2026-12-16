/**
 * WORLD W117 SPLAT-EDGES — the pure part (no three.js, root-testable) of the ground's natural patch borders. The v1 ground's
 * splat weights are set per terrain-grid vertex (~5–15 m apart) from height bands; hard bands made every border run
 * along the triangle edges as a staircase. render/terrain.ts now (1) blends the bands over ~1 m of height, (2) lets their
 * heights wander with this smooth noise (borders bend at the 10–30 m scale instead of tracing contour lines), and
 * (3) warps the weights per pixel where two layers meet (ragged at the metre scale). Which ground lies where moves by a
 * few metres at the borders only; nothing is stored, so saves and family worlds are untouched.
 */

/** W117 SPLAT-EDGES: how far the noise moves a layer's weight where two layers meet (0 = the old straight borders). */
export const SPLAT_EDGE = { warp: 0.65, bandM: 1.6, lowBandM: 0.45 } as const;
/** W117: smooth value noise −1..1 (two octaves, ~25 m and ~8 m) that moves the v1 upland splat bands. Deterministic. */
export function splatBandNoise(x: number, z: number): number {
  const h = (i: number, j: number): number => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (px: number, pz: number): number => {
    const i = Math.floor(px), j = Math.floor(pz), u = px - i, v = pz - j;
    const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
  };
  return (vn(x * 0.04, z * 0.04) - 0.5) * 1.5 + (vn(x * 0.12 + 7.3, z * 0.12 + 1.9) - 0.5) * 0.5;
}
