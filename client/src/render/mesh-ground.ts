/** LEAD (owner 2026-12-07: "the hero falls through the textures"). The v1 ground is drawn as a regular grid (20 m cells on
 *  Low, 13 m on Medium, 9 m on High), but actors stand on the exact height function. Between grid points the drawn
 *  triangles and the exact height differ — measured around camp: mean 0.25 m, max 1.36 m on Low, >0.3 m in a third of
 *  places — so feet sink into hills and hover over hollows. `groundFix` returns how far the DRAWN ground is above/below
 *  the exact one under (x, z), so a rig can be drawn standing on what the player sees. Rules and physics are unchanged.
 *  Only for the regular grid (PlaneGeometry); the v2 graded mesh returns 0. */
import type * as THREE from 'three';

type Plane = { type: string; parameters?: { width: number; height: number; widthSegments: number; heightSegments: number } };

export function groundFix(terrain: THREE.Mesh | null | undefined, heightAt: (x: number, z: number) => number, x: number, z: number): number {
  const near = (terrain?.userData as { groundAt?: (x: number, z: number) => number | null } | undefined)?.groundAt?.(x, z); // W17: v1 near patch (render/near-patch.ts)
  if (near != null) return near - heightAt(x, z);
  const g = terrain?.geometry as unknown as Plane | undefined;
  if (!g || g.type !== 'PlaneGeometry' || !g.parameters) return 0;
  const { width, height, widthSegments: sx, heightSegments: sz } = g.parameters;
  const cx = width / sx, cz = height / sz;
  const gx = (x + width / 2) / cx, gz = (z + height / 2) / cz;
  if (gx < 0 || gz < 0 || gx >= sx || gz >= sz) return 0;
  const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
  const X = (i: number) => i * cx - width / 2, Z = (i: number) => i * cz - height / 2;
  // PlaneGeometry (rotated -90° about X) splits every cell along (ix+1, iz) – (ix, iz+1)
  const a = heightAt(X(ix), Z(iz)), b = heightAt(X(ix + 1), Z(iz)), c = heightAt(X(ix), Z(iz + 1));
  const drawn = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : (() => { const d = heightAt(X(ix + 1), Z(iz + 1)); return d + (c - d) * (1 - fx) + (b - d) * (1 - fz); })();
  return drawn - heightAt(x, z);
}
