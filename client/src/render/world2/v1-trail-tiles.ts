/**
 * WORLD W137 V1-TRAIL-GROUND — the wood trails (W134) as a sparse distance field (pure, no three), so plants can keep off
 * them the way they keep off the footpaths (W111 trodden.ts), without a texture the size of the world: the trails run out
 * 300–700 m from the camp, past the footpath field and the desire-line grid.
 *
 * The plane is cut into TILE.tileM squares; only the squares a trail passes within maxD of get a tile. A tile is
 * (px + 2) × (px + 2) texels of texelM: its own px × px plus a one-texel border on every side holding the true distance
 * there too, so bilinear filtering is seamless across tile edges. Each texel holds the distance (m) to the nearest trail
 * centre line, 0..maxD in a byte. The index grid says which tile (1-based, 0 = none: everything there is ≥ maxD away)
 * covers each square. The shader and the CPU sample it the same way (sampleTrailTiles).
 */
export const TRAIL_TILES = {
  tileM: 16,
  texelM: 0.5,
  /** distances are stored up to this (m); farther reads as maxD */
  maxD: 3,
  /** the index is a byte: at most this many tiles */
  maxTiles: 255,
} as const;

export interface P2 { x: number; z: number }
export interface TrailTiles {
  /** world x/z of the index grid's corner, its size in squares */
  x0: number; z0: number; gw: number; gh: number;
  /** gw × gh, row-major (z rows): 0 none, k = tile k − 1 */
  index: Uint8Array;
  /** tiles per atlas row, the atlas size in texels, texels per tile side (with its border) */
  perRow: number; aw: number; ah: number; side: number;
  atlas: Uint8Array;
  tiles: number;
  /** tiles dropped past maxTiles (0 normally) */
  dropped: number;
}

const PX = Math.round(TRAIL_TILES.tileM / TRAIL_TILES.texelM);

function segD(px: number, pz: number, a: P2, b: P2): number {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  const t = L2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / L2)) : 0;
  return Math.hypot(px - a.x - t * dx, pz - a.z - t * dz);
}

export function bakeTrailTiles(trails: readonly (readonly P2[])[]): TrailTiles | null {
  const T = TRAIL_TILES, M = T.tileM, R = T.maxD;
  const segs: [P2, P2][] = [];
  for (const pts of trails) for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1]!, pts[i]!]);
  if (!segs.length) return null;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [a, b] of segs) for (const p of [a, b]) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  const x0 = Math.floor((minX - R) / M) * M, z0 = Math.floor((minZ - R) / M) * M;
  const gw = Math.floor((maxX + R - x0) / M) + 1, gh = Math.floor((maxZ + R - z0) / M) + 1;
  // the segments near each square (the square grown by maxD + a texel, so its border texels see them too)
  const near = new Map<number, [P2, P2][]>();
  const grow = R + T.texelM * 1.5;
  for (const s of segs) {
    const [a, b] = s;
    const i0 = Math.floor((Math.min(a.x, b.x) - grow - x0) / M), i1 = Math.floor((Math.max(a.x, b.x) + grow - x0) / M);
    const j0 = Math.floor((Math.min(a.z, b.z) - grow - z0) / M), j1 = Math.floor((Math.max(a.z, b.z) + grow - z0) / M);
    for (let j = Math.max(0, j0); j <= Math.min(gh - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(gw - 1, i1); i++) {
      // keep it only if the segment really comes within grow of the square
      const cx = x0 + (i + 0.5) * M, cz = z0 + (j + 0.5) * M;
      if (segD(cx, cz, a, b) > M * Math.SQRT1_2 + grow) continue;
      const k = j * gw + i;
      let l = near.get(k);
      if (!l) near.set(k, (l = []));
      l.push(s);
    }
  }
  // a square gets a tile only if some texel inside it is nearer than maxD
  const side = PX + 2;
  const keys = [...near.keys()].sort((p, q) => p - q);
  const tiles: { key: number; data: Uint8Array }[] = [];
  let dropped = 0;
  for (const key of keys) {
    const i = key % gw, j = (key - i) / gw, ls = near.get(key)!;
    const data = new Uint8Array(side * side);
    let any = false;
    for (let ty = 0; ty < side; ty++) for (let tx = 0; tx < side; tx++) {
      const wx = x0 + i * M + (tx - 1 + 0.5) * T.texelM, wz = z0 + j * M + (ty - 1 + 0.5) * T.texelM;
      let d: number = R;
      for (const [a, b] of ls) d = Math.min(d, segD(wx, wz, a, b));
      if (d < R && tx >= 1 && tx <= PX && ty >= 1 && ty <= PX) any = true;
      data[ty * side + tx] = Math.round((d / R) * 255);
    }
    if (!any) continue;
    if (tiles.length >= T.maxTiles) { dropped++; continue; }
    tiles.push({ key, data });
  }
  if (!tiles.length) return null;
  const perRow = Math.ceil(Math.sqrt(tiles.length));
  const rows = Math.ceil(tiles.length / perRow);
  const aw = perRow * side, ah = rows * side;
  const atlas = new Uint8Array(aw * ah).fill(255);
  const index = new Uint8Array(gw * gh);
  tiles.forEach((t, n) => {
    index[t.key] = n + 1;
    const ox = (n % perRow) * side, oy = Math.floor(n / perRow) * side;
    for (let ty = 0; ty < side; ty++) atlas.set(t.data.subarray(ty * side, ty * side + side), (oy + ty) * aw + ox);
  });
  return { x0, z0, gw, gh, index, perRow, aw, ah, side, atlas, tiles: tiles.length, dropped };
}

/** Distance (m, up to maxD) from (x, z) to the nearest trail centre line, sampled like the shader (bilinear in the tile). */
export function sampleTrailTiles(t: TrailTiles | null, x: number, z: number): number {
  const T = TRAIL_TILES;
  if (!t) return T.maxD;
  const u = (x - t.x0) / T.tileM, v = (z - t.z0) / T.tileM;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= t.gw || j >= t.gh) return T.maxD;
  const k = t.index[j * t.gw + i]!;
  if (!k) return T.maxD;
  const n = k - 1, ox = (n % t.perRow) * t.side, oy = Math.floor(n / t.perRow) * t.side;
  // texel space inside the tile: texel c's centre sits at c + 0.5
  const fx = (u - i) * PX + 1 - 0.5, fy = (v - j) * PX + 1 - 0.5;
  const cx = Math.floor(fx), cy = Math.floor(fy), ax = fx - cx, ay = fy - cy;
  const at = (c: number, r: number) => t.atlas[(oy + r) * t.aw + ox + c]! / 255;
  const a = at(cx, cy) * (1 - ax) + at(cx + 1, cy) * ax, b = at(cx, cy + 1) * (1 - ax) + at(cx + 1, cy + 1) * ax;
  return (a * (1 - ay) + b * ay) * T.maxD;
}
