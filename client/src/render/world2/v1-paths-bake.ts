/**
 * WORLD W106 V1-FOOTPATHS — the footpaths baked into a distance field the v1 ground shader reads (render/terrain.ts):
 * texel = distance (m) from the nearest path centre line minus that path's half-width (≤ 0 on the path), so the
 * shader keeps its crisp noisy-edged worn-earth look, now along the meandering routes (and the side paths) instead of
 * six straight segments. Pure (no three), root-testable. Only texels near a path are touched (stamped per segment).
 */
import type { V1Path } from './v1-paths-model';

export const PATH_FIELD = {
  /** metres per texel */
  texelM: 0.5,
  /** distances stored −lo..hi m (byte 0..255); beyond hi = "far" */
  lo: 1,
  hi: 3,
  /** margin round the paths' bounding box (m) */
  marginM: 4,
  /** the shader's half-width the field is centred on (m): pathK edge sits at pe ≈ 1.05–1.4 */
  shaderHalfM: 1.1,
} as const;

export interface PathField { data: Uint8Array; w: number; h: number; minX: number; minZ: number; texelM: number }

/** Encode a signed distance (m, relative to the shader half-width) into a byte. */
export const encodeD = (d: number): number => Math.round(Math.max(0, Math.min(1, (d + PATH_FIELD.lo) / (PATH_FIELD.lo + PATH_FIELD.hi))) * 255);
export const decodeD = (b: number): number => (b / 255) * (PATH_FIELD.lo + PATH_FIELD.hi) - PATH_FIELD.lo;

/**
 * Bake: for every texel within reach of a segment, the smallest "distance as the shader sees it":
 * d_shader = centreDist − halfWidth + shaderHalfM (so a 1.5 m path and a 1.15 m side path both read right).
 */
export function bakePathField(paths: readonly V1Path[]): PathField | null {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const p of paths) for (const q of p.pts) {
    if (q.x < minX) minX = q.x;
    if (q.z < minZ) minZ = q.z;
    if (q.x > maxX) maxX = q.x;
    if (q.z > maxZ) maxZ = q.z;
  }
  if (!isFinite(minX)) return null;
  const t = PATH_FIELD.texelM, m = PATH_FIELD.marginM;
  minX -= m; minZ -= m; maxX += m; maxZ += m;
  const w = Math.ceil((maxX - minX) / t) + 1, h = Math.ceil((maxZ - minZ) / t) + 1;
  const dist = new Float32Array(w * h).fill(PATH_FIELD.hi);
  const reach = PATH_FIELD.hi + 1.5;
  for (const p of paths) {
    const off = PATH_FIELD.shaderHalfM - p.width / 2;
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i]!, b = p.pts[i + 1]!;
      const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - minX) / t)), i1 = Math.min(w - 1, Math.ceil((Math.max(a.x, b.x) + reach - minX) / t));
      const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - minZ) / t)), j1 = Math.min(h - 1, Math.ceil((Math.max(a.z, b.z) + reach - minZ) / t));
      for (let j = j0; j <= j1; j++) {
        const z = minZ + j * t;
        for (let ii = i0; ii <= i1; ii++) {
          const x = minX + ii * t;
          const u = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / L2));
          const d = Math.hypot(x - (a.x + vx * u), z - (a.z + vz * u)) + off;
          const k = j * w + ii;
          if (d < dist[k]!) dist[k] = d;
        }
      }
    }
  }
  const data = new Uint8Array(w * h);
  for (let k = 0; k < data.length; k++) data[k] = encodeD(dist[k]!);
  return { data, w, h, minX, minZ, texelM: t };
}

/** The field's shader distance at (x, z) (bilinear, as the GPU samples it); `hi` outside. */
export function sampleField(f: PathField, x: number, z: number): number {
  const fx = (x - f.minX) / f.texelM, fz = (z - f.minZ) / f.texelM;
  if (fx < 0 || fz < 0 || fx > f.w - 1 || fz > f.h - 1) return PATH_FIELD.hi;
  const i = Math.min(f.w - 2, Math.floor(fx)), j = Math.min(f.h - 2, Math.floor(fz)), u = fx - i, v = fz - j;
  const g = (a: number, b: number): number => f.data[b * f.w + a]!;
  const b0 = g(i, j) * (1 - u) + g(i + 1, j) * u, b1 = g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u;
  return decodeD(b0 * (1 - v) + b1 * v);
}
